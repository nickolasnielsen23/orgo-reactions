#!/usr/bin/env node
// Builds deck.json and img/ from data/ (the extracted reaction list, kept out of git).
//   node tools/build.mjs
// Lecture-note page references and course labels are dropped here, so the published site carries none.

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

// Bits that differ between two hex fingerprints (32x16 ink grids from signatures.swift).
function distance(a, b) {
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) { d += x & 1; x >>= 1; }
  }
  return d;
}
// "(Week 5, p. 7)", "(see Week 8, p. 19)" and the like
const pageRef = /\s*\((?:see\s+)?Week\s+\d+,\s*pp?\.\s*[\d–-]+\)/g;
const scrub = (s) => (s == null ? s : s.replace(pageRef, '').trim());

const reactions = read('data/reactions.json');
const arrows = read('data/arrows.json');
const sigs = read('data/signatures.json');
const key = (r) => r.img.replace(/\.jpg$/, '');
// Products drawn the same way (e.g. Clemmensen and Wolff–Kishner) must not appear together as quiz choices.
const same = (a, b) => sigs[a].p && sigs[b].p && distance(sigs[a].p, sigs[b].p) <= 11;

mkdirSync(join(ROOT, 'img'), { recursive: true });
const out = reactions.map((r) => {
  const a = arrows[r.img];
  if (!a) throw new Error(`No arrow box for ${r.img}`);
  copyFileSync(join(ROOT, 'data/img', r.img), join(ROOT, 'img', r.img));
  return {
    n: r.n, week: r.week, title: scrub(r.title), review: r.review,
    sm: scrub(r.sm), product: scrub(r.product), note: scrub(r.note), img: key(r),
    box: { w: a.w, h: a.h, x0: a.x0, x1: a.x1, y0: a.y0, y1: a.y1 },
    reag: a.reag >= 60, // ink above/below the arrow: the diagram shows reagents or conditions
    rtext: sigs[key(r)].reagents, // OCR of the reagents, for search and for spotting identical conditions
    pdup: reactions.filter((o) => o.n !== r.n && same(key(r), key(o))).map((o) => o.n),
  };
});

const json = JSON.stringify({ v: 2, reactions: out });
if (/\bweek\s+\d+,\s*pp?\.|chem\s*\d|handout/i.test(json)) throw new Error('A course reference survived the scrub');
writeFileSync(join(ROOT, 'deck.json'), json);
console.log(`deck.json: ${out.length} reactions; img/: ${out.length} diagrams`);
