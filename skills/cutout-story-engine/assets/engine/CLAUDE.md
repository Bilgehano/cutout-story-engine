@AGENTS.md

## Claude Code notes

- The workflows come from the cutout-story-engine plugin or skill: `/cutout-story-engine:setup`, `:create`, `:video`, `:review`. Plain requests start them too: "how should the next episode go", a story idea or a script change runs `create`; "make the video" or "render it" runs `video`; "check it" runs `review`.
- ElevenLabs MCP: `.mcp.json` is the project config; the user authorizes it with `/mcp` during setup.
- Inspect rendered stills in `out/` with the Read tool.
