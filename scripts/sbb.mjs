#!/usr/bin/env node
// sbb: CLI for the second-brain vault. Commands: info | sync | index | start | whoami | brief | register | dashboard
import { vault, machine, dayInfo, sync, buildIndex } from './core.mjs';
import * as P from './projects.mjs';

const cmd = process.argv[2];
const out = {
  info: () => JSON.stringify({ vault, machine, ...dayInfo() }, null, 2),
  sync: () => sync(),
  index: () => buildIndex(),
  start: () => P.start(),
  brief: () => P.brief(),
  whoami: () => JSON.stringify(P.whoami(), (k, v) => (k === 'fm' ? undefined : v), 2),
  register: () => P.register(process.argv.slice(3)),
  dashboard: () => P.dashboard(),
}[cmd];
if (!out) { console.error('usage: sbb.mjs info | sync | index | start | whoami | brief | register | dashboard'); process.exit(2); }
const text = out();
if (text) console.log(text);