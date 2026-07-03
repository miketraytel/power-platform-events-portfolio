#!/usr/bin/env node
// Portfolio single-file bundler.
// Reads src/index.html, inlines every local <link rel="stylesheet"> and
// <script src> reference, resolves {{base64:relpath}} placeholders (for the
// .docx template and other binary assets), runs content gates, and writes
// dist/index.html - one self-contained file that works from file://, a web
// host, or a Google Drive download.
//
// Gates (build FAILS if violated):
//   1. Banned terms: patterns read from .gate-banned.txt (untracked; one
//      term or /regex/ per line). Enforces the fictional-data rule - no
//      confidential names can reach the bundle, and the list itself never
//      ships with the source.
//   2. No em/en dashes: U+2014, U+2013 (typography rule: plain hyphens only)
//
// Usage: node build.mjs [--no-gates]

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC = join(ROOT, 'src');
const DIST = join(ROOT, 'dist');
const ENTRY = join(SRC, 'index.html');
const OUT = join(DIST, 'index.html');
const skipGates = process.argv.includes('--no-gates');

function read(rel) {
  const p = resolve(SRC, rel);
  if (!p.startsWith(SRC)) throw new Error(`Path escapes src/: ${rel}`);
  if (!existsSync(p)) throw new Error(`Missing referenced file: ${rel}`);
  return readFileSync(p);
}

function inlineHtml(html) {
  // <link rel="stylesheet" href="..."> -> <style>...</style>
  html = html.replace(
    /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["']([^"':]+)["'][^>]*\/?>/g,
    (_, href) => `<style>\n/* inlined: ${href} */\n${read(href).toString('utf8')}\n</style>`
  );
  // <script src="..."></script> -> <script>...</script> (local refs only).
  // Any literal "</script" inside the inlined source (e.g. an HTML document
  // embedded as a JS string) would terminate the inline block early - escape it.
  html = html.replace(
    /<script\s+[^>]*src=["']([^"':]+)["'][^>]*>\s*<\/script>/g,
    (_, src) => `<script>\n/* inlined: ${src} */\n${read(src).toString('utf8').replace(/<\/script/gi, '<\\/script')}\n</script>`
  );
  // {{base64:relpath}} -> base64 string of the binary file
  html = html.replace(/\{\{base64:([^}]+)\}\}/g, (_, rel) => read(rel).toString('base64'));
  return html;
}

function runGates(out) {
  const problems = [];
  // Scan with data-URI base64 payloads masked: base64 noise can randomly
  // spell a banned term and false-trip the gate on embedded binary assets.
  // Masking preserves offsets so violation reports stay accurate.
  const scanned = out.replace(/(data:[\w/+.-]+;base64,)([A-Za-z0-9+/=]+)/g,
    (m, prefix, payload) => prefix + '.'.repeat(payload.length));
  const ctx = (idx) => scanned.slice(Math.max(0, idx - 60), idx + 60).replace(/\s+/g, ' ');
  // Gate 1: banned terms from .gate-banned.txt (one entry per line; a line
  // wrapped in /slashes/ is a regex, anything else a case-insensitive
  // substring). The file is untracked by design: the gate enforces the
  // fictional-data rule without the guarded terms living in the source.
  const bannedFile = join(ROOT, '.gate-banned.txt');
  if (existsSync(bannedFile)) {
    const rules = readFileSync(bannedFile, 'utf8').split(/\r?\n/)
      .map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
      .map((l) => {
        const rx = l.match(/^\/(.+)\/([a-z]*)$/);
        return rx ? new RegExp(rx[1], rx[2].includes('g') ? rx[2] : rx[2] + 'g') : new RegExp(l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      });
    for (const re of rules) {
      for (const m of scanned.matchAll(re)) {
        problems.push(`banned-term hit "${m[0]}" at offset ${m.index}: ...${ctx(m.index)}...`);
        if (problems.length > 20) break;
      }
    }
  } else if (!skipGates) {
    console.warn('note: .gate-banned.txt not found - banned-term gate skipped, dash gate still active');
  }
  // Gate 2: em/en dashes
  for (const [ch, name] of [['—', 'em-dash'], ['–', 'en-dash']]) {
    let idx = out.indexOf(ch);
    while (idx !== -1 && problems.length <= 40) {
      problems.push(`${name} at offset ${idx}: ...${ctx(idx)}...`);
      idx = out.indexOf(ch, idx + 1);
    }
  }
  return problems;
}

const html = readFileSync(ENTRY, 'utf8');
const out = inlineHtml(html);

if (!skipGates) {
  const problems = runGates(out);
  if (problems.length) {
    console.error(`BUILD FAILED - ${problems.length} gate violation(s):`);
    for (const p of problems) console.error('  ' + p);
    process.exit(1);
  }
}

mkdirSync(DIST, { recursive: true });
writeFileSync(OUT, out);
// Deploy artifacts: crawl-allowed robots.txt (so the meta noindex is seen by
// crawlers instead of a 200-HTML SPA fallback) + an X-Robots-Tag header as
// defense in depth. Both picked up by Cloudflare Pages from the deploy dir.
writeFileSync(join(DIST, 'robots.txt'), 'User-agent: *\nAllow: /\n');
writeFileSync(join(DIST, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n');
const kb = Math.round(Buffer.byteLength(out) / 1024);
console.log(`OK dist/index.html written (${kb} KB)${skipGates ? ' [gates skipped]' : ''}`);
