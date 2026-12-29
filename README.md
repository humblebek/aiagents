# Xona

![Agents at their desks in a five-storey building](docs/building.jpg)

A live 3D building for your AI agents. Every project is a floor, every agent has a desk.
The lights are on where work is happening. Click an agent to see its badge, its history and its schedule.

## Install

You need Node.js 20.6+ and Claude Code. Run one command:

```
npx github:humblebek/aiagents
```

The first time it shows the projects you have used with Claude Code, asks which ones get a floor, connects
Claude Code and opens the browser. After that the same command just opens the building.
For a short `xona` command, install it once: `npm install -g github:humblebek/aiagents`.
Look around first: [xona.digisolve.uz](https://xona.digisolve.uz) runs the demo in your browser.

```
xona            open the building
xona setup      choose projects and connect Claude Code again
xona demo       look around with fictional agents
xona remove     disconnect Claude Code
```

Without installing, put the same words after the npx command: `npx github:humblebek/aiagents remove`.

Keep the terminal window open while you use it. `xona setup` and `xona remove` change one thing in Claude
Code: the plugin `xona@xona`, installed from `~/.xona/plugin`. If port 4777 is taken, Xona uses the next
free one and the plugin follows. The tests run on macOS, Windows and Linux;
connecting to Claude Code itself has only been tried on macOS so far.

## How it works

    Claude Code hooks -> adapters/claude-code -> POST /v1/events -> server/office.mjs -> SSE -> web/

- **Rooms**: one per git repository. Worktrees share the room of their main repository. A project's
  first session opens its room; `--project` opens it in advance. The list is kept in `~/.xona/rooms.json`.
- **Project agents** come from `<project>/.claude/agents/*.md`.
- **Shared agents** (`~/.claude/agents` and built-in ones) live in the Shared room and walk to a project when called.
- **Lead** is the main session itself, one per open session.
- If an agent is called twice at once, a temporary twin takes a free desk.

## Views

- **Building**: all floors at once, or one floor on its own. Shared agents ride the lift to the project that called them.
- **Agents**: everyone, with search and filters.
- **Schedule**: a week calendar of planned jobs.
- **History**: finished jobs per day, with the files and programs each one touched.

## Schedule

At the planned time Xona starts `claude -p --agent <name>` in the project folder. Good to know:

- It uses your Claude Code login and its limits.
- Your own Claude Code settings decide what it may do. Anything that runs without asking in your sessions
  also runs here, **with nobody watching**: if the Claude Code sandbox is on, that includes shell commands
  that change files in the project. Anything that would ask is refused, so allow what the job needs in the
  project's settings.
- Xona has to be running. Times that pass while it is closed are skipped, not caught up.
- A job is stopped after 45 minutes. The next one waits until the previous run of the same plan is over.
- In the demo nothing is started; the run is only drawn.

## Files

`~/.xona` holds `rooms.json`, `schedules.json` (with the task texts you typed), `runs.jsonl` (history),
`setup.json`, `port` and `plugin/` (the copy Claude Code loads).
The demo writes nothing.

## Privacy

The server listens on 127.0.0.1 only and rejects requests from other sites. Prompts, commands, file
contents, search patterns and error texts never leave the hook process: only the kind of tool plus a
file name, program name or host name. The one exception is the short title Claude Code gives a job when it
calls an agent ("Review the cart"): it is shown and kept as the job's name in the history.

## Adding another agent system

Send this to `POST /v1/events` as JSON; nothing else needs to change.

```json
{
  "v": 1, "source": "my-agents", "type": "tool.start", "ts": 1798500000000, "session": "run-42",
  "room": { "key": "shop", "name": "shop", "root": "/code/shop", "git": true },
  "agent": { "id": "a1", "type": "reviewer" },
  "tool": { "id": "t1", "kind": "read", "label": "Cart.vue" }
}
```

`type`: `session.start|end`, `turn.start|end|fail`, `agent.start|stop`, `tool.start|end|fail`, `needs.input`.
`agent: null` means the lead. `tool.kind`: `read write run search web delegate skill ask tool`.

## Known limits

- After you approve a permission, the agent shows as waiting until that call finishes: there is no hook for the approval itself.
- Claude Code versions without the `Interrupt` hook do not report an interrupted turn; the lead goes to rest after 5 quiet minutes.

## Development

```
npm install
npm test
node scripts/smoke.mjs   # starts the program and sends it one event
npm run demo
npm run site             # landing page and browser demo in dist/, plain files for any web server
```

## License

MIT. Xona is not made by Anthropic; Claude Code is their product.
