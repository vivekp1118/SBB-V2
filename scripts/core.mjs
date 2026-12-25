#!/usr/bin/env node
// core: shared library for the second-brain scripts (config, day boundary, git, sync, index).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const cfgPath = path.join(os.homedir(), '.sbb', 'config.json');
let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')); } catch { /* bootstrap not run yet */ }

export const vault = process.env.SBB_VAULT || cfg.vault || path.resolve(here, '..');
export const machine = process.env.SBB_MACHINE || cfg.machine || os.hostname().toLowerCase().replace(/[^a-z0-9-]/g, '-');

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// The day rolls over at 04:00, not midnight.
export function dayInfo(now = new Date()) {
  const d = new Date(now.getTime() - 4 * 3600 * 1000);
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const wd = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - wd);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const wk = Math.ceil(((t - y0) / 86400000 + 1) / 7);
  return { day: ymd(d), week: `${t.getUTCFullYear()}-W${pad(wk)}`, now: `${ymd(now)} ${pad(now.getHours())}:${pad(now.getMinutes())}` };
}

export function git(args, opts = {}) {
  const r = spawnSync('git', ['-C', vault, ...args], {
    encoding: 'utf8',
    env: { ...process.env, GIT_SSH_COMMAND: process.env.GIT_SSH_COMMAND || 'ssh -o BatchMode=yes -o ConnectTimeout=10' },
    ...opts,
  });
  return { ok: r.status === 0, out: `${r.stdout || ''}${r.stderr || ''}`.trim() };
}

const counts = () => git(['rev-list', '--left-right', '--count', 'HEAD...origin/main']).out.split(/\s+/).map(Number);

// Sync with origin/main (the source of truth). Pulls with rebase so machines that touched different
// files never diverge; pushes local commits. A true conflict is aborted and reported, never forced.
export function sync() {
  if (!fs.existsSync(path.join(vault, '.git'))) return 'vault-sync: vault is not a git repo, skipped';
  if (!git(['fetch', 'origin', 'main']).ok) return 'vault-sync: remote unreachable (offline?), using local copy';
  if (!git(['rev-parse', '--verify', '-q', 'origin/main']).ok) return 'vault-sync: remote has no main yet';
  let [ahead, behind] = counts();
  if (!ahead && !behind) return 'vault-sync: in sync with origin/main';
  const notes = [];
  if (behind) {
    const r = git(['pull', '--rebase', '--autostash', 'origin', 'main']);
    if (!r.ok) {
      const conflicted = git(['diff', '--name-only', '--diff-filter=U']).out.split('\n').filter(Boolean);
      git(['rebase', '--abort']);
      return `vault-sync: CONFLICT while rebasing onto origin/main (${conflicted.join(', ') || r.out.split('\n')[0]}). Rebase aborted, nothing lost; resolve before working.`;
    }
    const unmerged = git(['diff', '--name-only', '--diff-filter=U']).out.split('\n').filter(Boolean);
    if (unmerged.length) return `vault-sync: pulled, but your uncommitted changes conflict in ${unmerged.join(', ')}. Resolve (git stash list has your changes) before working.`;
    notes.push(`pulled ${behind} commit(s)${ahead ? ` and rebased ${ahead} local` : ''}`);
    [ahead] = counts();
  }
  if (ahead) {
    let p = git(['push', 'origin', 'main']);
    if (!p.ok && git(['fetch', 'origin', 'main']).ok && git(['pull', '--rebase', '--autostash', 'origin', 'main']).ok) p = git(['push', 'origin', 'main']); // lost a race
    notes.push(p.ok ? `pushed ${ahead} commit(s)` : `push failed: ${p.out.split('\n')[0]}`);
  }
  return `vault-sync: ${notes.join(', ')}`;
}

// frontmatter + directory listing helpers
export const fm = (text) => Object.fromEntries([...(/^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '').matchAll(/^(\w+):[ \t]*(.*)$/gm)].map((m) => [m[1], m[2].trim()]));
export const ls = (dir) => { try { return fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; } };
