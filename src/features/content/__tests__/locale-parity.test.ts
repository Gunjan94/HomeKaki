/**
 * J1 — every namespace has all 10 languages with exactly en.json's key structure and placeholders,
 * so a missing translation fails CI instead of silently falling back to English.
 */
import { readdirSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';

import { LANGUAGES } from '@/core/i18n/languages';

type Json = string | { [k: string]: Json };
const ROOT = join(__dirname, '..', '..', '..');
const dirs = [
  join(ROOT, 'core', 'i18n', 'locales'),
  ...readdirSync(join(ROOT, 'features'))
    .map((f) => join(ROOT, 'features', f, 'locales'))
    .filter((d) => existsSync(join(d, 'en.json'))),
];
const PLURAL = /_(zero|one|two|few|many)$/;
const load = (p: string): Json => JSON.parse(readFileSync(p, 'utf8')) as Json;
const placeholders = (s: string) => [...s.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort().join(',');

function diff(en: Json, other: Json | undefined, path: string, out: string[]): void {
  if (typeof en === 'string') {
    if (typeof other !== 'string') out.push(`missing ${path}`);
    else if (placeholders(en) !== placeholders(other)) out.push(`placeholders ${path}`);
    return;
  }
  if (typeof other !== 'object' || other === null) {
    out.push(`missing ${path}`);
    return;
  }
  for (const k of Object.keys(en)) {
    // i18next plurals: languages without a singular (zh, id, ms, km, my…) only need the `_other` form.
    if (PLURAL.test(k) && !(k in other) && k.replace(PLURAL, '_other') in other) continue;
    diff(en[k], other[k], path ? `${path}.${k}` : k, out);
  }
  for (const k of Object.keys(other)) {
    if (k in en) continue;
    if (PLURAL.test(k) && k.replace(PLURAL, '_other') in en) continue; // extra plural categories are fine
    out.push(`extra ${path ? `${path}.${k}` : k}`);
  }
}

const codes = LANGUAGES.map((l) => l.code).filter((c) => c !== 'en');

describe.each(dirs.map((d) => [d.replace(ROOT, 'src'), d]))('%s', (_label, dir) => {
  const en = load(join(dir, 'en.json'));
  it.each(codes)('%s matches en.json', (code) => {
    const file = join(dir, `${code}.json`);
    const problems: string[] = [];
    diff(en, existsSync(file) ? load(file) : undefined, '', problems);
    expect(problems).toEqual([]);
  });
});
