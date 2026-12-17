import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  compileQuery,
  extractTagIdFromUrl,
  buildAo3SearchUrl,
  parseQuery,
  lintQuery,
  PRESETS,
  getPreset,
} from '../src/index.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

test('compileQuery compiles all core AO3 hidden operators cleanly', () => {
  const q = compileQuery({
    otp: true,
    multiChapter: true,
    complete: true,
    crossover: false,
    language: 'en',
    words: { min: 50000 },
    kudos: { min: 500 },
    hits: { max: 10000 },
    updatedAfter: '2026-01-01',
    summary: ['enemies to lovers'],
    excludeTags: ['Major Character Death', 'angst'],
    orGroups: [['Slow Burn', 'Mutual Pining']],
  });

  assert.equal(
    q,
    'otp:true -expected_number_of_chapters:1 complete:true crossover:false language_id:en words:>50000 kudos_count:>500 hits:<10000 revised_at:>2026-01-01 summary:"enemies to lovers" -"Major Character Death" -angst ("Slow Burn" OR "Mutual Pining")',
  );
  assert.equal(lintQuery(q).valid, true);
});

test('parseQuery reverse-parses compiled queries accurately', () => {
  const original = 'otp:true expected_number_of_chapters:1 words:10000-50000 kudos_count:>250 language_id:en -angst ("Fluff" OR "Hurt/Comfort") (filter_ids:123 OR filter_ids:456)';
  const parsed = parseQuery(original);

  assert.equal(parsed.spec.otp, true);
  assert.equal(parsed.spec.oneShot, true);
  assert.deepEqual(parsed.spec.words, { min: 10000, max: 50000 });
  assert.deepEqual(parsed.spec.kudos, { min: 250 });
  assert.equal(parsed.spec.language, 'en');
  assert.deepEqual(parsed.spec.excludeTags, ['angst']);
  assert.deepEqual(parsed.spec.orGroups, [['Fluff', 'Hurt/Comfort']]);
  assert.deepEqual(parsed.spec.filterIds, ['123', '456']);
});

test('lintQuery catches space after colon, typos, lowercase or, contradictions, and unquoted excludes', () => {
  const spaceLint = lintQuery('otp: true words: >50000');
  assert.equal(spaceLint.valid, false);
  assert.ok(spaceLint.errors.some((e) => e.code === 'SPACE_AFTER_COLON'));

  const typoLint = lintQuery('kudos:>100 lang:en');
  assert.equal(typoLint.valid, false);
  assert.ok(typoLint.errors.some((e) => e.code === 'UNKNOWN_OPERATOR' && e.suggestion === 'kudos_count'));
  assert.ok(typoLint.errors.some((e) => e.code === 'UNKNOWN_OPERATOR' && e.suggestion === 'language_id'));

  const conflictLint = lintQuery('expected_number_of_chapters:1 -expected_number_of_chapters:1');
  assert.equal(conflictLint.valid, false);
  assert.ok(conflictLint.errors.some((e) => e.code === 'CONFLICTING_CHAPTERS'));

  const warnLint = lintQuery('("Slow Burn" or "Pining") -slow burn');
  assert.ok(warnLint.warnings.some((w) => w.code === 'LOWERCASE_OR'));
  assert.ok(warnLint.warnings.some((w) => w.code === 'POSSIBLE_UNQUOTED_EXCLUDE'));

  const unclosed = lintQuery('("Slow Burn" OR "Pining"');
  assert.equal(unclosed.valid, false);
  assert.ok(unclosed.errors.some((e) => e.code === 'UNBALANCED_PARENS'));
});

test('extractTagIdFromUrl and buildAo3SearchUrl handle AO3 tag RSS URLs', () => {
  assert.equal(extractTagIdFromUrl('https://archiveofourown.org/tags/98765/feed.atom'), '98765');
  assert.equal(extractTagIdFromUrl('filter_ids:4321'), '4321');
  assert.equal(extractTagIdFromUrl('https://example.com/not-ao3'), null);

  const url = buildAo3SearchUrl('otp:true words:>50000', { tagSlug: 'Slow Burn' });
  assert.ok(url.startsWith('https://archiveofourown.org/tags/Slow%20Burn/works?'));
  assert.ok(url.includes('search_within_results'));
});

test('every built-in BookTok/fandom preset passes lintQuery with zero errors and warnings', () => {
  assert.ok(PRESETS.length >= 8);
  assert.ok(getPreset('strict-otp-slow-burn-50k'));
  for (const preset of PRESETS) {
    const lint = lintQuery(preset.query);
    assert.equal(lint.valid, true, `Preset ${preset.id} failed lint: ${JSON.stringify(lint.errors)}`);
    assert.equal(lint.warnings.length, 0, `Preset ${preset.id} had warnings: ${JSON.stringify(lint.warnings)}`);
  }
});

test('CLI build, lint, parse, and presets commands execute cleanly', () => {
  const cli = join(ROOT, 'bin/ouba-ao3-query.mjs');

  const built = JSON.parse(
    execFileSync(
      process.execPath,
      [cli, 'build', '--otp', '--complete', '--words-min', '50000', '--or', 'Slow Burn,Pining', '--json'],
      { encoding: 'utf8' },
    ),
  );
  assert.equal(built.query, 'otp:true complete:true words:>50000 ("Slow Burn" OR Pining)');
  assert.ok(built.url.startsWith('https://archiveofourown.org/works/search?'));

  const presetJson = JSON.parse(
    execFileSync(process.execPath, [cli, 'presets', '--id', 'hidden-gem-ratio', '--json'], { encoding: 'utf8' }),
  );
  assert.equal(presetJson.id, 'hidden-gem-ratio');
});
