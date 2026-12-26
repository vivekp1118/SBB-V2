#!/usr/bin/env node
// Set up this machine for the second brain. Idempotent. Usage: node scripts/bootstrap.mjs [--dry] [--machine NAME]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const dry = process.argv.includes('--dry');
const mi = process.argv.indexOf('--machine');
const vault = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const home = os.homedir();
// keep the name from an earlier run: macOS hostnames change with the network
const saved = (() => { try { return JSON.parse(fs.readFileSync(path.join(home, '.sbb', 'config.json'), 'utf8')).machine; } catch { return null; } })();
const machine = mi > 0 ? process.argv[mi + 1] : saved || os.hostname().split('.')[0].toLowerCase().replace(/[^a-z0-9-]/g, '-');
const sbbDir = path.join(home, '.sbb');
const claudeDir = path.join(home, '.claude');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const log = (m) => console.log(`${dry ? '[dry] ' : ''}${m}`);
const act = (fn) => { if (!dry) fn(); };

// 1. machine-local config (never committed: lives in the home directory)
log(`config: vault=${vault} machine=${machine} -> ${path.join(sbbDir, 'config.json')}`);
act(() => { fs.mkdirSync(sbbDir, { recursive: true }); fs.writeFileSync(path.join(sbbDir, 'config.json'), JSON.stringify({ vault, machine }, null, 2) + '\n'); });

// 2. link skills from the vault into ~/.claude/skills (junction on Windows: no admin needed)
const skillsSrc = path.join(vault, 'system', 'skills');
const skillsDst = path.join(claudeDir, 'skills');
act(() => fs.mkdirSync(skillsDst, { recursive: true }));
for (const name of fs.readdirSync(skillsSrc)) {
  const target = path.join(skillsSrc, name);
  const link = path.join(skillsDst, name);
  let st = null;
  try { st = fs.lstatSync(link); } catch { /* absent */ }
  if (st?.isSymbolicLink()) {
    if (path.resolve(path.dirname(link), fs.readlinkSync(link)) === target) { log(`skill ${name}: already linked`); continue; }
    act(() => fs.unlinkSync(link));
  } else if (st) {
    const bak = path.join(sbbDir, 'backup', `${name}-${stamp}`);
    log(`skill ${name}: existing copy backed up to ${bak}`);
    act(() => { fs.mkdirSync(path.dirname(bak), { recursive: true }); fs.renameSync(link, bak); });
  }
  log(`skill ${name}: linking -> ${target}`);
  act(() => fs.symlinkSync(target, link, process.platform === 'win32' ? 'junction' : 'dir'));
}

// 2b. remove stale links (skills renamed or deleted in the vault)
for (const e of fs.readdirSync(skillsDst, { withFileTypes: true })) {
  const link = path.join(skillsDst, e.name);
  try {
    if (!fs.lstatSync(link).isSymbolicLink()) continue;
    const tgt = path.resolve(path.dirname(link), fs.readlinkSync(link));
    if (tgt.startsWith(skillsSrc) && !fs.existsSync(tgt)) { log(`skill ${e.name}: stale link removed`); act(() => fs.unlinkSync(link)); }
  } catch { /* ignore */ }
}

// 3. SessionStart hook in ~/.claude/settings.json (replaces any older vault-sync hook)
const settingsPath = path.join(claudeDir, 'settings.json');
let settings = {};
try { settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8')); } catch { /* none yet */ }
const cmd = `node "${path.join(vault, 'scripts', 'sbb.mjs')}" start`;
const isOurs = (h) => /sbb\.mjs|sync\.ps1/.test(h.command || '');
const ss = (settings.hooks ??= {}).SessionStart ??= [];
const already = ss.some((e) => e.hooks?.some((h) => h.command === cmd));
if (already) log('hook: SessionStart start already installed');
else {
  log(`hook: installing SessionStart start (sync + project briefing) -> ${cmd}`);
  act(() => {
    if (fs.existsSync(settingsPath)) { fs.mkdirSync(path.join(sbbDir, 'backup'), { recursive: true }); fs.copyFileSync(settingsPath, path.join(sbbDir, 'backup', `settings-${stamp}.json`)); }
    settings.hooks.SessionStart = ss.map((e) => ({ ...e, hooks: (e.hooks || []).filter((h) => !isOurs(h)) })).filter((e) => e.hooks.length);
    settings.hooks.SessionStart.push({ matcher: 'startup', hooks: [{ type: 'command', command: cmd, timeout: 30 }] });
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + '\n');
  });
}

// 4. git remote + ssh check (GitHub over SSH; falls back to port 443 when port 22 is blocked)
const sh = (c, a) => spawnSync(c, a, { encoding: 'utf8' });
const hasKey = ['id_ed25519', 'id_rsa', 'id_ecdsa'].some((k) => fs.existsSync(path.join(home, '.ssh', k)));
if (!hasKey) log(`ssh: NO KEY in ${path.join(home, '.ssh')}. Run: ssh-keygen -t ed25519 -C "${machine}"  then add the .pub to GitHub > Settings > SSH keys.`);
const remote = sh('git', ['-C', vault, 'remote', 'get-url', 'origin']);
if (remote.status === 0) log(`git: origin = ${remote.stdout.trim()}`);
else {
  const p22 = sh('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', '-T', 'git@github.com']);
  const ok22 = /successfully authenticated/.test(`${p22.stdout}${p22.stderr}`);
  const url = ok22 ? 'git@github.com:vivekp1118/SBB-V2.git' : 'ssh://git@ssh.github.com:443/vivekp1118/SBB-V2.git';
  log(`git: no origin; adding ${url}`);
  act(() => sh('git', ['-C', vault, 'remote', 'add', 'origin', url]));
}
for (const k of ['user.name', 'user.email']) {
  if (!sh('git', ['-C', vault, 'config', k]).stdout.trim()) log(`git: ${k} is not set, commits will fail. Run: git config --global ${k} "..."`);
}
// 5. git hooks (commit-message format, secret scan) are committed in .githooks
log('git hooks: core.hooksPath=.githooks');
act(() => sh('git', ['-C', vault, 'config', 'core.hooksPath', '.githooks']));
if (sh('node', ['-v']).status !== 0) log('WARNING: node not on PATH; hooks and scripts need it.');
log('done. Open a NEW Claude Code session so skills and the hook load.');