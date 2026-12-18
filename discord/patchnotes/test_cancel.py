"""Cancel post on the weekly review, driven with fakes for Config, the API and the channel.

Needs discord.py and Red (discord/requirements-test.txt). Run from the repository root:
python -m pytest -q discord/patchnotes/test_cancel.py
"""

from __future__ import annotations

import asyncio
import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import discord  # noqa: E402

from patchnotes import patchnotes as pn  # noqa: E402

WEEK = "2026-W45"
BEFORE = datetime(2026, 11, 6, 12, 0, tzinfo=timezone.utc)  # 13:00 in Berlin
AFTER = datetime(2026, 11, 6, 17, 30, tzinfo=timezone.utc)  # 18:30 in Berlin


class _Value:
    def __init__(self, value):
        self.value = value

    async def __call__(self):
        return self.value

    async def set(self, value):
        self.value = value


class _Config:
    def __init__(self, **values):
        for key, value in values.items():
            setattr(self, key, _Value(value))


class _Message:
    def __init__(self, message_id: int, channel: "_Channel | None" = None):
        self.id = message_id
        self.channel = channel
        self.view = None

    async def delete(self):
        if self.id in self.channel.undeletable:
            raise discord.HTTPException(SimpleNamespace(status=500, reason="boom"), "boom")
        self.channel.deleted.append(self.id)

    async def edit(self, *, view=None, **_):
        self.view = view


class _Channel:
    def __init__(self, undeletable=()):
        self.deleted: list[int] = []
        self.sent: list[str] = []
        self.undeletable = set(undeletable)
        self.gate: asyncio.Event | None = None
        self.sending = asyncio.Event()

    async def fetch_message(self, message_id):
        return _Message(message_id, self)

    async def send(self, content, **_):
        self.sending.set()
        if self.gate is not None:
            await self.gate.wait()
        self.sent.append(content)
        return _Message(1000 + len(self.sent), self)


class _Interaction:
    def __init__(self):
        self.said: list[str] = []
        self.message = _Message(1)
        self.user = SimpleNamespace(id=42)

        async def send(text, **_):
            self.said.append(text)

        self.followup = SimpleNamespace(send=send)


def _cog(status: dict, *, posts: dict | None = None, undeletable=(), status_error: bool = False):
    cog = pn.PatchNotes.__new__(pn.PatchNotes)
    cog.bot = SimpleNamespace(add_view=lambda view: None)
    posts = posts or {}
    cog.config = _Config(
        cancelled_weeks=[],
        week_cancel_confirm=[],
        week_postpone_confirm=[],
        postpone_confirm={},
        postpone_undo={},
        week_postpone_undo=[WEEK] if status.get("postponed") else [],
        week_post_messages=dict(posts),
        week_messages={week: ids[0] for week, ids in posts.items()},
        postponement_messages={},
        published_weeks=[],
        published_post_revisions={},
        review_posted_weeks=[WEEK],
        announced_weeks=[],
    )
    cog.zone = pn.resolve_zone("Europe/Berlin")
    cog.updates_channel_id = 5
    cog.channel = _Channel(undeletable)
    cog.calls = []
    cog.approve_answers = []
    cog._week_lock = asyncio.Lock()
    cog.update_ping_role_id = 0

    async def channel(_channel_id):
        return cog.channel

    async def fetch_week_status(_week):
        if status_error:
            raise RuntimeError("Could not load the week")
        return dict(status)

    async def api_request(method, path, payload=None):
        cog.calls.append((method, path))
        if path.endswith("/undo-postpone"):
            status["postponed"] = False
        elif path.endswith("/postpone"):
            status["postponed"] = True
        elif path.endswith("/auto-approve"):
            answer = 409 if status.get("postponed") else 200
            cog.approve_answers.append(answer)
            if answer == 409:
                return 409, '{"detail": "Week is postponed"}', {"detail": "Week is postponed"}
        return 200, "{}", {}

    async def fetch_post(_week):
        return {"messages": ["# Update 5.7"], "source": "writer"}

    async def publish_post(week, post, *, ping=True):
        cog.calls.append(("PUBLISH", week))

    async def fetch_week(_week):
        return [{"id": "1"}]

    cog._channel = channel
    cog.fetch_week_status = fetch_week_status
    cog.api_request = api_request
    cog.fetch_post = fetch_post
    cog.publish_post = publish_post
    cog.fetch_week = fetch_week
    return cog


def _at(moment: datetime):
    real = pn.datetime

    class Fixed(real):
        @classmethod
        def now(cls, tz=None):
            return moment

    return mock.patch.object(pn, "datetime", Fixed)


def _approved(cog) -> bool:
    """The fake API accepted an auto-approve, which it refuses (409) while the week is postponed."""
    return 200 in cog.approve_answers


class CancelPostTest(unittest.IsolatedAsyncioTestCase):
    async def test_cancel_takes_back_a_postponement_and_posts_nothing_at_18(self) -> None:
        status = {"postponed": True, "deferred_to": None}
        cog = _cog(status)
        interaction = _Interaction()
        with _at(BEFORE):
            await cog.begin_week_cancel(interaction, WEEK)
            self.assertIsInstance(interaction.message.view, pn.WeekCancelConfirmView)
            self.assertEqual(await cog.config.week_cancel_confirm(), [WEEK])
            await cog.confirm_week_cancel(interaction, WEEK)
        self.assertIn(("POST", f"/patchnotes/staff/weeks/{WEEK}/undo-postpone"), cog.calls)
        self.assertEqual(await cog.config.week_postpone_undo(), [])
        self.assertEqual(await cog.config.week_cancel_confirm(), [])
        self.assertTrue(await cog.is_cancelled(WEEK))
        self.assertIsInstance(interaction.message.view, pn.WeekUndoCancelView)
        self.assertEqual(await cog.config.published_weeks(), [])

        await cog._publish_due_weeks(AFTER, [])
        self.assertNotIn(("PUBLISH", WEEK), cog.calls)
        self.assertFalse(any(path.endswith("/defer") for _, path in cog.calls))
        self.assertEqual(cog.channel.sent, [])
        self.assertTrue(_approved(cog))
        self.assertEqual(await cog.config.published_weeks(), [WEEK])

    async def test_undo_after_18_reopens_and_posts(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})
        with _at(AFTER):
            await cog.confirm_week_cancel(_Interaction(), WEEK)
            self.assertEqual(await cog.config.published_weeks(), [WEEK])
            interaction = _Interaction()
            await cog.undo_week_cancel(interaction, WEEK)
        self.assertIn(("PUBLISH", WEEK), cog.calls)
        self.assertFalse(await cog.is_cancelled(WEEK))
        self.assertIsInstance(interaction.message.view, pn.WeekReviewView)
        self.assertEqual(await cog.config.published_weeks(), [WEEK])

    async def test_cancel_removes_a_post_already_in_updates(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None}, posts={WEEK: [11, 12, 13]})
        interaction = _Interaction()
        with _at(AFTER):
            await cog.confirm_week_cancel(interaction, WEEK)
        self.assertEqual(sorted(cog.channel.deleted), [11, 12, 13])
        self.assertEqual(await cog.config.week_post_messages(), {})
        self.assertEqual(await cog.config.week_messages(), {})
        self.assertIn("was removed", interaction.said[-1])
        self.assertNotIn("could not be removed", interaction.said[-1])

    async def test_messages_that_could_not_be_deleted_are_kept(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None}, posts={WEEK: [11, 12]}, undeletable={12})
        interaction = _Interaction()
        with _at(AFTER):
            await cog.confirm_week_cancel(interaction, WEEK)
        self.assertEqual(cog.channel.deleted, [11])
        self.assertEqual(await cog.config.week_post_messages(), {WEEK: [12]})
        self.assertEqual(await cog.config.week_messages(), {WEEK: 12})
        self.assertIn("could not be removed", interaction.said[-1])

    async def test_a_deferred_week_cannot_be_cancelled(self) -> None:
        cog = _cog({"postponed": True, "deferred_to": "2026-W46"})
        interaction = _Interaction()
        with _at(AFTER):
            await cog.begin_week_cancel(interaction, WEEK)
            await cog.confirm_week_cancel(interaction, WEEK)
        self.assertFalse(await cog.is_cancelled(WEEK))
        self.assertIn("13 November 2026", interaction.said[-1])

    async def test_back_restores_the_postponed_buttons(self) -> None:
        cog = _cog({"postponed": True, "deferred_to": None})
        interaction = _Interaction()
        with _at(BEFORE):
            await cog.begin_week_cancel(interaction, WEEK)
            await cog.back_from_week_cancel(interaction, WEEK)
        self.assertIsInstance(interaction.message.view, pn.WeekUndoPostponeView)
        self.assertEqual(await cog.config.week_cancel_confirm(), [])

    async def test_a_stale_back_or_undo_postpone_keeps_undo_cancel(self) -> None:
        status = {"postponed": False, "deferred_to": None}
        cog = _cog(status)
        cog.config.cancelled_weeks.value = [WEEK]
        cog.config.week_cancel_confirm.value = [WEEK]
        cog.config.week_postpone_undo.value = [WEEK]
        back = _Interaction()
        await cog.back_from_week_cancel(back, WEEK)
        self.assertIsInstance(back.message.view, pn.WeekUndoCancelView)
        self.assertEqual(back.said[-1], pn._CANCELLED_REPLY)
        undo = _Interaction()
        await cog.undo_week_postpone(undo, WEEK)
        self.assertIsInstance(undo.message.view, pn.WeekUndoCancelView)
        self.assertEqual(cog.calls, [])
        self.assertEqual(await cog.config.week_cancel_confirm(), [])
        self.assertEqual(await cog.config.week_postpone_undo(), [])
        self.assertTrue(await cog.is_cancelled(WEEK))

    async def test_back_waits_for_a_cancel_in_progress(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})
        interaction = _Interaction()
        async with cog._week_lock:
            back = asyncio.create_task(cog.back_from_week_cancel(interaction, WEEK))
            await asyncio.sleep(0)
            cog.config.cancelled_weeks.value = [WEEK]
        await back
        self.assertIsInstance(interaction.message.view, pn.WeekUndoCancelView)

    async def test_stale_preview_cannot_approve_a_replacement(self):
        cog = _cog({"postponed": False, "deferred_to": None})
        cog.post_post_review = mock.AsyncMock()
        cog.config.post_review_revisions = _Value({WEEK: [1, "old"]})
        cog.fetch_post = mock.AsyncMock(return_value={"messages": ["Draft"], "status": "draft", "updated_at": "new"})
        interaction = _Interaction()
        await cog.approve_week_review(interaction, WEEK)
        self.assertIn("out of date", interaction.said[0])
        cog.post_post_review.assert_awaited_once()
        self.assertEqual(cog.calls, [])

    async def test_approving_an_already_approved_version_does_not_resend(self):
        for updated_at in ("same", "bumped-pre-fix"):
            with self.subTest(updated_at=updated_at):
                cog = _cog({"postponed": False, "deferred_to": None}, posts={WEEK: [99]})
                cog.post_post_review = mock.AsyncMock()
                cog.config.post_review_revisions = _Value({WEEK: [1, "same"]})
                cog.fetch_post = mock.AsyncMock(
                    return_value={"messages": ["# Update 5.13"], "status": "approved", "updated_at": updated_at}
                )
                interaction = _Interaction()
                await cog.approve_week_review(interaction, WEEK)
                self.assertIn("Already approved and posted", interaction.said[0])
                cog.post_post_review.assert_not_awaited()
                self.assertEqual(cog.calls, [])

    async def test_stale_preview_when_newer_version_is_already_approved_does_not_resend(self):
        cog = _cog({"postponed": False, "deferred_to": None}, posts={WEEK: [99]})
        cog.post_post_review = mock.AsyncMock()
        cog.config.post_review_revisions = _Value({WEEK: [2, "new"]})
        cog.fetch_post = mock.AsyncMock(
            return_value={"messages": ["# Update 5.13"], "status": "approved", "updated_at": "new"}
        )
        interaction = _Interaction()  # message.id == 1 != 2
        await cog.approve_week_review(interaction, WEEK)
        self.assertIn("out of date", interaction.said[0])
        cog.post_post_review.assert_not_awaited()
        self.assertEqual(cog.calls, [])

    async def test_approving_already_approved_before_18_does_not_reapprove_or_post(self):
        cog = _cog({"postponed": False, "deferred_to": None})
        cog.post_post_review = mock.AsyncMock()
        cog.config.post_review_revisions = _Value({WEEK: [1, "same"]})
        cog.fetch_post = mock.AsyncMock(
            return_value={"messages": ["# Update 5.13"], "status": "approved", "updated_at": "same"}
        )
        interaction = _Interaction()
        with _at(BEFORE):
            await cog.approve_week_review(interaction, WEEK)
        self.assertIn("Already approved", interaction.said[0])
        self.assertIn("18:00", interaction.said[0])
        cog.post_post_review.assert_not_awaited()
        self.assertEqual(cog.calls, [])

    async def test_repeat_approve_retries_delivery_when_newer_approved_revision_failed_to_publish(self):
        cog = _cog({"postponed": False, "deferred_to": None}, posts={WEEK: [99]})
        cog.post_post_review = mock.AsyncMock()
        cog.config.post_review_revisions = _Value({WEEK: [1, "rev-2"]})
        cog.config.published_post_revisions = _Value({WEEK: "rev-1"})
        cog.fetch_post = mock.AsyncMock(
            return_value={"messages": ["# Update 5.13"], "status": "approved", "updated_at": "rev-2"}
        )
        interaction = _Interaction()
        await cog.approve_week_review(interaction, WEEK)
        self.assertIn("Approved and posted", interaction.said[0])
        cog.post_post_review.assert_not_awaited()
        self.assertIn(("POST", f"/patchnotes/staff/weeks/{WEEK}/auto-approve"), cog.calls)
        self.assertIn(("PUBLISH", WEEK), cog.calls)

    async def test_due_unposted_approved_replacement_cannot_be_released_from_old_revision(self):
        cog = _cog({"postponed": False, "deferred_to": None})
        cog.post_post_review = mock.AsyncMock()
        cog.config.post_review_revisions = _Value({WEEK: [1, "rev-1"]})
        cog.fetch_post = mock.AsyncMock(
            return_value={"messages": ["# Update 5.13"], "status": "approved", "updated_at": "rev-2"}
        )
        interaction = _Interaction()
        with _at(AFTER):
            await cog.approve_week_review(interaction, WEEK)
        self.assertIn("out of date", interaction.said[0])
        cog.post_post_review.assert_not_awaited()
        self.assertEqual(cog.calls, [])

    async def test_failed_publish_on_legacy_live_week_can_be_retried_by_approve(self):
        cog = _cog({"postponed": False, "deferred_to": None}, posts={WEEK: [99]})
        cog.post_post_review = mock.AsyncMock()
        cog.publish_post = pn.PatchNotes.publish_post.__get__(cog)
        cog.config.post_review_revisions = _Value({WEEK: [1, "rev-2"]})
        post = {"messages": ["# Update 5.13"], "status": "draft", "updated_at": "rev-2"}
        cog.fetch_post = mock.AsyncMock(side_effect=lambda _w: dict(post))
        cog._channel = mock.AsyncMock(return_value=None)
        first = _Interaction()
        await cog.approve_week_review(first, WEEK)
        self.assertIn("could not be updated", first.said[0])
        self.assertEqual(cog.config.published_post_revisions.value.get(WEEK), "")

        post["status"] = "approved"
        cog._channel = mock.AsyncMock(return_value=cog.channel)
        second = _Interaction()
        await cog.approve_week_review(second, WEEK)
        self.assertIn("Approved and posted", second.said[0])
        self.assertEqual(cog.config.published_post_revisions.value.get(WEEK), "rev-2")
        cog.post_post_review.assert_not_awaited()

    async def test_approve_waits_for_an_undo_cancel_and_posts_once(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})
        cog.config.cancelled_weeks.value = [WEEK]
        cog.publish_post = pn.PatchNotes.publish_post.__get__(cog)
        cog.channel.gate = asyncio.Event()
        with _at(AFTER):
            undo = asyncio.create_task(cog.undo_week_cancel(_Interaction(), WEEK))
            await cog.channel.sending.wait()
            approve = asyncio.create_task(cog.approve_week_review(_Interaction(), WEEK))
            await asyncio.sleep(0)
            cog.channel.gate.set()
            await asyncio.gather(undo, approve)
        self.assertEqual(cog.channel.sent, ["# Update 5.7"])

    async def test_stale_postpone_buttons_on_a_cancelled_week_keep_undo_cancel(self) -> None:
        status = {"postponed": False, "deferred_to": None}
        cog = _cog(status)
        cog.config.cancelled_weeks.value = [WEEK]
        cog.config.week_postpone_confirm.value = [WEEK]
        cog.config.postpone_confirm.value = {"bullet-1": WEEK}
        cog.config.postpone_undo.value = {WEEK: "bullet-1"}
        handlers = (
            lambda i: cog.cancel_week_postpone(i, WEEK),
            lambda i: cog.cancel_postpone(i, WEEK, "bullet-1"),
            lambda i: cog.confirm_week_postpone(i, WEEK),
            lambda i: cog.confirm_postpone(i, WEEK, "bullet-1"),
            lambda i: cog.undo_postpone(i, WEEK, "bullet-1"),
            lambda i: cog.begin_week_postpone(i, WEEK),
        )
        for handler in handlers:
            interaction = _Interaction()
            await handler(interaction)
            self.assertIsInstance(interaction.message.view, pn.WeekUndoCancelView)
            self.assertEqual(interaction.said, [pn._CANCELLED_REPLY])
        self.assertEqual(cog.calls, [])
        self.assertFalse(status["postponed"])
        self.assertEqual(await cog.config.week_postpone_confirm(), [])
        self.assertEqual(await cog.config.postpone_confirm(), {})
        self.assertEqual(await cog.config.postpone_undo(), {})

    async def test_back_on_a_postpone_confirm_restores_the_review(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})
        cog.config.week_postpone_confirm.value = [WEEK]
        interaction = _Interaction()
        await cog.cancel_week_postpone(interaction, WEEK)
        self.assertIsInstance(interaction.message.view, pn.WeekReviewView)
        self.assertEqual(await cog.config.week_postpone_confirm(), [])

    async def test_cancel_forgets_every_postpone_button_of_the_week(self) -> None:
        cog = _cog({"postponed": True, "deferred_to": None})
        cog.config.week_postpone_confirm.value = [WEEK]
        cog.config.postpone_undo.value = {WEEK: "bullet-1", "2026-W44": "bullet-0"}
        with _at(BEFORE):
            await cog.confirm_week_cancel(_Interaction(), WEEK)
        self.assertEqual(await cog.config.week_postpone_undo(), [])
        self.assertEqual(await cog.config.week_postpone_confirm(), [])
        self.assertEqual(await cog.config.postpone_undo(), {"2026-W44": "bullet-0"})

    async def test_a_stale_undo_cancel_shows_the_postponed_buttons(self) -> None:
        cog = _cog({"postponed": True, "deferred_to": None})
        interaction = _Interaction()
        await cog.undo_week_cancel(interaction, WEEK)
        self.assertIsInstance(interaction.message.view, pn.WeekUndoPostponeView)
        self.assertIn("not cancelled", interaction.said[-1])

    async def test_a_deny_rewrite_leaves_a_cancelled_week_alone(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None}, posts={WEEK: [11]})
        cog.config.cancelled_weeks.value = [WEEK]

        requesters = []

        async def rewritten(_week, _feedback, requester_id):
            requesters.append(requester_id)
            return {"messages": ["# Update 5.7 (rewritten)"], "source": "writer"}

        async def nothing(*_args, **_kwargs):
            return None

        cog.submit_post_feedback = rewritten
        cog._clear_message_buttons = nothing
        cog.retire_review_message = nothing
        cog.post_post_review = nothing
        cog.publish_post = pn.PatchNotes.publish_post.__get__(cog)
        with self.assertNoLogs(pn.logger, level="ERROR"):
            await cog.post_post_denial(_Interaction(), WEEK, "shorter")
        self.assertEqual(requesters, [42])
        self.assertEqual(cog.channel.sent, [])

    async def test_back_keeps_the_confirm_when_the_status_fails(self) -> None:
        cog = _cog({"postponed": True, "deferred_to": None}, status_error=True)
        cog.config.week_cancel_confirm.value = [WEEK]
        interaction = _Interaction()
        confirm = pn.WeekCancelConfirmView(cog, WEEK)
        interaction.message.view = confirm
        await cog.back_from_week_cancel(interaction, WEEK)
        self.assertIs(interaction.message.view, confirm)
        self.assertEqual(await cog.config.week_cancel_confirm(), [WEEK])

    async def test_publish_refuses_a_cancelled_week(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})
        cog.config.cancelled_weeks.value = [WEEK]
        with self.assertRaises(RuntimeError):
            await cog.publish_week(WEEK)
        self.assertNotIn(("PUBLISH", WEEK), cog.calls)

    async def test_a_cancelled_week_cannot_be_postponed_or_approved(self) -> None:
        status = {"postponed": False, "deferred_to": None}
        cog = _cog(status)
        cog.config.cancelled_weeks.value = [WEEK]
        interaction = _Interaction()
        await cog.begin_week_postpone(interaction, WEEK)
        await cog.confirm_week_postpone(interaction, WEEK)
        await cog.confirm_postpone(interaction, WEEK, "bullet-1")
        await cog.approve_week_review(interaction, WEEK)
        self.assertEqual(interaction.said, [pn._CANCELLED_REPLY] * 4)
        self.assertEqual(cog.calls, [])
        self.assertFalse(status["postponed"])

    async def test_the_poller_takes_back_a_hold_on_a_cancelled_week(self) -> None:
        status = {"postponed": True, "deferred_to": None}
        cog = _cog(status)
        cog.config.cancelled_weeks.value = [WEEK]
        await cog._publish_due_weeks(AFTER, [])
        self.assertIn(("POST", f"/patchnotes/staff/weeks/{WEEK}/undo-postpone"), cog.calls)
        self.assertTrue(_approved(cog))
        self.assertEqual(await cog.config.published_weeks(), [WEEK])
        self.assertEqual(cog.channel.sent, [])

    async def test_the_poller_retries_when_the_approval_fails(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})
        cog.config.cancelled_weeks.value = [WEEK]
        real = cog.api_request

        async def failing(method, path, payload=None):
            if path.endswith("/auto-approve"):
                return 502, "down", None
            return await real(method, path, payload)

        cog.api_request = failing
        await cog._publish_due_weeks(AFTER, [])
        self.assertEqual(await cog.config.published_weeks(), [])
        cog.api_request = real
        await cog._publish_due_weeks(AFTER, [])
        self.assertEqual(await cog.config.published_weeks(), [WEEK])

    async def test_a_reposted_review_of_a_cancelled_week_keeps_undo_cancel(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})
        self.assertIsInstance(await cog._review_view(WEEK), pn.WeekReviewView)
        cog.config.cancelled_weeks.value = [WEEK]
        self.assertIsInstance(await cog._review_view(WEEK), pn.WeekUndoCancelView)

    async def test_publish_post_refuses_a_cancelled_week(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})
        cog.config.cancelled_weeks.value = [WEEK]
        with self.assertRaises(RuntimeError):
            await pn.PatchNotes.publish_post(cog, WEEK, {"messages": ["# Update"]})
        self.assertEqual(cog.channel.sent, [])

    async def test_cancel_waits_for_an_in_flight_publish_and_removes_it(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})
        gate = asyncio.Event()
        started = asyncio.Event()

        async def slow_publish(week, post, *, ping=True):
            started.set()
            await gate.wait()
            await cog.config.week_post_messages.set({week: [21, 22]})
            cog.calls.append(("PUBLISH", week))

        cog.publish_post = slow_publish
        with _at(AFTER):
            poller = asyncio.create_task(cog._publish_due_weeks(AFTER, []))
            await started.wait()
            cancel = asyncio.create_task(cog.confirm_week_cancel(_Interaction(), WEEK))
            await asyncio.sleep(0)
            self.assertFalse(await cog.is_cancelled(WEEK))
            gate.set()
            await asyncio.gather(poller, cancel)
        self.assertTrue(await cog.is_cancelled(WEEK))
        self.assertEqual(sorted(cog.channel.deleted), [21, 22])

    async def test_undo_twice_posts_once(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})
        cog.config.cancelled_weeks.value = [WEEK]
        cog.config.published_weeks.value = [WEEK]
        gate = asyncio.Event()
        started = asyncio.Event()

        async def slow_publish(week, post, *, ping=True):
            started.set()
            await gate.wait()
            cog.calls.append(("PUBLISH", week))

        cog.publish_post = slow_publish
        with _at(AFTER):
            first = _Interaction()
            second = _Interaction()
            one = asyncio.create_task(cog.undo_week_cancel(first, WEEK))
            await started.wait()
            two = asyncio.create_task(cog.undo_week_cancel(second, WEEK))
            await asyncio.sleep(0)
            gate.set()
            await asyncio.gather(one, two)
        self.assertEqual(cog.calls.count(("PUBLISH", WEEK)), 1)
        self.assertIn("not cancelled", second.said[-1])

    async def test_publish_post_racing_a_cancel_removes_what_it_sent(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})
        cog.publish_post = pn.PatchNotes.publish_post.__get__(cog)
        cog.channel.gate = asyncio.Event()
        with _at(AFTER):
            publish = asyncio.create_task(cog.publish_post(WEEK, {"messages": ["# Update 5.7"]}, ping=False))
            await cog.channel.sending.wait()
            await cog.confirm_week_cancel(_Interaction(), WEEK)
            cog.channel.gate.set()
            await publish
        self.assertEqual(cog.channel.sent, ["# Update 5.7"])
        self.assertEqual(cog.channel.deleted, [1001])
        self.assertEqual(await cog.config.week_post_messages(), {})

    async def test_undo_holds_the_poller_off_until_it_has_posted(self) -> None:
        # Cancelled before 18:00 and undone just after, before the poller released it.
        cog = _cog({"postponed": False, "deferred_to": None})
        cog.config.cancelled_weeks.value = [WEEK]
        gate = asyncio.Event()
        started = asyncio.Event()

        async def slow_publish(week, post, *, ping=True):
            started.set()
            await gate.wait()
            cog.calls.append(("PUBLISH", week))

        cog.publish_post = slow_publish
        with _at(AFTER):
            undo = asyncio.create_task(cog.undo_week_cancel(_Interaction(), WEEK))
            await started.wait()
            poller = asyncio.create_task(cog._publish_due_weeks(AFTER, []))
            await asyncio.sleep(0)
            gate.set()
            await asyncio.gather(undo, poller)
        self.assertEqual(cog.calls.count(("PUBLISH", WEEK)), 1)
        self.assertEqual(await cog.config.published_weeks(), [WEEK])

    async def test_a_line_postpone_waits_for_a_cancel_and_then_refuses(self) -> None:
        status = {"postponed": False, "deferred_to": None}
        cog = _cog(status)
        interaction = _Interaction()
        async with cog._week_lock:
            postpone = asyncio.create_task(cog.confirm_postpone(interaction, WEEK, "bullet-1"))
            await asyncio.sleep(0)
            cog.config.cancelled_weeks.value = [WEEK]
        await postpone
        self.assertEqual(interaction.said, [pn._CANCELLED_REPLY])
        self.assertFalse(status["postponed"])

    async def test_a_plain_list_post_racing_a_cancel_is_removed(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})

        async def no_post(_week):
            return None

        cog.fetch_post = no_post
        cog.page_url = "https://www.tfminecraft.net/updates"
        cog.channel.gate = asyncio.Event()
        with _at(AFTER):
            publish = asyncio.create_task(pn.PatchNotes.publish_week(cog, WEEK, ping=False))
            await cog.channel.sending.wait()
            await cog.confirm_week_cancel(_Interaction(), WEEK)
            cog.channel.gate.set()
            await publish
        self.assertEqual(len(cog.channel.sent), 1)
        self.assertEqual(cog.channel.deleted, [1001])
        self.assertEqual(await cog.config.week_messages(), {})

    async def test_a_postpone_waits_for_a_cancel_and_then_refuses(self) -> None:
        status = {"postponed": False, "deferred_to": None}
        cog = _cog(status)
        interaction = _Interaction()
        async with cog._week_lock:
            postpone = asyncio.create_task(cog.confirm_week_postpone(interaction, WEEK))
            await asyncio.sleep(0)
            cog.config.cancelled_weeks.value = [WEEK]
        await postpone
        self.assertEqual(interaction.said, [pn._CANCELLED_REPLY])
        self.assertFalse(status["postponed"])
        self.assertNotIn(("POST", f"/patchnotes/staff/weeks/{WEEK}/postpone"), cog.calls)

    async def test_a_refused_approval_leaves_the_week_for_the_poller(self) -> None:
        status = {"postponed": True, "deferred_to": None}
        cog = _cog(status)
        cog.config.cancelled_weeks.value = [WEEK]
        real = cog.api_request

        async def sticky_hold(method, path, payload=None):
            if path.endswith("/undo-postpone"):
                cog.calls.append((method, path))
                return 200, "{}", {}
            return await real(method, path, payload)

        cog.api_request = sticky_hold
        await cog._publish_due_weeks(AFTER, [])
        self.assertEqual(cog.approve_answers, [409])
        self.assertEqual(await cog.config.published_weeks(), [])

    async def test_cancel_is_rolled_back_when_the_api_is_unreachable(self) -> None:
        cog = _cog({"postponed": True, "deferred_to": None})

        async def unreachable(method, path, payload=None):
            raise OSError("connection refused")

        cog.api_request = unreachable
        interaction = _Interaction()
        await cog.confirm_week_cancel(interaction, WEEK)
        self.assertFalse(await cog.is_cancelled(WEEK))
        self.assertIn("connection refused", interaction.said[-1])

    async def test_cog_load_reattaches_the_cancel_buttons(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})
        views = []
        cog.bot = SimpleNamespace(add_view=views.append)
        state = {
            "review_messages": {},
            "test_weeks": [],
            "postpone_confirm": {},
            "postpone_undo": {},
            "review_bundles": {},
            "week_postpone_confirm": [],
            "week_postpone_undo": [],
            "week_cancel_confirm": ["2026-W44"],
            "cancelled_weeks": [WEEK],
        }
        for key, value in state.items():
            setattr(cog.config, key, _Value(value))

        async def no_poll():
            return None

        cog.load_settings = lambda: {}
        cog.apply_settings = lambda settings: None
        cog._poll_loop = no_poll
        cog.poll_interval = 60
        cog.api_base_url = ""
        await cog.cog_load()
        await cog._poll_task
        attached = {(type(view).__name__, view.week) for view in views}
        self.assertIn(("WeekCancelConfirmView", "2026-W44"), attached)
        self.assertIn(("WeekUndoCancelView", WEEK), attached)

    async def test_the_review_waits_for_a_writer_that_is_out_of_usage(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})
        cog.review_channel_id = 5
        lines = []

        async def post_week_review(week, **_):
            lines.append(week)

        cog.post_week_review = post_week_review
        waiting = {"messages": [], "job": {"status": "queued", "retry_at": "2026-11-06T12:10:00Z"}}
        at_one, at_three, at_five = (
            datetime(2026, 11, 6, hour, 30, tzinfo=timezone.utc) for hour in (12, 14, 16)
        )
        for post, now, due in (
            (waiting, at_one, False), (waiting, at_three, False), (waiting, at_five, True),
            ({"messages": [], "job": {"status": "running", "retry_at": None}}, at_one, True), (None, at_one, True),
        ):
            async def fetch_post(_week, found=post):
                return found

            cog.fetch_post = fetch_post
            lines.clear()
            self.assertEqual(await cog.post_due_review(WEEK, ping=False, now=now), due)
            self.assertEqual(lines, [WEEK] if due else [])

    async def test_a_posted_week_is_only_written_again_when_asked(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None}, posts={WEEK: [7]})
        written = []

        async def write_post(week, requester):
            written.append((week, requester))
            return {"label": "5.7", "messages": ["a"], "has_previous": True,
                    "report": {"writer": "codex:x", "checks": 1}}

        cog.write_post = write_post
        interaction = _Interaction()
        interaction.response = SimpleNamespace(defer=mock.AsyncMock())
        command = pn.PatchNotes.write_post_cmd.callback
        await command(cog, interaction, WEEK)
        self.assertEqual(written, [])
        self.assertIn("already in #updates", interaction.said[-1])
        await command(cog, interaction, WEEK, True)
        self.assertEqual(written, [(WEEK, 42)])
        self.assertIn("Written by Codex, checked once.", interaction.said[-1])
        self.assertIn("undo-write", interaction.said[-1])
        cog.config.week_post_messages = _Value({})
        await command(cog, interaction, WEEK)
        self.assertEqual(len(written), 2)

    async def test_a_write_can_be_undone(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})
        answers = [(200, "", {"label": "5.7", "messages": ["a"]}), (404, "", {"detail": "There is no earlier version"})]
        calls = []

        async def api_request(method, path, payload=None):
            calls.append((method, path))
            return answers[len(calls) - 1]

        cog.api_request = api_request
        interaction = _Interaction()
        interaction.response = SimpleNamespace(defer=mock.AsyncMock())
        for expected in ("Put back the earlier version of Update 5.7", "There is no earlier version"):
            await pn.PatchNotes.undo_write_cmd.callback(cog, interaction, WEEK)
            self.assertIn(expected, interaction.said[-1])
        self.assertEqual(set(calls), {("POST", f"/patchnotes/staff/weeks/{WEEK}/post/restore")})

    async def test_buttons_have_unique_persistent_ids(self) -> None:
        cog = _cog({"postponed": False, "deferred_to": None})
        views = (
            pn.WeekReviewView(cog, WEEK),
            pn.WeekUndoPostponeView(cog, WEEK),
            pn.WeekCancelConfirmView(cog, WEEK),
            pn.WeekUndoCancelView(cog, WEEK),
        )
        ids = [item.custom_id for view in views for item in view.children]
        self.assertEqual(len(ids), 9)
        self.assertEqual(len(ids), len(set(ids)))
        self.assertTrue(all(view.is_persistent() for view in views))


if __name__ == "__main__":
    unittest.main()
