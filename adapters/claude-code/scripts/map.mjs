// Turns a Claude Code hook payload into a neutral Xona event.
// Privacy rule: prompts, shell commands, file contents, search patterns and
// error texts never leave this file. Only short, safe labels do. The one line of
// prose that is kept is the short description a lead gives when it hands over work.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';

const KINDS = {
  Read: 'read', NotebookRead: 'read',
  Grep: 'search', Glob: 'search', ToolSearch: 'search', LS: 'search',
  Write: 'write', Edit: 'write', MultiEdit: 'write', NotebookEdit: 'write',
  Bash: 'run', PowerShell: 'run', Monitor: 'run',
  WebFetch: 'web', WebSearch: 'web',
  Agent: 'delegate', Task: 'delegate', SendMessage: 'delegate',
  AskUserQuestion: 'ask', ExitPlanMode: 'ask',
  Skill: 'skill',
};

/** Program name only: `TOKEN=abc /usr/bin/curl -H ...` becomes `curl`. */
export function programName(command) {
  for (const word of String(command ?? '').trim().split(/\s+/)) {
    if (word.includes('=')) continue;
    const name = word.split(/[\\/]/).pop().replace(/\.exe$/i, '');
    return /^[A-Za-z][\w.-]{0,23}$/.test(name) ? name : '';
  }
  return '';
}

function hostName(url) {
  try { return new URL(url).hostname; } catch { return ''; }
}

export function describeTool(name = '', input = {}) {
  const kind = KINDS[name] ?? 'tool';
  let label = '';
  if (kind === 'read' || kind === 'write') label = basename(String(input.file_path ?? input.notebook_path ?? ''));
  else if (kind === 'run') label = programName(input.command);
  else if (name === 'WebFetch') label = hostName(input.url);
  else if (kind === 'delegate') label = String(input.subagent_type ?? '');
  else if (kind === 'skill') label = String(input.skill ?? '');
  else if (kind === 'tool') label = name.startsWith('mcp__') ? name.split('__').pop() : name;
  const title = kind === 'delegate' && input.subagent_type ? String(input.description ?? '').slice(0, 80) : '';
  return { kind, label: label.slice(0, 60), ...(title && { title }) };
}

/** A room is a repository. Linked worktrees belong to the main repository's room. */
export function findRoom(cwd) {
  let dir;
  try { dir = realpathSync(cwd); } catch { dir = resolve(cwd); }
  let root = dir;
  let git = false;
  for (let d = dir; ; d = dirname(d)) {
    const dotGit = join(d, '.git');
    if (existsSync(dotGit)) {
      root = d;
      git = true;
      if (statSync(dotGit).isFile()) {
        const link = readFileSync(dotGit, 'utf8').match(/^gitdir:\s*(.+)$/m)?.[1].trim();
        const full = link && (isAbsolute(link) ? link : resolve(d, link));
        const main = full?.match(/^(.*)[\\/]\.git[\\/]worktrees[\\/]/)?.[1];
        if (main) root = resolve(main); // git writes forward slashes on Windows too
      }
      break;
    }
    if (dirname(d) === d) break;
  }
  return { key: createHash('sha1').update(root).digest('hex').slice(0, 12), name: basename(root) || root, root, git };
}

export function toEvent(p, ts = Date.now(), schedule = undefined) {
  if (!p?.session_id || !p.cwd) return null;
  const tool = p.tool_name
    ? { id: p.tool_use_id, ...describeTool(p.tool_name, p.tool_input ?? {}) }
    : undefined;
  const type = {
    SessionStart: 'session.start',
    SessionEnd: 'session.end',
    UserPromptSubmit: 'turn.start',
    Stop: 'turn.end',
    Interrupt: 'turn.end',
    StopFailure: 'turn.fail',
    SubagentStart: 'agent.start',
    SubagentStop: 'agent.stop',
    PreToolUse: tool?.kind === 'ask' ? 'needs.input' : 'tool.start',
    PostToolUse: 'tool.end',
    PostToolUseFailure: 'tool.fail',
    PermissionDenied: 'tool.fail',
    PermissionRequest: 'needs.input',
    Notification: ['permission_prompt', 'elicitation_dialog'].includes(p.notification_type) ? 'needs.input' : null,
  }[p.hook_event_name];
  if (!type) return null;
  return {
    v: 1, source: 'claude-code', type, ts,
    session: p.session_id,
    room: findRoom(p.cwd),
    // Without agent_id the event belongs to the main session: the room's lead,
    // or a named agent when the session was started with `--agent`.
    agent: p.agent_id ? { id: p.agent_id, type: p.agent_type ?? '' }
      : p.agent_type ? { id: 'main', type: p.agent_type } : null,
    ...(tool && { tool }),
    ...(schedule && { schedule }),
  };
}
