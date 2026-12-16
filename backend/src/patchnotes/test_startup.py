from dataclasses import asdict
from datetime import datetime, timedelta, timezone
import os

import pytest

from patchnotes import startup, weekly, weekly_run, rewrite_worker
from patchnotes.db import joined_facts

NOW = datetime(2026, 10, 23, 6, 11, tzinfo=timezone.utc)
PREFIX = "[06:10:00] [Server thread/INFO]: "


def test_capture_and_boundary(tmp_path):
    root, plugins, log = tmp_path / "records", tmp_path / "plugins", tmp_path / "latest.log"
    plugins.mkdir()
    folder = plugins / "Example"
    folder.mkdir()
    staged = folder / "config.yml"
    staged.write_text("setting: 5")
    os.utime(staged, (NOW.timestamp(),) * 2)
    jar = plugins / "Example-1.0.jar"
    jar.write_bytes(b"first")
    os.utime(jar, (NOW.timestamp() - 600,) * 2)
    log.write_text(PREFIX + "[Example] Enabling Example v1.0\n")
    assert startup.capture(plugins, log, root, NOW) == "startup incomplete"
    with log.open("a") as out:
        out.write(PREFIX + "[Other] Enabling Other v2.0\n" + PREFIX + "[Other] Disabling Other v2.0\n")
        out.write(PREFIX + "Done (10.2s)!\n")
        out.write(PREFIX + "[TFMCCore] Sent resource-pack parts to Tester (" + "a" * 64 + ")\n")
    os.utime(log, (NOW.timestamp(),) * 2)
    assert startup.capture(plugins, log, root, NOW) == "recorded"
    with log.open("a") as out:
        out.write(PREFIX + "[TFMCCore] Sent resource-pack parts to Tester (" + "b" * 64 + ")\n")
    os.utime(log, (NOW.timestamp(),) * 2)
    jar.write_bytes(b"second")
    assert startup.capture(plugins, log, root, NOW) == "already recorded"
    assert len(list(root.glob("pack-*"))) == 1
    when, snap, issues = startup.boundary(root, NOW)
    assert issues and list(snap.jars) == ["example"]
    assert snap.unreadable == ["Example/config.yml"] and not snap.files
    record = next(root.glob("pack-*"))
    assert startup.json.loads(startup.gzip.decompress(record.read_bytes()))["hash"] == "b" * 64
    assert snap.hashes["example"] == startup.hashlib.sha256(b"first").hexdigest()
    with pytest.raises(ValueError):
        startup.boundary(root, when)
    with pytest.raises(ValueError):
        startup.boundary(root, NOW + timedelta(days=2))


def test_boundary_drops_files_an_older_capture_still_tracked(tmp_path):
    files = {"CompanionPets/config.yml": "a: 1", "CompanionPets/pets.yml": "a: 1"}
    saved = {"snapshot": asdict(weekly.Snapshot(files=files)), "issues": []}
    startup._save(tmp_path / f"startup-{NOW - timedelta(hours=1):{startup._STAMP}}.json.gz", saved)
    _, snap, _ = startup.boundary(tmp_path, NOW)
    assert set(snap.files) == {"CompanionPets/config.yml"}


def test_unreadable_is_not_removed_and_replacement_counts():
    old = weekly.Snapshot({"Example/a.yml": "test: 5"}, {"x": ("X", "1")}, hashes={"x": "1"})
    new = weekly.Snapshot(jars=old.jars, unreadable=list(old.files), hashes={"x": "2"})
    diff = weekly.compare(old, new)
    assert not diff["files"]
    assert diff["plugins"][0]["old"] == diff["plugins"][0]["new"]


def test_only_deployed_www(tmp_path):
    log = tmp_path / "deploy"
    log.write_text("2026-10-23T07:00:00Z dev aaaaaaa -> bbbbbbb deployed\n"
                   "2026-10-23T08:00:00Z www aaaaaaa -> ccccccc failed\n"
                   "2026-10-23T09:00:00Z www aaaaaaa -> ddddddd deployed (backend)\n")
    assert startup.sources(tmp_path, log, NOW, NOW + timedelta(hours=5), []) == [
        dict(plugin="Website", repo="TFMCWeb", old="aaaaaaa", new="ddddddd")]


def test_closed_without_words(monkeypatch):
    monkeypatch.delenv("PATCHNOTES_HIDDEN_WORDS", raising=False)
    monkeypatch.setattr(rewrite_worker, "writers", lambda *_: pytest.fail("started a writer"))
    assert "Hidden-word list" in rewrite_worker.run_job("text", {})["error"]
    with pytest.raises(ValueError):
        weekly_run.enrich({}, "2026-W43", NOW, NOW, False)


def test_carry_once():
    rows = [{"week": w, "facts": {"plugins": [{"plugin": "one"}], "files": [w]}} for w in ("a", "b")]
    result = joined_facts(rows)["facts"]
    assert result["files"] == ["a", "b"] and len(result["plugins"]) == 1
