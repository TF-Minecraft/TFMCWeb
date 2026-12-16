import json
import time

from patchnotes import compose, rewrite_worker


def test_only_final_filtered_lines_count(monkeypatch):
    monkeypatch.setenv("PATCHNOTES_HIDDEN_WORDS", "moonpath")
    notes, facts = compose.grouped_inputs({"plugins": [{"plugin": "Map", "commits": ["Cache tiles"]}]},
                                          ["Notice", "Internal", "Unsafe"])
    ids = list(compose._GROUP.findall(notes + "\n" + facts))
    payload = {
        "messages": ["- Notice"],
        "web_extras": ["moonpath"],
        "under_the_hood": ["Tiles are cached."],
        "coverage": [
            dict(id=ids[0][0], section="messages", line="- Notice"),
            dict(id=ids[1][0], section="omitted", line="staff-only"),
            dict(id=ids[2][0], section="web_extras", line="moonpath"),
            dict(id=ids[3][0], section="under_the_hood", line="- Tiles are cached."),
        ],
    }
    assert compose.missing_groups(notes + "\n" + facts, payload) == {ids[2][0]: "- Unsafe"}
    payload["coverage"][0]["line"] = "- Notice\nmoonpath"
    assert ids[0][0] in compose.missing_groups(notes + "\n" + facts, payload)
    assert "G:1" not in compose.clean_message("A title\nG:1 leaked")


def test_only_missing_groups_are_retried(monkeypatch):
    monkeypatch.setenv("PATCHNOTES_HIDDEN_WORDS", "moonpath")
    calls = []

    def attempt(cli, model, prompt, schema, timeout, cache):
        calls.append(prompt)
        assert "messages" not in schema["required"]
        return json.dumps({"coverage": [dict(id="G:2", section="under_the_hood", line="Tiles are cached.")],
                           "web_extras": [], "under_the_hood": ["Tiles are cached."]})

    monkeypatch.setattr(rewrite_worker, "_attempt", attempt)
    draft = {"messages": ["News"], "coverage": [dict(id="G:1", section="messages", line="News")]}
    prompt = "Earlier posts, already announced\nFacts:\n[G:1] - First source\n[G:2] - Cache tiles"
    result = rewrite_worker._recover("cli", "model", prompt, json.dumps(draft), compose.POST_SCHEMA,
                                     time.monotonic() + 500, 300)
    assert "already announced" in calls[0]
    assert len(calls) == 1 and "First source" not in calls[0] and "Cache tiles" in calls[0]
    assert not compose.missing_groups(prompt, json.loads(result))


def test_new_note_does_not_shift_existing_references():
    facts = {"plugins": [{"plugin": "Map", "commits": ["Cache tiles"]}]}
    old, source = compose.grouped_inputs(facts, ["Old"])
    updated, same = compose.grouped_inputs(facts, ["New", "Old"])
    assert updated.endswith(old) and same == source
    draft = {"messages": ["News"] * 16, "coverage": []}
    assert len(compose.missing_groups(updated + "\n" + same, draft)) == 3
