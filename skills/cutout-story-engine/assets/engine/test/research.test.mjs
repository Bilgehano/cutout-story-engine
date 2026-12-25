import assert from "node:assert/strict";
import test from "node:test";
import { research } from "../scripts/research.mjs";

test("public discovery keeps YouTube evidence when Reddit is blocked, without retrying or logging in", async () => {
  const calls = [];
  const topic = "--verbose & family stories";
  const sources = await research(["search", topic], async (_, args) => {
    calls.push(args);
    if (args[0] === "reddit") {
      throw Object.assign(new Error("exit 1"), { stdout: JSON.stringify({ ok: false, error: { code: "RATE_LIMITED" } }) });
    }
    const item = { title: "Story", url: "https://youtu.be/jNQXAC9IVRw", raw: { unrelated: true } };
    return { stdout: JSON.stringify({ ok: true, items: [item] }) };
  });
  assert.equal(calls.length, 2);
  for (const args of calls) assert.deepEqual(args.slice(-2), ["--", topic]);
  assert.ok(calls.find(([channel]) => channel === "reddit").includes("public-web"));
  assert.equal(sources[0].items[0].title, "Story");
  assert.ok(!("raw" in sources[0].items[0]));
  assert.equal(sources[1].issue, "RATE_LIMITED");
});

test("missing CLI, malformed output and absent captions are not evidence", async () => {
  const sources = await research(["search", "stories"], async (_, [channel]) => {
    if (channel === "youtube") throw Object.assign(new Error(), { code: "ENOENT" });
    return { stdout: "<html>blocked</html>" };
  });
  assert.match(sources[0].issue, /not installed/);
  assert.match(sources[1].issue, /Invalid/);
  const [captions] = await research(["subtitle", "jNQXAC9IVRw", "tr"], async () => ({
    stdout: JSON.stringify({ ok: true, items: [{ url: "https://youtu.be/jNQXAC9IVRw", text: " " }] }),
  }));
  assert.equal(captions.items.length, 0);
  assert.ok(captions.issue);
});

test("only a video ID and language can be used for a bounded subtitle excerpt", async () => {
  await assert.rejects(research(["subtitle", "https://example.org", "tr"]), /Usage/);
  await assert.rejects(research(["transcribe", "jNQXAC9IVRw"]), /Usage/);
  const [captions] = await research(["subtitle", "jNQXAC9IVRw", "tr"], async (_, args) => {
    assert.deepEqual(args.slice(-4), ["--lang", "tr", "--", "jNQXAC9IVRw"]);
    return { stdout: JSON.stringify({ ok: true, items: [{ url: "https://youtu.be/jNQXAC9IVRw", text: "a".repeat(5000) }] }) };
  });
  assert.equal(captions.items[0].text.length, 3000);
});
