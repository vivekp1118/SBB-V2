#!/usr/bin/env node
// sbb: portable helper for the second-brain vault. Commands: info | sync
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

// Fast-forward-only sync; remote (origin/main) is the source of truth. Never merges, discards or force-pushes.
function sync() {
  if (!fs.existsSync(path.join(vault, '.git'))) return 'vault-sync: vault is not a git repo, skipped';
  if (!git(['fetch', 'origin', 'main']).ok) return 'vault-sync: remote unreachable (offline?), using local copy';
  if (!git(['rev-parse', '--verify', '-q', 'origin/main']).ok) return 'vault-sync: remote has no main yet';
  const [ahead, behind] = git(['rev-list', '--left-right', '--count', 'HEAD...origin/main']).out.split(/\s+/).map(Number);
  const dirty = git(['status', '--porcelain']).out.length > 0;
  if (!ahead && !behind) return 'vault-sync: in sync with origin/main';
  if (ahead && behind) return `vault-sync: DIVERGED (${ahead} local, ${behind} remote). Nothing changed; reconcile before working.`;
  if (behind) {
    if (dirty) return `vault-sync: remote has ${behind} new commit(s) but local changes are uncommitted; not pulled.`;
    const r = git(['pull', '--ff-only', 'origin', 'main']);
    return r.ok ? `vault-sync: pulled ${behind} commit(s) from origin/main` : `vault-sync: pull failed: ${r.out}`;
  }
  const r = git(['push', 'origin', 'main']);
  return r.ok ? `vault-sync: pushed ${ahead} local commit(s) to origin/main` : `vault-sync: push failed: ${r.out}`;
}

const cmd = process.argv[2];
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (cmd === 'info') console.log(JSON.stringify({ vault, machine, ...dayInfo() }, null, 2));
  else if (cmd === 'sync') console.log(sync());
  else { console.error('usage: sbb.mjs info | sync'); process.exit(2); }
}