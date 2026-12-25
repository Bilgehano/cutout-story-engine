import { execFile } from "node:child_process";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

export const reachHome = path.join(homedir(), ".cutout-story-engine", "agent-reach");
export const cli = path.join(reachHome, process.platform === "win32" ? "Scripts/agent-reach.exe" : "bin/agent-reach");
const run = promisify(execFile);

async function lookup(channel, action, args, execute) {
  const issue = (reason) => ({ channel, action, issue: reason, items: [] });
  let stdout;
  let failed = false;
  try {
    ({ stdout } = await execute(cli, [channel, action, "--timeout", "12", ...args],
      { timeout: 16000, windowsHide: true, encoding: "utf8" }));
  } catch (error) {
    if (error.code === "ENOENT") return issue("Agent Reach not installed");
    if (error.killed) return issue("Agent Reach timed out");
    // The CLI emits its structured platform errors on stdout even on a non-zero exit.
    if (!error.stdout) return issue(`Agent Reach failed: ${error.code ?? error.message}`);
    failed = true;
    stdout = error.stdout;
  }
  let result;
  try {
    result = JSON.parse(stdout);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return issue("Invalid Agent Reach JSON");
  }
  if (result?.ok === false) return issue(result.error?.code ?? "Agent Reach request failed");
  if (failed || result?.ok !== true || !Array.isArray(result.items)) return issue("Unexpected Agent Reach response");
  const items = [];
  for (const item of result.items) {
    if (typeof item?.url !== "string" || !/^https?:\/\//i.test(item.url)) continue;
    const { title, url, author, published_at } = item;
    const text = typeof item.text === "string" ? item.text.trim() : "";
    if (action === "subtitle" && !text) continue;
    items.push({ title, url, author, published_at, text: text?.slice(0, action === "subtitle" ? 3000 : 450) });
  }
  return items.length ? { channel, action, items } : issue("No usable results");
}

export async function research([action, value, language, ...extra], execute = run) {
  if (action === "search" && value?.trim() && language === undefined) {
    return Promise.all(["youtube", "reddit"].map((channel) => lookup(channel, action,
      ["--backend", channel === "youtube" ? "yt-dlp" : "public-web", "--limit", "5", "--", value], execute)));
  }
  if (action === "subtitle" && /^[\w-]{11}$/.test(value ?? "") &&
      /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(language ?? "") && !extra.length) {
    return [await lookup("youtube", action, ["--backend", "yt-dlp", "--lang", language, "--", value], execute)];
  }
  throw new Error('Usage: node scripts/research.mjs search "public topic" | subtitle <YouTube ID> <language code>');
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  try {
    const results = await research(process.argv.slice(2));
    console.log(JSON.stringify(results));
    if (results.every((source) => source.issue)) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
