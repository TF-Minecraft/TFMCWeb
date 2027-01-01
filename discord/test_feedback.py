"""The feedback cog against a local API; no Discord login is used."""
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, Mock, patch

from aiohttp import web
import discord

sys.path.insert(0, str(Path(__file__).parent))
from feedback.feedback import FORM_URL, POST, Feedback, _load

PERSON = 323456789012345678


def forbidden():
    return discord.Forbidden(SimpleNamespace(status=403, reason="Forbidden"), "closed")


class FeedbackTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.counts = {"channel": 2, str(PERSON): 1}
        self.listed = None
        self.open = True
        self.sent = []

        async def notices(request):
            assert request.headers["X-Staff-Key"] == "test-staff"
            return web.json_response({"open": self.open, "targets": self.listed or list(self.counts)})

        async def check(request):
            return web.json_response({"count": self.counts.get((await request.json())["target"], 0), "until": "2026-05-05"})

        async def sent(request):
            body = await request.json()
            assert body["until"] == "2026-05-05"
            self.sent.append(body["target"])
            return web.json_response({"ok": True})

        app = web.Application()
        app.router.add_post("/feedback/notices", notices)
        app.router.add_post("/feedback/notices/check", check)
        app.router.add_post("/feedback/notices/sent", sent)
        self.runner = web.AppRunner(app)
        await self.runner.setup()
        site = web.TCPSite(self.runner, "127.0.0.1", 0)
        await site.start()
        self.channel, self.person = SimpleNamespace(send=AsyncMock()), SimpleNamespace(send=AsyncMock())
        bot = SimpleNamespace(get_channel=Mock(return_value=self.channel), get_user=Mock(return_value=self.person),
                              fetch_user=AsyncMock())
        self.cog = Feedback(bot)
        self.cog._apply({"api_base_url": f"http://127.0.0.1:{site._server.sockets[0].getsockname()[1]}",
                         "staff_key": "test-staff", "staff_channel_id": 5, "staff_role_id": 7})

    async def asyncTearDown(self):
        await self.runner.cleanup()

    async def test_sends_counts_and_records_them(self):
        await self.cog.send_notices()
        self.assertIn("2 messages for all staff", self.channel.send.await_args.args[0])
        self.assertIn("1 message for you", self.person.send.await_args.args[0])
        self.assertEqual(self.sent, ["channel", str(PERSON)])

    async def test_someone_who_lost_access_after_the_list_gets_nothing(self):
        self.listed, self.counts = [str(PERSON)], {}
        await self.cog.send_notices()
        self.person.send.assert_not_awaited()
        self.assertEqual(self.sent, [])

    async def test_closed_dms_are_not_retried_and_one_failure_does_not_stop_the_rest(self):
        self.channel.send.side_effect = forbidden()
        self.person.send.side_effect = forbidden()
        await self.cog.send_notices()
        self.assertEqual(self.sent, [str(PERSON)])

    def test_a_broken_config_never_logs_its_lines(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "config.yml"
            path.write_text('staff_key: "secret-key\n', encoding="utf-8")
            with patch("feedback.feedback.CONFIG_PATH", path), self.assertLogs("red.feedback") as logs:
                self.assertEqual(_load(), {})
        self.assertNotIn("secret-key", "".join(logs.output))

    def interaction(self, role=7):
        return SimpleNamespace(
            user=SimpleNamespace(roles=[SimpleNamespace(id=role)]), channel=SimpleNamespace(send=AsyncMock()),
            response=SimpleNamespace(defer=AsyncMock(), send_message=AsyncMock()),
            followup=SimpleNamespace(send=AsyncMock()))

    async def test_staff_post_the_form_link(self):
        event = self.interaction()
        await Feedback.feedback_post.callback(self.cog, event)
        self.assertEqual(event.channel.send.await_args.args, (POST,))
        button = event.channel.send.await_args.kwargs["view"].children[0]
        self.assertEqual((button.style, button.label, button.url),
                         (discord.ButtonStyle.link, "Send It Anonymously", FORM_URL))

    async def test_nothing_is_posted_by_others_or_while_the_form_is_shut(self):
        event = self.interaction(role=8)
        await Feedback.feedback_post.callback(self.cog, event)
        event.channel.send.assert_not_awaited()
        self.open = False
        event = self.interaction()
        await Feedback.feedback_post.callback(self.cog, event)
        event.channel.send.assert_not_awaited()
        self.cog.staff_role_id = 0
        event = self.interaction(role=0)
        await Feedback.feedback_post.callback(self.cog, event)
        event.channel.send.assert_not_awaited()


if __name__ == "__main__":
    unittest.main()
