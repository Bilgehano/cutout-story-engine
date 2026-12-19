# Cutout Story Engine

[![test](https://github.com/Bilgehano/cutout-story-engine/actions/workflows/test.yml/badge.svg)](https://github.com/Bilgehano/cutout-story-engine/actions/workflows/test.yml)
![version](https://img.shields.io/badge/version-1.6.2-blue)
![license](https://img.shields.io/badge/license-MIT-green)
![Remotion](https://img.shields.io/badge/Remotion-4-0B84F3)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6)

**An AI agent skill that turns a one-line premise into a finished, vertical (9:16) animated episode** for TikTok, Reels and Shorts.

Every character and set is drawn in code as a 2D SVG cut-out puppet, rendered with [Remotion](https://www.remotion.dev), voiced with [ElevenLabs](https://elevenlabs.io) and lip-synced with [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync). The agent plans the episode second by second, builds the cast, records the voices and renders a 1080×1920 MP4.

It installs into your AI agent (Claude Code, GitHub Copilot, Codex, Gemini CLI, Cursor and others) instead of being cloned as a project. Your series lives in your own folder and never touches this repository.

## Highlights

- **Agentic workflow in four steps**: `setup` → `create` → `video` → `review`, each a self-contained workflow the agent follows.
- **Schema-validated plans**: every episode is a locked JSON plan, checked against a JSON Schema (Ajv) and a linter for pacing (words per second, speech coverage, silent shots, missing music) before any credits are spent.
- **Automatic direction**: transitions, camera moves, cut sounds and text-pop sounds are added to every plan, so a watchable episode never depends on the planner remembering the basics.
- **Deterministic, cached media pipeline**: speech, sound effects, ambience and music are cached by SHA-256, so re-renders and tempo changes cost no credits.
- **Broadcast-style audio**: every clip is levelled to a target loudness (LUFS), music is ducked under speech, and the episode is normalised to −14 LUFS.
- **Speech-fitted timing**: scene timing follows the recorded voice lines; lip sync runs only on dialogue, never on narration or thoughts.
- **Any language**: spoken lines follow the episode language; non-English episodes use Rhubarb's phonetic recognizer.
- **Cross-platform CI**: every push installs the engine into a fresh project and runs typecheck, tests and a Remotion composition check on Linux, Windows and macOS.

## How it works

```mermaid
flowchart LR
    A[Premise] --> B[create<br/>scene-by-scene plan]
    B --> C{Schema check<br/>+ pacing lint}
    C -->|locked| D[direct<br/>transitions, camera, SFX]
    D --> E[ElevenLabs<br/>voices, SFX, music<br/>cached by SHA-256]
    E --> F[ffmpeg + Rhubarb<br/>loudness, lip sync]
    F --> G[Remotion render<br/>1080x1920 MP4]
    G --> H[review<br/>QA + story bible]
    H -->|continuity| B
```

## Tech stack

| Area | Tools |
| --- | --- |
| Rendering | Remotion 4, React 19, SVG |
| Language | TypeScript, Node.js (ES modules) |
| Audio | ElevenLabs (TTS, SFX, music) via MCP, ffmpeg, Rhubarb Lip Sync |
| Validation | JSON Schema (Ajv), custom pacing linter |
| Testing / CI | `node --test`, `tsc --noEmit`, GitHub Actions matrix (Linux, Windows, macOS) |
| Distribution | Claude Code plugin marketplace, standard `SKILL.md` Agent Skill |

## Install

### Claude Code (plugin)

```
/plugin marketplace add Bilgehano/cutout-story-engine
/plugin install cutout-story-engine@cutout-story-engine
```

This adds the skill and six commands: `/cutout-story-engine:setup`, `:research`, `:create`, `:video`, `:review`, `:results`.

### Any agent that supports Agent Skills

The skill is the folder [`skills/cutout-story-engine`](skills/cutout-story-engine), a standard `SKILL.md` skill with its scripts and engine files inside. Copy it into your agent's skills folder:

```
git clone --depth 1 https://github.com/Bilgehano/cutout-story-engine.git
cp -r cutout-story-engine/skills/cutout-story-engine <skills folder>/
```

For example `~/.claude/skills/` (Claude Code without the plugin), or `.github/skills/` inside a project for GitHub Copilot. Other agents (OpenAI Codex, Gemini CLI, Google Antigravity, Cursor and others) each document their own skills folder. Then ask the agent to "run the cutout-story-engine setup".

To update with `git pull` instead of copying again, keep the clone and link the skill folder to it:

```
# macOS / Linux
ln -s "$PWD/cutout-story-engine/skills/cutout-story-engine" ~/.claude/skills/cutout-story-engine
```
```powershell
# Windows (a junction needs no admin rights)
New-Item -ItemType Junction -Path "$HOME\.claude\skills\cutout-story-engine" -Target "$PWD\cutout-story-engine\skills\cutout-story-engine"
```

From then on `git pull` in the clone updates the skill, and the engine in each series folder follows on its next workflow.

## Requirements

- Node.js 18+, plus `ffmpeg` and `ffprobe` on your `PATH`
- An ElevenLabs account and API key with a tag-capable speech model (Eleven v4 or v3), and the [ElevenLabs MCP server](https://elevenlabs.io/docs/eleven-api/resources/mcp-server) connected in your agent (setup walks you through it)
- Rhubarb Lip Sync is downloaded automatically during setup

## Usage

Open your agent in an **empty folder** for your account format or series, then:

1. **setup**: installs the engine into the folder, downloads Rhubarb, checks your ElevenLabs key and MCP connection, detects your plan, picks a storyteller voice and creates `story-bible.json`. Run it again any time to upgrade the engine.
2. **research** (optional, needs the vidIQ connector): finds the videos breaking out in your niche on TikTok and Instagram right now, has the five closest broken down second by second, and updates the format library (hook families, escalation engines, endings, milestones, topics) that **create** builds on. Run it before a new format or about once a month; the free vidIQ plan covers about two runs.
3. **create**: give it a premise ("a bullied student wakes up one year in the past"), say "continue after episode 1" or ask "how should the next episode go?". A writer's room pass settles the story first (genre beats, suspense, subtext, twist protection, setups and payoffs), then it writes one scene-by-scene proposal with hooks, cast, dialogue, voice direction and effects. Accept it or ask for changes. No media is generated yet.
4. **video**: draws and visually checks any new puppets and sets, records the voices and renders the locked script to `out/episode_<n>.mp4`.
5. **review**: audits the render (format, lip sync, captions, safe zones; with an optional `GEMINI_API_KEY`, Gemini also watches and listens to it) records the episode in the story bible so the next one keeps continuity, and writes a share kit (TikTok and Instagram captions, hashtags, pinned A/B question, cover).
6. **results**: after posting, send the TikTok Studio and Instagram insights (screenshots are fine). It compares episodes per platform against your own median and comparable genre videos you pick, reads the retention curve, and writes up to three fixes that the next **create** applies automatically.

## Updating

Update the skill the way you installed it: `/plugin marketplace update cutout-story-engine` for the plugin, or `git pull` in your clone if you linked the skill folder to one. Before every workflow the skill checks the engine in your series folder and, if this version's engine differs, refreshes the engine files (backing up anything it replaces to `.engine-backup/`). It never touches `story-bible.json`, `sessions/`, `.env`, your characters and sets, audio caches or renders.

Coming from the old template repository (pipeline under `.github/skills/cutout-animator/`)? Install the skill and run setup in that folder; it upgrades in place.

## Project structure

```
.claude-plugin/              Plugin and marketplace manifests
commands/                    Slash commands: setup, create, video, review
skills/cutout-story-engine/
├── SKILL.md                 Entry point the agent reads
├── workflows/               The four step-by-step workflows
├── references/              Storytelling, characters, environments, animation, sound
├── scripts/init.mjs         Installs or upgrades the engine in a series folder
└── assets/
    ├── engine/              Remotion project: components, plan schema, pipeline scripts, tests
    └── mcp/                 MCP configs for Claude Code, VS Code and Antigravity
```

| In this repository (the skill) | In your series folder |
| --- | --- |
| `SKILL.md`, the four workflows, art/sound/animation references | `story-bible.json`, `sessions/episode-N/` (briefs, scripts) |
| The installer and the Remotion engine (`assets/engine/`) | Your characters and sets (`src/components/...`) |
| | Audio caches, `out/` renders, `.env`, `bin/rhubarb` |

Back up your series folder yourself. Its `.gitignore` keeps your story, characters and sets, secrets, caches and renders out of Git, so nothing of your series ends up in a repository by accident.

## Rules at a glance

No external image or video generators: every character and set is React + SVG. `refs/` images are style references only. Nobody narrates physical actions; sound effects, ambience and animation show them. Only `dialogue` moves mouths; thoughts and narration keep them closed. The full rules are in the engine's `AGENTS.md` and the skill's [`SKILL.md`](skills/cutout-story-engine/SKILL.md).

## Development

```
node skills/cutout-story-engine/scripts/init.mjs --target /tmp/project
cd /tmp/project && npm install && npm run typecheck && npm test
```

The same check runs on every push for Linux, Windows and macOS. See [CHANGELOG.md](CHANGELOG.md) for release notes.

## License

[MIT](LICENSE) © Bilgehan Özenver
