"""Staff review API for weekly patch note bullets.

Create and queue routes are staff-only. The public week routes return approved
bullets and never include a deny reason.
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, field_validator

from src import database
from src.api.map_access import require_site_staff
from src.patchnotes.compose import (
    POST_SCHEMA,
    clean_message,
    compose_prompt,
    facts_truncated,
    feedback_review_prompt,
    review_prompt,
    fallback_messages,
    improve_prompt,
    messages_from_response,
    render_facts,
    web_extras_from_response,
    grouped_inputs,
    missing_groups,
)
from src.patchnotes.db import (
    POST_JOB_KINDS,
    BulletNotFound,
    BulletNotOpen,
    BulletNotPending,
    JobActive,
    JobNotRunning,
    PatchnotesConfigError,
    PatchnotesDBError,
    TOPICS,
    WEEKLY_REQUESTER,
    WeekAlreadyCarried,
    WeekNotPostponed,
    WeekPostponed,
    add_folder_rule,
    add_player_note,
    apply_feedback,
    apply_sort,
    approve_bullet,
    approve_pending_week,
    approve_post,
    claim_job,
    create_job,
    current_week,
    defer_postponed_week,
    deny_bullet,
    drop_bullet,
    ensure_folder,
    finish_job,
    friday,
    get_act,
    get_bullet,
    get_facts,
    get_folder,
    get_job,
    get_post,
    get_published_post,
    get_week_status,
    insert_bullet,
    insert_sourced_bullet,
    latest_job,
    list_approved,
    list_denied,
    list_folders,
    list_open_bullets,
    list_pending,
    list_published_notes,
    list_published_posts,
    list_published_weeks,
    list_review_weeks,
    list_sync_tasks,
    load_preview,
    migrate,
    observe_folder,
    parse_week,
    patch_label,
    postpone_week,
    queue_sync_task,
    remove_added_folder,
    replace_preview,
    request_added_folder,
    reset_week,
    restore_bullet,
    revise_denied_bullet,
    save_facts,
    list_player_notes,
    recent_posts,
    remove_player_note,
    requeue_job,
    restore_post,
    save_post,
    set_act,
    undo_postpone,
    update_bullet,
)
from src.patchnotes.feedback import (
    FEEDBACK_SCHEMA,
    SORT_SCHEMA,
    FeedbackError,
    _json_object,
    edits_from_response,
    feedback_prompt,
    sort_edits_from_response,
    sort_prompt,
)
from src.patchnotes.folders import catalog_entries, clean_folder_name, safe_rule
from src.patchnotes.safety import hidden_knowledge_warning, hidden_words, names_hidden
from src.patchnotes.summarize import player_text, signature_ok, strip_pr_numbers, summarize_push
from src.skins.auth import HEADER_STAFF_KEY, require_staff_key

logger = logging.getLogger("patchnotes.routes")

patchnotes_router = APIRouter(prefix="/patchnotes", tags=["patchnotes"])

SectionName = Literal["new", "fixed", "adjusted", "technical"]


def _require_staff(x_staff_key: str | None) -> None:
    try:
        require_staff_key(x_staff_key)
    except Exception as e:
        raise HTTPException(status_code=401, detail="Invalid or missing staff key") from e


def _require_staff_or_session(
    x_staff_key: str | None,
    authorization: str | None,
) -> None:
    """Accept the shared bot key or a site-staff Bearer session."""
    if x_staff_key is not None:
        _require_staff(x_staff_key)
        return
    require_site_staff(authorization)


def _staff_guard(
    x_staff_key: str | None = Header(default=None, alias=HEADER_STAFF_KEY),
    authorization: str | None = Header(default=None),
) -> None:
    """Run before body validation so a missing key is 401, not 422."""
    _require_staff_or_session(x_staff_key, authorization)


def _client_detail(exc: Exception) -> str:
    if isinstance(exc, PatchnotesDBError):
        return "Patch notes database is unavailable. Check server logs."
    if isinstance(exc, PatchnotesConfigError):
        return "Patch notes are misconfigured. Check server logs."
    return "Patch notes request failed. Check server logs."




def _iso(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.isoformat()
    return str(value)


def _serialize(row: dict[str, Any], *, public: bool) -> dict[str, Any]:
    payload = {
        "id": str(row["id"]),
        "week": row["week"],
        "section": row["section"],
        "body": strip_pr_numbers(str(row.get("body") or "")).strip(),
        "created_at": _iso(row.get("created_at")),
        "highlight": bool(row.get("highlight")),
    }
    topic = str(row.get("topic") or "").strip()
    if topic:
        payload["topic"] = topic
    if public:
        return payload
    payload["status"] = row["status"]
    payload["deny_reason"] = row.get("deny_reason")
    payload["reviewed_at"] = _iso(row.get("reviewed_at"))
    warning = hidden_knowledge_warning(str(row.get("body") or ""))
    if warning:
        payload["warning"] = warning
    note = str(row.get("revision_note") or "").strip()
    if note:
        payload["revision_note"] = note
    return payload


def _public_bullets(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The lines players may see. Older lines can name something that was hidden later."""
    if hidden_words() is None:
        return []
    return [_serialize(row, public=True) for row in rows if not names_hidden(str(row.get("body") or ""))]


def _week_or_400(week: str) -> str:
    try:
        return parse_week(week)
    except ValueError as e:
        raise HTTPException(status_code=400, detail="Invalid week") from e


class CreateBulletBody(BaseModel):
    section: SectionName
    body: str = Field(..., min_length=1, max_length=1000)
    week: str | None = None
    source_key: str | None = None

    @field_validator("body")
    @classmethod
    def _strip_body(cls, value: str) -> str:
        text = value.strip()
        if not text:
            raise ValueError("body is required")
        return text

    @field_validator("week")
    @classmethod
    def _check_week(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return parse_week(value)

    @field_validator("source_key")
    @classmethod
    def _check_source(cls, value: str | None) -> str | None:
        if value is None:
            return None
        text = value.strip()
        if not text or len(text) > 200:
            raise ValueError("source_key is invalid")
        return text


class RequesterBody(BaseModel):
    """Who asked for a job: the Discord id of the staff member, or the bot's own Friday run."""

    requester_id: str | None = Field(default=None, pattern=r"^\d{1,20}$")
    automatic: bool = False

    @property
    def requester(self) -> str | None:
        return self.requester_id or (WEEKLY_REQUESTER if self.automatic else None)


class FeedbackBody(BaseModel):
    feedback: str = Field(..., min_length=1, max_length=1000)
    requester_id: str | None = Field(default=None, pattern=r"^\d{1,20}$")

    @field_validator("feedback")
    @classmethod
    def _strip_feedback(cls, value: str) -> str:
        text = value.strip()
        if not text:
            raise ValueError("feedback is required")
        return text


class DenyBulletBody(BaseModel):
    reason: str = Field(..., min_length=1, max_length=500)

    @field_validator("reason")
    @classmethod
    def _strip_reason(cls, value: str) -> str:
        text = value.strip()
        if not text:
            raise ValueError("reason is required")
        return text


def _bullet_id_or_404(bullet_id: str) -> str:
    """A non-UUID never reaches Postgres, so a bad id is the same as a missing row."""
    try:
        return str(uuid.UUID(bullet_id))
    except ValueError as e:
        raise HTTPException(status_code=404, detail="Bullet not found") from e


def _review_http(exc: Exception) -> HTTPException:
    if isinstance(exc, BulletNotFound):
        return HTTPException(status_code=404, detail="Bullet not found")
    if isinstance(exc, BulletNotPending):
        return HTTPException(status_code=409, detail="Bullet is not pending")
    if isinstance(exc, ValueError):
        return HTTPException(status_code=422, detail=str(exc))
    raise exc


_PUBLISHED_PAGE_LIMIT = 52


@patchnotes_router.get("")
def published_notes(limit: int = 8, before: str | None = None):
    """A bounded page of approved weeks, newest first.

    `before` is an exclusive week cursor. `has_more` is true when an older week
    exists past this page.
    """
    if limit < 1 or limit > _PUBLISHED_PAGE_LIMIT:
        raise HTTPException(status_code=400, detail="limit must be from 1 to 52")
    before_key = _week_or_400(before) if before else None
    try:
        migrate()
        weeks, has_more = list_published_notes(limit=limit, before=before_key)
    except (PatchnotesDBError, PatchnotesConfigError) as e:
        logger.exception("published_notes failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return {
        "weeks": [
            {
                "week": week["week"],
                "bullets": _public_bullets(week["bullets"]),
            }
            for week in weeks
        ],
        "has_more": has_more,
    }


_PUBLIC_SINGLE_LINE_BLOCK = re.compile(r"^(?:#{1,3} |-#(?:\s|$))")
_PUBLIC_BULLET_START = re.compile(r"^[ \t]*[-*\u2022] ")


def _split_public_blocks(paragraph: str) -> list[str]:
    """Split a blank-line-delimited paragraph into headings, subtext, bullets and wrapped blocks."""
    blocks: list[list[str]] = []
    single_line = False
    for line in paragraph.splitlines():
        if _PUBLIC_SINGLE_LINE_BLOCK.match(line):
            blocks.append([line])
            single_line = True
        elif _PUBLIC_BULLET_START.match(line) or single_line or not blocks:
            blocks.append([line])
            single_line = False
        else:
            blocks[-1].append(line)
    return ["\n".join(lines) for lines in blocks]


def _filter_public_blocks(paragraph: str) -> list[str]:
    """Drop hidden-word blocks from a paragraph while still catching names split across blocks."""
    kept: list[str] = []
    for block in _split_public_blocks(paragraph):
        # Collapse wrapped lines so a hidden name split across lines ("Red\n  Stone") still matches.
        if names_hidden(" ".join(block.split())):
            continue
        kept_lines = [line for line in block.splitlines() if not names_hidden(line)]
        joined = "\n".join(kept_lines).rstrip()
        if joined.strip():
            kept.append(joined)
    if not kept or not names_hidden(" ".join("\n".join(kept).split())):
        return kept
    # A hidden name spans adjacent surviving blocks (e.g. a heading and the line below it).
    drop: set[int] = set()
    for i in range(len(kept) - 1):
        if names_hidden(" ".join((kept[i] + " " + kept[i + 1]).split())):
            drop.add(i)
            drop.add(i + 1)
    kept = [block for i, block in enumerate(kept) if i not in drop]
    if kept and names_hidden(" ".join("\n".join(kept).split())):
        return []
    return kept


def _public_post(post: dict[str, Any] | None) -> dict[str, Any] | None:
    if hidden_words() is None:
        return None
    """Published composed post stripped of any hidden-word lines or paragraphs."""
    if not post or not post.get("messages"):
        return None
    messages: list[str] = []
    for raw in post.get("messages") or []:
        kept_paragraphs: list[str] = []
        for paragraph in re.split(r"\n\s*\n", str(raw)):
            joined_paragraph = "\n".join(_filter_public_blocks(paragraph)).strip()
            if joined_paragraph:
                kept_paragraphs.append(joined_paragraph)
        text = "\n\n".join(kept_paragraphs).strip()
        if text:
            messages.append(text)
    if not messages:
        return None
    extras = [
        str(raw).strip()
        for raw in post.get("web_extras") or []
        if isinstance(raw, str) and raw.strip() and not names_hidden(raw)
    ]
    return {
        "messages": messages,
        "web_extras": extras,
        **({"under_the_hood": [line for line in post["under_the_hood"]
                               if isinstance(line, str) and line.strip() and not names_hidden(line)]}
           if post.get("under_the_hood") else {}),
        "source": post.get("source"),
    }


def _post_summary(post: dict[str, Any] | None) -> dict[str, str] | None:
    """Extract the headline and opening lead sentence from a published post for the index."""
    cleaned = _public_post(post)
    if not cleaned:
        return None
    lines = [line.strip() for line in cleaned["messages"][0].splitlines() if line.strip()]
    title = ""
    lead = ""
    for line in lines:
        if line.startswith("# "):
            if title:
                # A second `# ` starts the first body section, so there is no intro paragraph.
                break
            title = line[2:].strip()
            continue
        if line.startswith("## "):
            if not title:
                title = line[3:].strip()
            elif not title.lower().startswith("update "):
                title = f"{title}: {line[3:].strip()}"
            # An `Update N` headline keeps its `## ` subtitle out of the title; the lead may still follow.
            continue
        if line.startswith("-#"):
            continue
        if line.startswith("#") or line.startswith("- "):
            break
        lead = line
        break
    if not title and not lead:
        return None
    return {"title": title, "lead": lead}


@patchnotes_router.get("/weeks")
def published_weeks():
    """Weeks that have an approved post or bullet, newest first."""
    try:
        migrate()
        weeks = list_published_weeks()
        posts = list_published_posts(weeks)
    except (PatchnotesDBError, PatchnotesConfigError) as e:
        logger.exception("published_weeks failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    summaries: dict[str, dict[str, str]] = {}
    for week, post in posts.items():
        summary = _post_summary(post)
        if summary:
            summaries[week] = summary
    return {"weeks": weeks, "summaries": summaries}


@patchnotes_router.get("/weeks/{week}")
def published_week(week: str):
    """Approved bullets and published weekly post for one week."""
    week_key = _week_or_400(week)
    try:
        migrate()
        bullets = list_approved(week_key)
        post = _public_post(get_published_post(week_key))
    except (PatchnotesDBError, PatchnotesConfigError) as e:
        logger.exception("published_week failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    payload: dict[str, Any] = {"week": week_key, "bullets": _public_bullets(bullets)}
    if post is not None:
        payload["post"] = post
    return payload


_WEBHOOK_MAX_BYTES = 1_000_000


@patchnotes_router.post("/github")
async def github_push(request: Request):
    """Create pending bullets from a signed push to the default branch.

    Set GITHUB_WEBHOOK_SECRET and point the TF-Minecraft webhook at this route.
    Nothing here is published. Staff still approve or deny each line.
    """
    raw = await request.body()
    if len(raw) > _WEBHOOK_MAX_BYTES:
        raise HTTPException(status_code=413, detail="Payload too large")
    secret = os.environ.get("GITHUB_WEBHOOK_SECRET", "").strip()
    if not secret:
        raise HTTPException(status_code=503, detail="GitHub webhook is not configured")
    if not signature_ok(raw, request.headers.get("X-Hub-Signature-256"), secret):
        raise HTTPException(status_code=401, detail="Invalid signature")
    event = (request.headers.get("X-GitHub-Event") or "").strip().lower()
    if event == "ping":
        return {"ok": True}
    if event != "push":
        return {"ok": True, "ignored": True}
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=400, detail="Invalid JSON") from e
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Invalid JSON")
    notes = summarize_push(payload)
    if not notes.accepted:
        return {"ok": True, "ignored": True, "created": 0}
    created = 0
    duplicates = 0
    try:
        migrate()
        for draft in notes.drafts:
            try:
                row = insert_sourced_bullet(
                    section=draft.section,
                    body=draft.body,
                    source_key=draft.source_key,
                )
            except ValueError:
                logger.exception("Skipping a patch note draft that failed validation")
                continue
            if row is None:
                duplicates += 1
            else:
                created += 1
    except (PatchnotesDBError, PatchnotesConfigError) as e:
        logger.exception("github_push failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    if notes.withheld:
        logger.warning("Withheld %s patch note line(s) from a GitHub push", notes.withheld)
    return {
        "ok": True,
        "created": created,
        "duplicates": duplicates,
        "withheld": notes.withheld,
    }


@patchnotes_router.post("/staff/bullets", dependencies=[Depends(_staff_guard)])
def staff_create_bullet(body: CreateBulletBody):
    try:
        migrate()
        if body.source_key:
            source_key = body.source_key
            if names_hidden(body.body):
                return {"withheld": True, "source_key": source_key}
            # One server-edit note per plugin per week. The watcher omits the week.
            if source_key.startswith("watch:") and source_key.count(":") == 1:
                source_key = f"{source_key}:{current_week()}"
            row = insert_sourced_bullet(
                section=body.section,
                body=body.body,
                source_key=source_key,
            )
            if row is None:
                return {"duplicate": True, "source_key": body.source_key}
        else:
            row = insert_bullet(section=body.section, body=body.body, week=body.week)
    except (PatchnotesDBError, PatchnotesConfigError) as e:
        logger.exception("staff_create_bullet failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    return _serialize(row, public=False)


class PreviewBody(BaseModel):
    week: str | None = None

    @field_validator("week")
    @classmethod
    def _check_week(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return parse_week(value)


def _preview_snapshot(week: str) -> list[dict[str, str]]:
    """Approved lines plus anything still waiting, without review fields."""
    approved = list_approved(week)
    seen = {str(row["id"]) for row in approved}
    pending = [row for row in list_pending(week) if str(row["id"]) not in seen]
    return [
        {"id": str(row["id"]), "section": str(row["section"]), "body": str(row["body"])}
        for row in approved + pending
    ]


def _preview_payload(row: dict[str, Any]) -> dict[str, Any]:
    bullets = row.get("bullets") if isinstance(row.get("bullets"), list) else []
    clean = []
    for bullet in bullets:
        if not isinstance(bullet, dict):
            continue
        clean.append(
            {
                "id": str(bullet.get("id") or ""),
                "section": bullet.get("section"),
                "body": bullet.get("body"),
            }
        )
    return {
        "week": row["week"],
        "expires_at": _iso(row.get("expires_at")),
        "bullets": clean,
    }


@patchnotes_router.post("/staff/preview", dependencies=[Depends(_staff_guard)])
def staff_create_preview(body: PreviewBody):
    """Save this week's notes as a staff-only page that expires in one hour."""
    week_key = body.week or current_week()
    try:
        migrate()
        row = replace_preview(week=week_key, bullets=_preview_snapshot(week_key))
    except (PatchnotesDBError, PatchnotesConfigError) as e:
        logger.exception("staff_create_preview failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    return _preview_payload(row)


@patchnotes_router.get("/staff/preview", dependencies=[Depends(_staff_guard)])
def staff_read_preview():
    """The test note, if it has not expired. Missing and expired both 404."""
    try:
        migrate()
        row = load_preview()
    except (PatchnotesDBError, PatchnotesConfigError) as e:
        logger.exception("staff_read_preview failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    if row is None:
        raise HTTPException(status_code=404, detail="No test preview")
    return _preview_payload(row)


def _folder_payload(row: dict[str, Any], syncing: set[str]) -> dict[str, Any]:
    rules = row.get("rules") if isinstance(row.get("rules"), list) else []
    unclassified = row.get("unclassified") if isinstance(row.get("unclassified"), list) else []
    return {
        "name": row["name"],
        "origin": row["origin"],
        "repo": row.get("repo"),
        "status": row["status"],
        "dangerous": bool(row.get("dangerous")),
        "reject_reason": row.get("reject_reason"),
        "rules": rules,
        "unclassified": unclassified,
        "sync_task": row["name"] in syncing,
    }


class FolderNameBody(BaseModel):
    name: str

    @field_validator("name")
    @classmethod
    def _check_name(cls, value: str) -> str:
        return clean_folder_name(value)


class FolderCatalogBody(BaseModel):
    present: list[str] = Field(default_factory=list)

    @field_validator("present")
    @classmethod
    def _check_present(cls, value: list[str]) -> list[str]:
        return [clean_folder_name(item) for item in value]


class FolderObservationBody(BaseModel):
    status: Literal["pending", "active", "rejected"]
    rules: list[str] | None = None
    unclassified: list[str] = Field(default_factory=list)
    reject_reason: str | None = None
    dangerous: bool | None = None

    @field_validator("rules")
    @classmethod
    def _check_rules(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        return [safe_rule(item) for item in value]

    @field_validator("reject_reason")
    @classmethod
    def _check_reason(cls, value: str | None) -> str | None:
        if value is None:
            return None
        text = value.strip()
        return text[:300] or None


class FolderTrackBody(BaseModel):
    glob: str

    @field_validator("glob")
    @classmethod
    def _check_glob(cls, value: str) -> str:
        return safe_rule(value)


class SyncTaskBody(BaseModel):
    folder: str

    @field_validator("folder")
    @classmethod
    def _check_folder(cls, value: str) -> str:
        return clean_folder_name(value)


@patchnotes_router.get("/staff/folders", dependencies=[Depends(_staff_guard)])
def staff_list_folders():
    """Repo plugins, content packs, and folders staff added."""
    try:
        migrate()
        rows = list_folders()
        syncing = set(list_sync_tasks(current_week()))
    except (PatchnotesDBError, PatchnotesConfigError) as e:
        logger.exception("staff_list_folders failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return {"folders": [_folder_payload(row, syncing) for row in rows]}


@patchnotes_router.post("/staff/folders", dependencies=[Depends(_staff_guard)])
def staff_add_folder(body: FolderNameBody):
    """Ask the host watcher to verify a plugin folder on TFMCMain."""
    try:
        migrate()
        row = request_added_folder(body.name)
    except (PatchnotesDBError, PatchnotesConfigError) as e:
        logger.exception("staff_add_folder failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e)) from e
    return _folder_payload(row, set())


@patchnotes_router.delete("/staff/folders/{name}", dependencies=[Depends(_staff_guard)])
def staff_remove_folder(name: str):
    try:
        folder_name = clean_folder_name(name)
        migrate()
        remove_added_folder(folder_name)
    except BulletNotFound as e:
        raise HTTPException(status_code=404, detail="Folder not found") from e
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e)) from e
    except (PatchnotesDBError, PatchnotesConfigError) as e:
        logger.exception("staff_remove_folder failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return {"removed": folder_name}


@patchnotes_router.post("/staff/folders/catalog", dependencies=[Depends(_staff_guard)])
def staff_ensure_catalog(body: FolderCatalogBody):
    """Keep repo plugins and content packs that exist on TFMCMain."""
    present = set(body.present)
    try:
        migrate()
        kept = []
        for entry in catalog_entries():
            if entry["name"] not in present:
                continue
            row = ensure_folder(
                name=entry["name"],
                origin=entry["origin"],
                repo=entry["repo"],
                dangerous=entry["dangerous"],
                rules=entry["rules"],
            )
            kept.append(row["name"])
    except (PatchnotesDBError, PatchnotesConfigError) as e:
        logger.exception("staff_ensure_catalog failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    return {"ensured": kept}


@patchnotes_router.post("/staff/folders/{name}/observation", dependencies=[Depends(_staff_guard)])
def staff_observe_folder(name: str, body: FolderObservationBody):
    try:
        folder_name = clean_folder_name(name)
        migrate()
        row = observe_folder(
            name=folder_name,
            status=body.status,
            rules=body.rules,
            unclassified=body.unclassified,
            reject_reason=body.reject_reason,
            dangerous=body.dangerous,
        )
    except BulletNotFound as e:
        raise HTTPException(status_code=404, detail="Folder not found") from e
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    except (PatchnotesDBError, PatchnotesConfigError) as e:
        logger.exception("staff_observe_folder failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return _folder_payload(row, set())


@patchnotes_router.post("/staff/folders/{name}/track", dependencies=[Depends(_staff_guard)])
def staff_track_rule(name: str, body: FolderTrackBody):
    """Extend a folder's rules so a new kind of file can be watched."""
    try:
        folder_name = clean_folder_name(name)
        migrate()
        row = add_folder_rule(folder_name, body.glob)
    except BulletNotFound as e:
        raise HTTPException(status_code=404, detail="Folder not found") from e
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    except (PatchnotesDBError, PatchnotesConfigError) as e:
        logger.exception("staff_track_rule failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return _folder_payload(row, set())


@patchnotes_router.post("/staff/sync-tasks", dependencies=[Depends(_staff_guard)])
def staff_queue_sync_task(body: SyncTaskBody):
    """Queue one Friday task to update GitHub from the main-server files."""
    try:
        migrate()
        row = get_folder(body.folder)
        if row is None or row["origin"] != "repo" or not row.get("repo"):
            raise HTTPException(status_code=404, detail="Folder is not a GitHub plugin")
        created = queue_sync_task(
            folder_name=body.folder,
            repo=str(row["repo"]),
            week=current_week(),
        )
    except HTTPException:
        raise
    except (PatchnotesDBError, PatchnotesConfigError) as e:
        logger.exception("staff_queue_sync_task failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return {"folder": body.folder, "created": created}


@patchnotes_router.get("/staff/queue", dependencies=[Depends(_staff_guard)])
def staff_queue(week: str | None = None):
    """Pending bullets, oldest first."""
    week_key = _week_or_400(week) if week is not None else None
    try:
        migrate()
        rows = list_pending(week_key)
    except (PatchnotesDBError, PatchnotesConfigError) as e:
        logger.exception("staff_queue failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return {"bullets": [_serialize(row, public=False) for row in rows]}


@patchnotes_router.post("/staff/bullets/{bullet_id}/approve", dependencies=[Depends(_staff_guard)])
def staff_approve_bullet(bullet_id: str):
    bullet_id = _bullet_id_or_404(bullet_id)
    try:
        migrate()
        row = approve_bullet(bullet_id)
    except (BulletNotFound, BulletNotPending, ValueError) as e:
        raise _review_http(e) from e
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_approve_bullet failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return _serialize(row, public=False)


@patchnotes_router.post("/staff/bullets/{bullet_id}/deny", dependencies=[Depends(_staff_guard)])
def staff_deny_bullet(bullet_id: str, body: DenyBulletBody):
    bullet_id = _bullet_id_or_404(bullet_id)
    try:
        migrate()
        row = deny_bullet(bullet_id, body.reason)
    except (BulletNotFound, BulletNotPending, ValueError) as e:
        raise _review_http(e) from e
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_deny_bullet failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    try:
        revision = revise_denied_bullet(row, body.reason)
    except (PatchnotesDBError, PatchnotesConfigError, database.Error, ValueError):
        logger.exception("staff_deny_bullet rewrite failed")
        revision = None
    payload = _serialize(row, public=False)
    payload["revision"] = _serialize(revision, public=False) if revision else None
    return payload


@patchnotes_router.get("/staff/bullets/{bullet_id}", dependencies=[Depends(_staff_guard)])
def staff_get_bullet(bullet_id: str):
    bullet_id = _bullet_id_or_404(bullet_id)
    try:
        migrate()
        row = get_bullet(bullet_id)
    except BulletNotFound as e:
        raise _review_http(e) from e
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_get_bullet failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return _serialize(row, public=False)


def _week_payload(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "week": row["week"],
        "postponed": bool(row.get("postponed")),
        "deferred_to": row.get("deferred_to"),
    }


@patchnotes_router.get("/staff/weeks/{week}", dependencies=[Depends(_staff_guard)])
def staff_week_status(week: str):
    week_key = _week_or_400(week)
    try:
        migrate()
        row = get_week_status(week_key)
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_week_status failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return _week_payload(row)


@patchnotes_router.post("/staff/weeks/{week}/postpone", dependencies=[Depends(_staff_guard)])
def staff_postpone_week(week: str):
    week_key = _week_or_400(week)
    try:
        migrate()
        row = postpone_week(week_key)
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_postpone_week failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return _week_payload(row)


@patchnotes_router.post("/staff/weeks/{week}/undo-postpone", dependencies=[Depends(_staff_guard)])
def staff_undo_postpone(week: str):
    week_key = _week_or_400(week)
    try:
        migrate()
        row = undo_postpone(week_key)
    except WeekAlreadyCarried as exc:
        raise HTTPException(409, f"Cannot undo. The notes have already been carried into {exc}.") from exc
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_undo_postpone failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return _week_payload(row)


@patchnotes_router.post("/staff/weeks/{week}/defer", dependencies=[Depends(_staff_guard)])
def staff_defer_week(week: str):
    week_key = _week_or_400(week)
    try:
        migrate()
        row = defer_postponed_week(week_key)
    except WeekNotPostponed as e:
        raise HTTPException(status_code=409, detail="Week is not postponed") from e
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_defer_week failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return _week_payload(row)


@patchnotes_router.post("/staff/weeks/{week}/auto-approve", dependencies=[Depends(_staff_guard)])
def staff_auto_approve_week(week: str):
    """Approve every line still waiting, except rewrites."""
    week_key = _week_or_400(week)
    try:
        migrate()
        approved = approve_pending_week(week_key)
    except WeekPostponed as e:
        raise HTTPException(status_code=409, detail="Week is postponed") from e
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_auto_approve_week failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return {"week": week_key, "approved": approved}


def _job_payload(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(row["id"]),
        "week": row["week"],
        "kind": row["kind"],
        "status": row["status"],
        "error": row.get("error"),
        "changed": row.get("changed"),
        "feedback": row.get("feedback"),
        "created_at": _iso(row.get("created_at")),
        "finished_at": _iso(row.get("finished_at")),
        "retry_at": _iso(row.get("not_before")),
    }


def _queue_job(week: str, kind: str, feedback: str | None = None, requester: str | None = None):
    week_key = _week_or_400(week)
    try:
        migrate()
        active = latest_job(week_key)
        if active and active["status"] in {"queued", "running"}:
            raise JobActive(week_key)
        if not list_open_bullets(week_key):
            raise HTTPException(status_code=422, detail="Nothing to rewrite for this week.")
        row = create_job(week_key, kind, feedback, requester=requester)
    except JobActive as e:
        raise HTTPException(status_code=409, detail="A rewrite is already running for this week.") from e
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("queue_job failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return {"job": _job_payload(row)}


@patchnotes_router.post("/staff/weeks/{week}/feedback", status_code=202, dependencies=[Depends(_staff_guard)])
def staff_week_feedback(week: str, body: FeedbackBody):
    return _queue_job(week, "feedback", body.feedback, body.requester_id)


@patchnotes_router.post("/staff/weeks/{week}/sort", status_code=202, dependencies=[Depends(_staff_guard)])
def staff_week_sort(week: str, body: RequesterBody | None = None):
    return _queue_job(week, "sort", requester=body.requester if body else None)


@patchnotes_router.get("/staff/weeks", dependencies=[Depends(_staff_guard)])
def staff_review_weeks():
    try:
        migrate()
        return {"current": current_week(), "weeks": list_review_weeks()}
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_review_weeks failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e


@patchnotes_router.get("/staff/weeks/{week}/review", dependencies=[Depends(_staff_guard)])
def staff_week_review(week: str):
    week_key = _week_or_400(week)
    try:
        migrate()
        payload = _week_payload(get_week_status(week_key))
        payload["bullets"] = [_serialize(row, public=False) for row in list_open_bullets(week_key)]
        payload["removed"] = [_serialize(row, public=False) for row in list_denied(week_key)]
        job = latest_job(week_key)
        payload["job"] = _job_payload(job) if job else None
        return payload
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_week_review failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e


def _job_id_or_404(job_id: str) -> str:
    try:
        return str(uuid.UUID(job_id))
    except ValueError as e:
        raise HTTPException(status_code=404, detail="Job not found") from e


def _job_lines(job: dict[str, Any]) -> list[dict[str, Any]]:
    # Keep numbering stable if a line was added or removed after the claim.
    by_id = {str(row["id"]): row for row in list_open_bullets(job["week"])}
    return [by_id.get(str(line_id), {"id": str(line_id), "section": "technical", "body": ""})
            for line_id in job.get("line_ids") or []]


@patchnotes_router.get("/staff/jobs/{job_id}", dependencies=[Depends(_staff_guard)])
def staff_get_job(job_id: str):
    job_id = _job_id_or_404(job_id)
    try:
        migrate()
        row = get_job(job_id)
        if row is None:
            raise HTTPException(status_code=404, detail="Job not found")
        payload = {"job": _job_payload(row)}
        if row["status"] == "done":
            payload["bullets"] = [_serialize(line, public=False) for line in list_open_bullets(row["week"])]
        return payload
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_get_job failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e


@patchnotes_router.post("/staff/jobs/claim", dependencies=[Depends(_staff_guard)])
def staff_claim_job():
    try:
        migrate()
        job = claim_job()
        if job is None:
            return {"job": None}
        if job["kind"] == "compose":
            prompt, improve, review = _post_prompts(job)
            return {
                "input_digest": hashlib.sha256(prompt.encode()).hexdigest(),
                "job": _job_payload(job), "prompt": prompt, "schema": POST_SCHEMA, "improve": improve,
                "review": review, "requester": job.get("requester"), "may_wait": _retry_at(job) is not None,
            }
        lines = _job_lines(job)
        if job["kind"] == "feedback":
            prompt = feedback_prompt(lines, job.get("feedback") or "")
            schema = FEEDBACK_SCHEMA
        else:
            prompt, schema = sort_prompt(lines), SORT_SCHEMA
        return {
            "job": _job_payload(job), "prompt": prompt, "schema": schema, "requester": job.get("requester"),
        }
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_claim_job failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e


class JobResultBody(BaseModel):
    input_digest: str | None = Field(default=None, max_length=64)
    recovered: bool = False
    output: str | None = None
    error: str | None = None
    # The first writer is out of usage and asks to be tried again later.
    retry: bool = False
    writer: str | None = Field(default=None, max_length=80)
    checks: int = Field(default=0, ge=0, le=10)
    # Post lines with number changes the facts do not show: [line, numbers].
    unconfirmed: list[tuple[str, str]] = Field(default_factory=list, max_length=200)


@patchnotes_router.post("/staff/jobs/{job_id}/result", dependencies=[Depends(_staff_guard)])
def staff_job_result(job_id: str, body: JobResultBody):
    job_id = _job_id_or_404(job_id)
    try:
        migrate()
        job = get_job(job_id)
        if job is None:
            raise HTTPException(status_code=404, detail="Job not found")
        if job["status"] != "running":
            raise JobNotRunning(job_id)
        if job["kind"] == "compose":
            return {"job": _job_payload(_finish_post_job(job, body))}
        try:
            if body.error is not None:
                raise FeedbackError(body.error.strip()[:300] or "The rewrite agent failed.")
            payload = _json_object(body.output or "")
            lines = _job_lines(job)
            if job["kind"] == "feedback":
                feedback = job.get("feedback") or ""
                edits = edits_from_response(lines, feedback, payload)
                result = apply_feedback(job["week"], feedback, edits)
            else:
                edits = sort_edits_from_response(lines, payload)
                result = apply_sort(job["week"], edits)
            row = finish_job(job_id, changed=result["changed"])
        except (FeedbackError, ValueError) as e:
            row = finish_job(job_id, error=str(e)[:300])
        return {"job": _job_payload(row)}
    except JobNotRunning as e:
        raise HTTPException(status_code=409, detail="Job is not running") from e
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_job_result failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e


class PatchBulletBody(BaseModel):
    model_config = ConfigDict(extra="forbid")

    section: SectionName | None = None
    body: str | None = Field(default=None, min_length=1, max_length=1000)
    topic: str | None = None
    highlight: bool | None = Field(default=None, strict=True)

    @field_validator("topic")
    @classmethod
    def _check_topic(cls, value: str | None) -> str | None:
        if value is not None and value not in TOPICS:
            raise ValueError("Invalid topic")
        return value


def _change_bullet(bullet_id: str, change, *args):
    bullet_id = _bullet_id_or_404(bullet_id)
    try:
        migrate()
        row = change(bullet_id, *args)
    except BulletNotFound as e:
        raise HTTPException(status_code=404, detail="Bullet not found") from e
    except BulletNotOpen as e:
        raise HTTPException(status_code=409, detail=str(e)) from e
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("change_bullet failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return _serialize(row, public=False)


@patchnotes_router.patch("/staff/bullets/{bullet_id}", dependencies=[Depends(_staff_guard)])
def staff_patch_bullet(bullet_id: str, body: PatchBulletBody):
    fields = body.model_dump(exclude_unset=True)
    if any(value is None for key, value in fields.items() if key != "topic"):
        raise HTTPException(status_code=422, detail="Only topic may be null")
    if "body" in fields:
        fields["body"] = player_text(fields["body"])
        if fields["body"] is None:
            raise HTTPException(status_code=422, detail="That line cannot be published as written.")
    return _change_bullet(bullet_id, update_bullet, fields)


@patchnotes_router.post("/staff/bullets/{bullet_id}/drop", dependencies=[Depends(_staff_guard)])
def staff_drop_bullet(bullet_id: str):
    return _change_bullet(bullet_id, drop_bullet)


@patchnotes_router.post("/staff/bullets/{bullet_id}/restore", dependencies=[Depends(_staff_guard)])
def staff_restore_bullet(bullet_id: str):
    return _change_bullet(bullet_id, restore_bullet)


@patchnotes_router.post("/staff/weeks/{week}/reset", dependencies=[Depends(_staff_guard)])
def staff_reset_week(week: str):
    """Drop deny edits for a week and restore the original notes."""
    week_key = _week_or_400(week)
    try:
        migrate()
        result = reset_week(week_key)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_reset_week failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return result


# The weekly Discord post. The host compares the week's first and last AMP
# backups and sends the facts here; the rewrite agent writes the post from them.

_DEFAULT_PAGE_URL = "https://www.tfminecraft.net/updates"
_MAX_FACTS_BYTES = 2_000_000


def _page_url() -> str:
    return os.environ.get("PATCHNOTES_PAGE_URL", "").strip() or _DEFAULT_PAGE_URL


def _note_lines(week: str) -> list[str]:
    notes = [note["body"] for note in list_player_notes(week) if not names_hidden(note["body"])]
    return list(reversed(dict.fromkeys(reversed(notes))))


def _post_prompts(job: dict[str, Any]) -> tuple[str, str | None, str]:
    """The writing prompt, the one for improving its draft and the one for checking it."""
    week = job["week"]
    stored = get_facts(week)
    feedback = (job.get("feedback") or "").strip() or None
    previous = None
    previous_extras = None
    previous_technical = None
    if feedback:
        post = get_post(week)
        previous = list(post["messages"]) if post else None
        previous_extras = list(post.get("web_extras") or []) if post else None
        previous_technical = list(post.get("under_the_hood") or []) if post else None
    prompt = compose_prompt(
        stored["facts"] if stored else {},
        week=week,
        label=patch_label(week),
        act=get_act(week),
        page_url=_page_url(),
        previous=previous,
        previous_extras=previous_extras,
        previous_technical=previous_technical,
        feedback=feedback,
        examples=recent_posts(week),
        notes=_note_lines(week),
    )
    if previous and feedback:
        return prompt, None, feedback_review_prompt(previous, feedback, previous_extras, previous_technical)
    return prompt, improve_prompt(prompt), review_prompt(prompt)


_RETRY_EVERY = timedelta(hours=1)
# The last try starts early enough for staff to review the post before 18:00.
_LAST_RETRY = (15, 15)
_MAX_UNCONFIRMED = 5


def _retry_at(job: dict[str, Any], now: datetime | None = None) -> datetime | None:
    """When a Friday run whose first writer is out of usage may try again, if there is time."""
    if job.get("requester") != WEEKLY_REQUESTER or job.get("kind") != "compose":
        return None
    moment = (now or datetime.now(timezone.utc)) + _RETRY_EVERY
    return moment if moment <= friday(job["week"], *_LAST_RETRY) else None


def _post_report(body: JobResultBody, messages: list[str], *, truncated: bool = False) -> dict[str, Any] | None:
    """Who wrote the post and which of its lines staff should look at."""
    if not body.writer and not truncated:
        return None
    report: dict[str, Any] = {}
    if body.writer:
        text = "\n".join(messages)
        cleaned = [[clean_message(line), numbers] for line, numbers in body.unconfirmed]
        lines = [item for item in cleaned if item[0] and item[0] in text]
        report.update({"writer": body.writer, "checks": body.checks, "unconfirmed": lines[:_MAX_UNCONFIRMED]})
    if truncated:
        report["truncated"] = True
    return report


def _save_fallback(week: str) -> dict[str, Any] | None:
    stored = get_facts(week)
    if stored is None:
        return None
    messages = fallback_messages(
        stored["facts"], week=week, label=patch_label(week), act=get_act(week), page_url=_page_url(),
        notes=_note_lines(week),
    )
    issues = stored["facts"].get("issues")
    report = {"issues": issues} if issues else None
    return save_post(week, messages, "fallback", web_extras=[], under_the_hood=[], **({"report": report} if report else {}))


def _finish_post_job(job: dict[str, Any], body: JobResultBody) -> dict[str, Any]:
    """Store the writer's post. A failure keeps the last post, or a plain one from the facts."""
    job_id = str(job["id"])
    if body.retry and job.get("requester") == WEEKLY_REQUESTER:
        # Past the last try it is claimed again at once, and then the next writer takes it.
        return requeue_job(job_id, _retry_at(job) or datetime.now(timezone.utc))
    try:
        if body.error is not None or body.retry:
            raise FeedbackError((body.error or "").strip()[:300] or "The rewrite agent failed.")
        payload = _json_object(body.output or "")
        messages = messages_from_response(payload, pack=not job.get("feedback"))
        web_extras = web_extras_from_response(payload) if "web_extras" in payload else None
        technical = web_extras_from_response(payload, "under_the_hood") if "under_the_hood" in payload else None
        stored = get_facts(job["week"])
        truncated = bool(stored and facts_truncated(render_facts(stored["facts"])))
        report = _post_report(body, messages + (web_extras or []) + (technical or []), truncated=truncated)
        if body.input_digest:
            current_prompt, _, _ = _post_prompts(job)
            if hashlib.sha256(current_prompt.encode()).hexdigest() != body.input_digest:
                return finish_job(job_id, error="Inputs changed during writing. Compose again before approving.")
        elif "coverage" in payload:
            return finish_job(job_id, error="Worker could not verify inputs. Update the worker and compose again.")
        if body.recovered:
            report = {**(report or {}), "issues": ["Website additions came after the last check. Review them closely."]}
        if stored and stored["facts"].get("issues"):
            report = {**(report or {}), "issues": (report or {}).get("issues", []) + stored["facts"]["issues"]}
        if stored and "coverage" in payload:
            groups = "\n".join(grouped_inputs(stored["facts"], _note_lines(job["week"])))
            missing = missing_groups(groups, payload)
            issues = list((report or {}).get("issues", []))
            if missing:
                report = {**(report or {}), "missing": [
                    f"{key} {clean_message(text)[:120] or 'Source withheld by safety filter'}" for key, text in missing.items()
                ]}
                issues.append(f"{len(missing)} changes need review below.")
            for key, kept in (("web_extras", web_extras), ("under_the_hood", technical)):
                if len(payload.get(key) or []) > len(kept or []):
                    issues.append(f"{key}: some lines filtered or clipped")
            if issues:
                report = {**(report or {}), "issues": issues}
        save_post(
            job["week"],
            messages,
            "writer",
            report,
            web_extras=web_extras,
            under_the_hood=technical,
        )
        return finish_job(job_id, changed=len(messages))
    except (FeedbackError, ValueError) as e:
        row = finish_job(job_id, error=str(e)[:300])
        if get_post(job["week"]) is None:
            _save_fallback(job["week"])
        return row


def _post_payload(week: str, post: dict[str, Any] | None, job: dict[str, Any] | None) -> dict[str, Any]:
    return {
        "week": week,
        "label": patch_label(week),
        "act": get_act(week),
        "messages": list(post["messages"]) if post else [],
        "under_the_hood": list(post.get("under_the_hood") or []) if post else [],
        "web_extras": list(post["web_extras"]) if post and post.get("web_extras") else [],
        "source": post["source"] if post else None,
        "status": post["status"] if post else "composing",
        "updated_at": _iso(post.get("updated_at")) if post else None,
        "report": post.get("report") if post else None,
        "has_previous": bool(post and post.get("has_previous")),
        "job": _job_payload(job) if job else None,
    }


def _start_post_job(week: str, feedback: str | None, requester: str | None) -> dict[str, Any]:
    try:
        return create_job(week, "compose", feedback, requester=requester)
    except JobActive as e:
        raise HTTPException(status_code=409, detail="The post is already being written.") from e


class FactsBody(BaseModel):
    facts: dict[str, Any]


class ActBody(BaseModel):
    act: str | None = Field(default=None, max_length=60)


@patchnotes_router.post("/staff/weeks/{week}/facts", dependencies=[Depends(_staff_guard)])
def staff_week_facts(week: str, body: FactsBody):
    """Store a closed week's comparison and start writing its post."""
    week_key = _week_or_400(week)
    if hidden_words() is None:
        raise HTTPException(503, "Hidden-word list unavailable")
    if len(json.dumps(body.facts)) > _MAX_FACTS_BYTES:
        raise HTTPException(status_code=413, detail="Facts are too large")
    try:
        migrate()
        save_facts(week_key, body.facts)
        try:
            job = create_job(week_key, "compose", requester=WEEKLY_REQUESTER)
        except JobActive:
            job = None
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_week_facts failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return {"week": week_key, "job": _job_payload(job) if job else None}


@patchnotes_router.get("/staff/weeks/{week}/facts", dependencies=[Depends(_staff_guard)])
def staff_get_week_facts(week: str):
    week_key = _week_or_400(week)
    try:
        migrate()
        stored = get_facts(week_key)
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_get_week_facts failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    if stored is None:
        raise HTTPException(status_code=404, detail="No weekly comparison for this week yet.")
    return {"week": week_key, "created_at": _iso(stored.get("created_at")), "facts": stored["facts"]}


@patchnotes_router.get("/staff/weeks/{week}/post", dependencies=[Depends(_staff_guard)])
def staff_week_post(week: str):
    """The week's Discord post. It is empty while the first version is being written."""
    if hidden_words() is None:
        raise HTTPException(503, "Hidden-word list unavailable")
    week_key = _week_or_400(week)
    try:
        migrate()
        post = get_post(week_key)
        job = latest_job(week_key, POST_JOB_KINDS)
        active = job is not None and job["status"] in {"queued", "running"}
        if post is None and not active:
            post = _save_fallback(week_key)
        if post is None and job is None:
            raise HTTPException(status_code=404, detail="No weekly comparison for this week yet.")
        return _post_payload(week_key, post, job)
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_week_post failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e


@patchnotes_router.post(
    "/staff/weeks/{week}/post/feedback", status_code=202, dependencies=[Depends(_staff_guard)]
)
def staff_week_post_feedback(week: str, body: FeedbackBody):
    """Rewrite the whole post from staff feedback."""
    week_key = _week_or_400(week)
    try:
        migrate()
        if get_post(week_key) is None:
            raise HTTPException(status_code=409, detail="This week has no post to rewrite yet.")
        job = _start_post_job(week_key, body.feedback, body.requester_id)
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_week_post_feedback failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return {"job": _job_payload(job)}


@patchnotes_router.post(
    "/staff/weeks/{week}/post/compose", status_code=202, dependencies=[Depends(_staff_guard)]
)
def staff_week_post_compose(week: str, body: RequesterBody | None = None):
    """Write the post again from the facts, without the earlier feedback."""
    week_key = _week_or_400(week)
    try:
        migrate()
        if get_facts(week_key) is None:
            raise HTTPException(status_code=404, detail="No weekly comparison for this week yet.")
        job = _start_post_job(week_key, None, body.requester_id if body else None)
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_week_post_compose failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    return {"job": _job_payload(job)}


@patchnotes_router.post("/staff/weeks/{week}/post/restore", dependencies=[Depends(_staff_guard)])
def staff_week_post_restore(week: str):
    """Put back the version the last write replaced. Doing it again swaps back."""
    week_key = _week_or_400(week)
    try:
        migrate()
        job = latest_job(week_key, POST_JOB_KINDS)
        if job is not None and job["status"] in {"queued", "running"}:
            raise HTTPException(status_code=409, detail="The post is already being written.")
        post = restore_post(week_key)
        if post is None:
            raise HTTPException(status_code=404, detail="There is no earlier version of this post.")
        return _post_payload(week_key, post, job)
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_week_post_restore failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e


class PlayerNoteBody(BaseModel):
    body: str = Field(..., min_length=1, max_length=600)
    author: str = Field(default="", max_length=60)
    week: str | None = None


def _note_payload(note: dict[str, Any]) -> dict[str, Any]:
    return {**note, "created_at": _iso(note.get("created_at"))}


@patchnotes_router.post("/staff/player-notes", status_code=201, dependencies=[Depends(_staff_guard)])
def staff_add_player_note(body: PlayerNoteBody):
    """Keep a line for the week's post. Without a week it goes to the one still open."""
    week_key = _week_or_400(body.week) if body.week else None
    try:
        migrate()
        return {"note": _note_payload(add_player_note(body.body, author=body.author, week=week_key))}
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_add_player_note failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e


@patchnotes_router.get("/staff/player-notes", dependencies=[Depends(_staff_guard)])
def staff_player_notes(week: str | None = None):
    week_key = _week_or_400(week) if week else None
    try:
        migrate()
        week_key = week_key or current_week()
        return {"week": week_key, "notes": [_note_payload(note) for note in list_player_notes(week_key)]}
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_player_notes failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e


@patchnotes_router.delete("/staff/player-notes/{note_id}", dependencies=[Depends(_staff_guard)])
def staff_remove_player_note(note_id: int):
    try:
        migrate()
        removed = remove_player_note(note_id)
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_remove_player_note failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    if not removed:
        raise HTTPException(status_code=404, detail="Note not found")
    return {"removed": note_id}


class ApprovePostBody(BaseModel):
    expected_updated_at: str | None = Field(default=None, max_length=64)

    @field_validator("expected_updated_at")
    @classmethod
    def _expected_timestamp(cls, value: str | None) -> str | None:
        if value is None:
            return None
        text = value.strip()
        if not text:
            raise ValueError("expected_updated_at must be an ISO-8601 timestamp")
        try:
            datetime.fromisoformat(text)
        except ValueError as e:
            raise ValueError("expected_updated_at must be an ISO-8601 timestamp") from e
        return text


@patchnotes_router.post("/staff/weeks/{week}/post/approve", dependencies=[Depends(_staff_guard)])
def staff_week_post_approve(week: str, body: ApprovePostBody | None = None):
    week_key = _week_or_400(week)
    expected = body.expected_updated_at.strip() if body and body.expected_updated_at else None
    try:
        migrate()
        if hidden_words() is None:
            raise HTTPException(503, "Hidden-word list unavailable")
        approved = approve_post(week_key, expected_updated_at=expected) if expected else approve_post(week_key)
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_week_post_approve failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
    if expected and not approved:
        raise HTTPException(status_code=409, detail="The post changed while approving; retry.")
    return {"week": week_key, "approved": approved}


@patchnotes_router.put("/staff/weeks/{week}/meta", dependencies=[Depends(_staff_guard)])
def staff_week_meta(week: str, body: ActBody):
    """Mark an act change week, or clear it with a null act."""
    week_key = _week_or_400(week)
    try:
        migrate()
        set_act(week_key, body.act)
        return {"week": week_key, "act": get_act(week_key), "label": patch_label(week_key)}
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    except (PatchnotesDBError, PatchnotesConfigError, database.Error) as e:
        logger.exception("staff_week_meta failed")
        raise HTTPException(status_code=502, detail=_client_detail(e)) from e
