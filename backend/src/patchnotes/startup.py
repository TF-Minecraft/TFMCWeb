"""Private startup records. Main's log clock is UTC. Never persist chat or player names.

The game host runs this on Python 3.10.
"""
from __future__ import annotations

import gzip
import hashlib
import json
import os
import re
import tempfile
from dataclasses import asdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .weekly import Snapshot, _key, jar_entry, snapshot_from_dir, tracked_config

_PREFIX = r"^\[(\d\d:\d\d:\d\d)\] \[Server thread/INFO\]: "
_EVENT = re.compile(_PREFIX + r"(?:\[[^\]]+\] )?(Enabling|Disabling) ([\w.-]+) v(\S+)", re.M)
_DONE = re.compile(_PREFIX + r"Done \([\d.]+s\)!", re.M)
_PACK = re.compile(_PREFIX + r"\[TFMCCore\] Sent resource-pack parts to \S+ \(([a-f0-9]{40,64})\)", re.M)
_STAMP = "%Y%m%dT%H%M%SZ"


def _save(path: Path, data: dict) -> None:
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as out:
        temp = Path(out.name)
        try:
            out.write(gzip.compress(json.dumps(data).encode(), compresslevel=5))
            out.flush()
            os.fsync(out.fileno())
        except BaseException:
            out.close()
            temp.unlink(missing_ok=True)
            raise
    temp.chmod(0o640)
    temp.replace(path)


def capture(plugins: Path, log: Path, root: Path, now: datetime | None = None) -> str:
    now = now or datetime.now(timezone.utc)
    root.mkdir(mode=0o750, parents=True, exist_ok=True)
    for path in root.glob("*.json.gz"):
        if re.fullmatch(r"(startup|pack)-\d{8}T\d{6}Z\.json\.gz", path.name) and (
            path.name.split("-")[1][:16] < (now - timedelta(weeks=10)).strftime(_STAMP)
        ):
            path.unlink()
    stat = log.stat()
    text = log.read_text(encoding="utf8", errors="replace")
    # Walk back from the last log entry to handle midnight without dating a stale log today.
    day = datetime.fromtimestamp(stat.st_mtime, timezone.utc).date()
    def instant(clock: str) -> datetime:
        result = datetime.fromisoformat(f"{day}T{clock}+00:00")
        return result - timedelta(days=1) if result.timestamp() > stat.st_mtime + 2 else result

    deliveries = {}
    for hit in _PACK.finditer(text):
        # Multiple sends can share the same log second, even across two scans.
        # The last line wins. Only persist transitions, never player names.
        deliveries[hit[1]] = hit[2]
    last = None
    for clock, digest in deliveries.items():
        path = root / f"pack-{instant(clock):{_STAMP}}.json.gz"
        if path.exists():
            if json.loads(gzip.decompress(path.read_bytes()))["hash"] != digest:
                _save(path, {"hash": digest})
        elif digest != last:
            _save(path, {"hash": digest})
        last = digest
    done = _DONE.search(text)
    if not done:
        return "startup incomplete"
    when = instant(done[1])
    path = root / f"startup-{when:{_STAMP}}.json.gz"
    if path.exists():
        return "already recorded"
    if not timedelta(0) <= now - when <= timedelta(minutes=15):
        return "startup missed"
    snap = snapshot_from_dir(plugins, completed=when.timestamp())
    disk = set(snap.jars)
    snap.jars.clear()
    disabled = set()
    for hit in _EVENT.finditer(text[:done.start()]):
        key = _key(hit[3])
        if hit[2] == "Enabling":
            snap.jars[key] = (hit[3], hit[4])
            disabled.discard(key)
        else:
            snap.jars.pop(key, None)
            disabled.add(key)
    if not snap.jars:
        raise ValueError("No loaded versions in completed startup")
    issues = []
    errors = len(re.findall(r"(?m)^\[.*?\] \[[^\]]+/ERROR\]: .*?(?:Error occurred while enabling|Could not load|Error loading plugin)", text[:done.start()]))
    if errors:
        disabled.update(disk - snap.jars.keys())
    if disabled or errors:
        issues.append(f"{len(disabled)} disabled plugins, {errors} load errors")
    for jar in plugins.glob("*.jar"):
        entry = jar_entry(jar.name)
        if not entry or entry[0] not in snap.jars:
            continue
        key, _, version = entry
        try:
            if jar.is_symlink() or jar.stat().st_mtime > when.timestamp() or (version and version != snap.jars[key][1]):
                issues.append("Staged jar excluded from hash comparison")
                continue
            with jar.open("rb") as stream:
                digest = hashlib.sha256()
                for block in iter(lambda: stream.read(1024 * 1024), b""):
                    digest.update(block)
                snap.hashes[key] = digest.hexdigest()
        except OSError:
            issues.append("Unreadable jar")
    if snap.unreadable:
        issues.append(f"{len(snap.unreadable)} unreadable or staged configs")
    if not os.path.samestat(stat, log.stat()):
        raise RuntimeError("Log rotated during capture")
    _save(path, {"snapshot": asdict(snap), "issues": sorted(set(issues)), "disabled": sorted(disabled)})
    return "recorded"


def boundary(root: Path, cutoff: datetime) -> tuple[datetime, Snapshot, list[str]]:
    candidates = sorted(root.glob("startup-????????T??????Z.json.gz"))
    for path in reversed(candidates):
        when = datetime.strptime(path.name[8:24], _STAMP).replace(tzinfo=timezone.utc)
        if when >= cutoff:
            continue
        if cutoff - when > timedelta(hours=24):
            break
        data = json.loads(gzip.decompress(path.read_bytes()))
        snap = Snapshot(**data["snapshot"])
        # Older captures may hold files that are no longer tracked.
        snap.files = {path: text for path, text in snap.files.items() if tracked_config(path)}
        # A failed enable isn't a removal. Keep its last loaded version until it
        # can be compared with the first successful load after the failure.
        missing = set(data.get("disabled", []))
        for earlier in reversed(candidates):
            if not missing:
                break
            if earlier >= path:
                continue
            prior = json.loads(gzip.decompress(earlier.read_bytes()))
            previous = prior["snapshot"]
            for key in missing.intersection(previous["jars"]):
                snap.jars[key] = previous["jars"][key]
                if key in previous.get("hashes", {}):
                    snap.hashes[key] = previous["hashes"][key]
            missing.intersection_update(prior.get("disabled", []))
        return when, snap, data["issues"]
    raise ValueError(f"No startup record for boundary {cutoff.isoformat()}")


def sources(root: Path, deploy_log: Path, start: datetime, end: datetime, issues: list[str]) -> list[dict]:
    updates = []
    try:
        lines = deploy_log.read_text(encoding="utf8").splitlines()
    except OSError:
        issues.append("Website deployment history unavailable")
        lines = []
    first = last = None
    for line in lines:
        hit = re.match(r"(\S+) www ([a-f0-9]{7,40}) -> ([a-f0-9]{7,40}) deployed\b", line)
        if hit and start <= datetime.fromisoformat(hit[1].replace("Z", "+00:00")) < end:
            if last and last != hit[2]:
                issues.append("Discontinuous website deployment history")
            first, last = first or hit[2], hit[3]
    if first and first != last:
        updates.append(dict(plugin="Website", repo="TFMCWeb", old=first, new=last))
    before = after = None
    for path in sorted(root.glob("pack-????????T??????Z.json.gz")):
        when = datetime.strptime(path.name[5:21], _STAMP).replace(tzinfo=timezone.utc)
        if when >= end:
            break
        after = json.loads(gzip.decompress(path.read_bytes()))["hash"]
        if when < start:
            before = after
    if not before:
        issues.append("No served pack baseline")
    elif before != after:
        updates.append(dict(plugin="Resource pack", repo=None, old="previous", new="changed"))
        issues.append("Served pack changed. Confirm visible changes with player notes.")
    return updates
