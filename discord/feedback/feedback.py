"""Feedback box notices and the message that links to the form.

The bot only ever gets counts from the API: never a message's text, sender or type. Players
open the form through a link button, which tells the bot nothing about who pressed it.
"""
from __future__ import annotations

import asyncio
import logging
from pathlib import Path
from typing import Any, Optional

import aiohttp
import discord
import yaml
from redbot.core import app_commands, commands

logger = logging.getLogger("red.feedback")

CONFIG_PATH = Path(__file__).resolve().parent / "config.yml"
POLL_SECONDS = 15 * 60
TIMEOUT = aiohttp.ClientTimeout(total=15)
FORM_URL = "https://tfminecraft.net/#feedback"
INBOX_URL = "https://tfminecraft.net/admin/feedback"
BUTTON = "Send It Anonymously"
POST = (
    "**Not comfortable opening a ticket?**\n"
    "Send us a message without saying who you are. You can report a bug, share an idea, ask a question "
    "or make a complaint, and choose which staff get it.\n\n"
    "Lost items, appeals and urgent problems still need a ticket, because we have to know who you are."
)


def _load() -> dict[str, Any]:
    try:
        data = yaml.safe_load(CONFIG_PATH.read_text(encoding="utf-8"))
    except FileNotFoundError:
        logger.warning("Feedback config.yml not found; notices are off")
        return {}
    except Exception as exc:
        # The type only: a YAML error quotes the line it stopped at, which can be the key.
        logger.error("Failed to read feedback config.yml (%s)", type(exc).__name__)
        return {}
    return data if isinstance(data, dict) else {}


def _count(count: int) -> str:
    return "1 message" if count == 1 else f"{count} messages"


def form_view() -> discord.ui.View:
    view = discord.ui.View(timeout=None)
    view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, label=BUTTON, url=FORM_URL))
    return view


class Feedback(commands.Cog):
    """Daily counts for staff, and /feedback-post."""

    def __init__(self, bot):
        self.bot = bot
        self._task: Optional[asyncio.Task] = None
        self._apply({})

    def _apply(self, raw: dict[str, Any]) -> None:
        self.api_base_url = str(raw.get("api_base_url") or "").rstrip("/")
        self.staff_key = str(raw.get("staff_key") or "")
        self.staff_channel_id = int(raw.get("staff_channel_id") or 0)
        self.staff_role_id = int(raw.get("staff_role_id") or 0)

    async def cog_load(self):
        self._apply(_load())
        if self.api_base_url and self.staff_key:
            self._task = asyncio.create_task(self._loop())

    async def cog_unload(self):
        if self._task is not None:
            self._task.cancel()

    async def _loop(self) -> None:
        await self.bot.wait_until_ready()
        while True:
            try:
                await self.send_notices()
            except Exception as exc:
                # The type only: nothing about who was due a notice belongs in the bot's log.
                logger.warning("Feedback notices failed (%s); trying again later", type(exc).__name__)
            await asyncio.sleep(POLL_SECONDS)

    async def _api(self, path: str, body: Optional[dict] = None) -> dict:
        async with aiohttp.ClientSession(timeout=TIMEOUT) as session:
            async with session.post(f"{self.api_base_url}/feedback/notices{path}", json=body or {},
                                    headers={"X-Staff-Key": self.staff_key}) as res:
                res.raise_for_status()
                return await res.json()

    async def send_notices(self) -> None:
        """Tell each target once. The API offers nobody before 09:00 UTC and nobody twice a day."""
        for target in (await self._api(""))["targets"]:
            try:
                await self._notify(target)
            except (discord.HTTPException, aiohttp.ClientError, asyncio.TimeoutError) as exc:
                logger.warning("A feedback notice failed (%s); trying again later", type(exc).__name__)

    async def _notify(self, target: str) -> None:
        if target == "channel":
            place = self.bot.get_channel(self.staff_channel_id) if self.staff_channel_id else None
        else:
            place = self.bot.get_user(int(target)) or await self.bot.fetch_user(int(target))
        if place is None:
            return
        # Asked again right before sending: they may have lost their role, or someone replied meanwhile.
        checked = await self._api("/check", {"target": target})
        count = checked["count"]
        if count < 1:
            return
        words = (f"{_count(count)} for all staff in the feedback box." if target == "channel"
                 else f"{_count(count)} for you in the feedback box.")
        try:
            await place.send(f"{words} {INBOX_URL}", allowed_mentions=discord.AllowedMentions.none())
        except discord.Forbidden:
            if target == "channel":
                raise
            # Their DMs are closed, and trying all day won't open them; the inbox still shows it.
        await self._api("/sent", {"target": target, "until": checked["until"]})

    def _is_staff(self, interaction: discord.Interaction) -> bool:
        return bool(self.staff_role_id) and any(
            role.id == self.staff_role_id for role in getattr(interaction.user, "roles", []))

    @app_commands.command(name="feedback-post", description="Post the link to the feedback form in this channel (staff)")
    @app_commands.guild_only()
    @app_commands.default_permissions(manage_messages=True)
    async def feedback_post(self, interaction: discord.Interaction):
        if not self._is_staff(interaction):
            await interaction.response.send_message("Only staff can use this.", ephemeral=True)
            return
        await interaction.response.defer(ephemeral=True)
        try:
            is_open = (await self._api(""))["open"]
        except (aiohttp.ClientError, asyncio.TimeoutError):
            await interaction.followup.send("The website didn't answer, so nothing was posted.", ephemeral=True)
            return
        if not is_open:
            await interaction.followup.send("The form isn't open yet, so nothing was posted.", ephemeral=True)
            return
        try:
            await interaction.channel.send(POST, view=form_view(), allowed_mentions=discord.AllowedMentions.none())
        except discord.HTTPException:
            await interaction.followup.send("I can't post in this channel.", ephemeral=True)
            return
        await interaction.followup.send("Posted.", ephemeral=True)
