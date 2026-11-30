import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';

// LOCAL TESTING ONLY (set LOCAL_CLI=1). Every model call, fighters and judge alike, is answered by the `claude`
// CLI already signed in on this machine, so a fight runs with no API keys. The fighter's own model is NOT used:
// each one is the CLI model playing that fighter's persona prompt. Never enable this on a deployed server.
// shortcut: only the claude CLI is wired; add an argument map per CLI when codex or gemini are installed.
const TIMEOUT_MS = 60_000;

export const localCli = () => Boolean(process.env.LOCAL_CLI);

export function cliAdapter(systemPrompt, userMessage) {
  const model = process.env.LOCAL_CLI_MODEL || 'haiku';
  const start = Date.now();
  // No tools, no MCP servers, and only project settings from an empty directory: the user's own hooks,
  // instructions and plugins stay out of the fight. The user message goes in on stdin, never through a shell.
  const args = ['-p', '--model', model, '--system-prompt', systemPrompt, '--tools', '', '--strict-mcp-config',
    '--setting-sources', 'project', '--no-session-persistence', '--output-format', 'text'];

  return new Promise((resolve, reject) => {
    const child = spawn('claude', args, { cwd: tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = '';
    const timer = setTimeout(() => { child.kill(); reject(new Error('claude CLI timed out')); }, TIMEOUT_MS);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => { clearTimeout(timer); reject(new Error(`claude CLI not runnable: ${e.message}`)); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`claude CLI exited ${code}: ${err.trim().slice(0, 200)}`));
      resolve({ text: out.trim(), tokensUsed: 0, latencyMs: Date.now() - start, model: `cli:${model}`, finishReason: 'end_turn' });
    });
    child.stdin.end(userMessage);
  });
}
