// Project registry, detection, briefing, registration and dashboards for the second-brain vault.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { vault, machine, dayInfo, fm, ls, sync } from './core.mjs';

const read = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } };
const gitIn = (dir, args) => { const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : ''; };
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const KINDS = { project: 'Projects', library: 'Libraries' };

// Remote URLs differ by protocol and machine; normalise them to host/owner/repo.
export function normRepo(u = '') {
  let s = u.trim().replace(/\.git$/, '').replace(/\/+$/, '').replace(/^[a-z+]+:\/\//i, '').replace(/^[^@/]+@/, '');
  s = s.replace(/^([^/:]+):\d+\//, '$1/').replace(/^([^/:]+):/, '$1/').toLowerCase();
  return s.replace(/^ssh\.github\.com\//, 'github.com/');
}

export function hubs() {
  const out = [];
  for (const [type, folder] of Object.entries(KINDS)) {
    for (const d of ls(path.join(vault, folder)).filter((e) => e.isDirectory())) {
      const hub = path.join(vault, folder, d.name, `${d.name}.md`);
      if (fs.existsSync(hub)) out.push({ name: d.name, type, dir: path.join(vault, folder, d.name), hub, fm: fm(read(hub)) });
    }
  }
  return out;
}

export function whoami(cwd = process.cwd()) {
  const root = gitIn(cwd, ['rev-parse', '--show-toplevel']);
  if (!root) return { inRepo: false };
  const marker = read(path.join(root, '.sbb')).match(/^project:\s*(.+)$/m)?.[1]?.trim();
  const repo = gitIn(root, ['remote', 'get-url', 'origin']);
  const all = hubs();
  const hit = (marker && all.find((h) => slug(h.name) === slug(marker))) || (repo && all.find((h) => h.fm.repo && normRepo(h.fm.repo) === normRepo(repo)));
  return { inRepo: true, root, repo, project: hit || null };
}

const section = (text, title) => (new RegExp(`^## ${title}\\s*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(text)?.[1] ?? '').split('\n').filter((l) => /^- \[ \]/.test(l)).map((l) => l.replace(/^- \[ \]\s*/, ''));

export function brief(cwd = process.cwd()) {
  const w = whoami(cwd);
  if (!w.inRepo) return '';
  if (!w.project) return w.repo && path.resolve(w.root) !== path.resolve(vault) ? `[second-brain] This repo (${normRepo(w.repo)}) is not registered in the brain. Run /sbn-register-project to add it, or ignore if it is not tracked work.` : '';
  const p = w.project, n = p.name;
  const backlog = read(path.join(p.dir, `${n} Backlog.md`));
  const next = [...section(backlog, 'Doing'), ...section(backlog, 'Ready')].slice(0, 3);
  const blocked = section(backlog, 'Blocked').length;
  const now = read(path.join(p.dir, `${n} Now.md`)).split('\n').filter((l) => l.trim() && !l.startsWith('#') && !l.startsWith('---')).slice(0, 2).join(' ');
  const logNames = ls(path.join(p.dir, 'Log')).filter((f) => /^\d{4}-\d{2} .+\.md$/.test(f.name)).map((f) => f.name).sort();
  const month = logNames.length ? logNames[logNames.length - 1].slice(0, 7) : '';
  const recent = logNames.filter((f) => f.startsWith(month)).flatMap((f) => read(path.join(p.dir, 'Log', f)).split('\n').filter((l) => /^- \d{4}-\d{2}-\d{2}/.test(l))).sort().slice(-3);
  const lines = [`[second-brain] You are in "${n}" (${p.type}, ${p.fm.status || 'status unset'}). Hub: ${path.relative(vault, p.hub).replace(/\\/g, '/')}`];
  if (now) lines.push(`Now: ${now}`);
  if (next.length) lines.push(`Next: ${next.map((x, i) => `${i + 1}) ${x}`).join('  ')}${blocked ? `  (+${blocked} blocked)` : ''}`);
  if (recent.length) lines.push(`Recent: ${recent.join(' | ').replace(/- /g, '')}`);
  if (p.fm.uses) lines.push(`Uses libs: ${p.fm.uses}`);
  lines.push('/sbn-track-it logs to this project automatically.');
  return lines.join('\n');
}

export function start(cwd = process.cwd()) {
  return [sync(), brief(cwd)].filter(Boolean).join('\n');
}

const T = {
  hub: (n, type, repo, stack, day) => `---
type: ${type}
repo: ${repo}
status: active
stack: ${stack}
${type === 'library' ? 'version: \n' : 'uses: \n'}updated: ${day}
tags: [${type}]
---
# ${n}

**What:** (one line)
**Repo:** ${repo}
${type === 'library' ? '**Used by:** see [[Libraries]]' : '**Uses:** (libs, e.g. `apikeys@^1.0.0`; set in frontmatter `uses:`)'}

- [[${n} Now]] - what I'm doing now
- [[${n} Backlog]] - ready / ideas / blocked
- [[${n} Roadmap]] - future plans
- [[${n} Repo]] - GitHub repo metadata (\`sbb.mjs meta\`)
- \`Docs/\` - design, runbooks, learnings
- \`Log/\` - activity per machine per month
`,
  now: (n, day) => `---\nupdated: ${day}\n---\n# ${n} - Now\n\n(nothing recorded yet)\n`,
  backlog: (n) => `# ${n} - Backlog\n\n## Doing\n\n## Ready\n\n## Ideas\n\n## Blocked\n`,
  roadmap: (n) => `# ${n} - Roadmap\n\n## Next milestone\n\n## Later\n`,
};

// Writes <Name> Repo.md for every project from this machine's clone (no GitHub API or token needed).
export function meta() {
  const paths = Object.fromEntries([...read(path.join(vault, 'Machines', `${machine}.md`)).matchAll(/^\| (.+?) \| `(.+?)` \|$/gm)].map((m) => [m[1], m[2]]));
  const done = hubs().map((h) => {
    const file = path.join(h.dir, `${h.name} Repo.md`), root = paths[h.name];
    const g = (...a) => (root ? gitIn(root, a) : '');
    const url = g('remote', 'get-url', 'origin') || h.fm.repo;
    // never overwrite collected data with blanks from a machine that has no clone
    if (!g('rev-parse', 'HEAD') && fs.existsSync(file)) return `${h.name}: kept (no clone here)`;
    const head = g('symbolic-ref', '--short', 'refs/remotes/origin/HEAD') || ['origin/main', 'origin/master'].find((b) => g('rev-parse', '--verify', '-q', b)) || 'HEAD';
    const repo = url ? normRepo(url) : '';
    const list = (t) => t.split('\n').filter(Boolean);
    const rows = [
      ['Repository', repo], ['Web', repo.startsWith('github.com/') ? `https://${repo}` : ''], ['Clone URL', url],
      ['Default branch', head.replace('origin/', '')], ['Commits', g('rev-list', '--count', head)],
      ['First commit', list(g('log', '--reverse', '--format=%as', head))[0]], ['Latest commit', g('log', '-1', '--format=%as %h %s', head)],
      ['Remote branches', list(g('for-each-ref', '--format=%(refname:lstrip=3)', 'refs/remotes/origin')).filter((b) => b !== 'HEAD').join(', ')],
      ['Tags', list(g('tag', '--sort=-creatordate')).slice(0, 10).join(', ')],
      ['Contributors', list(g('shortlog', '-sn', head)).map((l) => l.trim().replace(/^(\d+)\s+(.+)$/, '$2 ($1)')).join(', ')],
      ['Stack', h.fm.stack],
    ];
    const note = !url ? 'No GitHub repo recorded. Run /sbn-register-project inside its clone.' : !root ? 'No clone recorded on this machine.' : `As of ${dayInfo().day}, from the clone on ${machine}.`;
    fs.writeFileSync(file, `# ${h.name} - Repo\n\n${note}\n\n| Field | Value |\n|---|---|\n${rows.map(([k, v]) => `| ${k} | ${(url && v ? v : '-').replace(/\|/g, '/')} |`).join('\n')}\n`);
    return `${h.name}: written`;
  });
  return done.join('\n');
}

export function register(argv) {
  const get = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : undefined; };
  const w = whoami(get('--dir') || process.cwd());
  if (!w.inRepo) return 'register: not inside a git repo';
  const type = get('--type') === 'library' ? 'library' : 'project';
  const name = get('--name') || (w.project?.name) || path.basename(w.root);
  const { day } = dayInfo();
  const dir = path.join(vault, KINDS[type], name);
  const existed = fs.existsSync(path.join(dir, `${name}.md`));
  if (!existed) {
    const pkg = (() => { try { return JSON.parse(read(path.join(w.root, 'package.json'))); } catch { return {}; } })();
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    const stack = ['next', 'react', 'express', '@nestjs/core', 'typescript', 'pg', 'mongodb'].filter((d) => deps.includes(d)).join(', ');
    for (const sub of ['Docs', 'Log']) fs.mkdirSync(path.join(dir, sub), { recursive: true });
    const wr = (f, t) => fs.writeFileSync(path.join(dir, f), t);
    wr(`${name}.md`, T.hub(name, type, w.repo || '', stack, day));
    wr(`${name} Now.md`, T.now(name, day));
    wr(`${name} Backlog.md`, T.backlog(name));
    wr(`${name} Roadmap.md`, T.roadmap(name));
    fs.writeFileSync(path.join(dir, 'Docs', '.gitkeep'), ''); fs.writeFileSync(path.join(dir, 'Log', '.gitkeep'), '');
  }
  // record where this machine keeps the code (one file per machine: no write conflicts)
  const mf = path.join(vault, 'Machines', `${machine}.md`);
  fs.mkdirSync(path.dirname(mf), { recursive: true });
  const rows = read(mf).split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| Project') && !l.startsWith('|---') && !l.startsWith(`| ${name} |`));
  rows.push(`| ${name} | \`${w.root.replace(/\\/g, '/')}\` |`);
  fs.writeFileSync(mf, `# Machine: ${machine}\n\n| Project | Local path |\n|---|---|\n${rows.sort().join('\n')}\n`);
  return `register: ${existed ? 'linked existing' : 'created'} ${type} "${name}" (${KINDS[type]}/${name}), path recorded for machine ${machine}`;
}
