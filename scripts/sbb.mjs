#!/usr/bin/env node
// sbb: CLI for the second-brain vault. Commands: info | sync | start | whoami | brief | register | meta
import { vault, machine, dayInfo, sync } from './core.mjs';
import * as P from './projects.mjs';

const cmd = process.argv[2];
const out = {
  info: () => JSON.stringify({ vault, machine, ...dayInfo() }, null, 2),
  sync: () => sync(),
  start: () => P.start(),
  brief: () => P.brief(),
  whoami: () => JSON.stringify(P.whoami(), (k, v) => (k === 'fm' ? undefined : v), 2),
  meta: () => P.meta(),
  register: () => P.register(process.argv.slice(3)),
}[cmd];
if (!out) { console.error('usage: sbb.mjs info | sync | start | whoami | brief | register | meta'); process.exit(2); }
const text = out();
if (text) console.log(text);