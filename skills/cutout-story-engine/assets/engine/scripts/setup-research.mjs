import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { cli, reachHome } from "./research.mjs";

const revision = "af15a76c4a1debb6246e5d99cef1af0535bd56e3";
const source = `https://github.com/Panniantong/Agent-Reach/archive/${revision}.zip`;
const python = path.join(path.dirname(cli), process.platform === "win32" ? "python.exe" : "python");
const options = { windowsHide: true, encoding: "utf8", timeout: 15000 };

function createEnvironment() {
  if (existsSync(reachHome) && !existsSync(path.join(reachHome, "pyvenv.cfg"))) {
    throw new Error(`Not a Python environment: ${reachHome}. Left untouched.`);
  }
  const candidates = process.platform === "win32" ? [["py", "-3"], ["python"]] : [["python3"], ["python"]];
  for (const [command, ...args] of candidates) {
    const check = spawnSync(command, [...args, "-I", "-c", "import sys; sys.exit(sys.version_info < (3, 10))"], options);
    if (check.status !== 0) continue;
    execFileSync(command, [...args, "-I", "-m", "venv", reachHome], { ...options, timeout: 60000 });
    return;
  }
  throw new Error("Python 3.10+ with venv is required for Agent Reach.");
}

try {
  if (!existsSync(python)) createEnvironment();
  const installed = spawnSync(python, ["-I", "-c",
    "from importlib.metadata import distribution; print(distribution('agent-reach').read_text('direct_url.json'))"], options);
  if (!existsSync(cli) || !installed.stdout?.includes(source)) {
    execFileSync(python, ["-I", "-m", "pip", "install", "--disable-pip-version-check", "--no-input",
      "--retries", "1", "--timeout", "25", source], { ...options, timeout: 120000, stdio: "inherit" });
  }
  execFileSync(python, ["-I", "-m", "pip", "check"], options);
  const { ok, channels } = JSON.parse(execFileSync(cli, ["channels", "youtube", "reddit"], options));
  const supports = (name, action) => channels?.find((c) => c.name === name)?.actions.some((a) => a.name === action);
  if (!ok || !supports("youtube", "search") || !supports("youtube", "subtitle") || !supports("reddit", "search")) {
    throw new Error("Required public research commands unavailable.");
  }
  console.log("[research] Agent Reach ready: YouTube search and subtitles, public Reddit search. No accounts connected.");
} catch (error) {
  console.error(`[research] Agent Reach unavailable: ${error.message}`);
  process.exitCode = 1;
}
