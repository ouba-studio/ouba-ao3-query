#!/usr/bin/env node
import {
  compileQuery,
  parseQuery,
  lintQuery,
  buildAo3SearchUrl,
  extractTagIdFromUrl,
  PRESETS,
  getPreset,
} from '../src/index.mjs';

const VERSION = '1.0.0';

function printHelp() {
  console.log(`ouba-ao3-query v${VERSION}
Zero-dependency compiler, linter & preset CLI for Archive of Our Own (AO3) hidden Search Within Results syntax.
Online 100%-local visual builder: https://www.ouba.art/tools/ao3-search-filter-builder

Usage:
  ouba-ao3-query build [options]
    --otp                     Add otp:true (strict single ship)
    --oneshot | --multi       One-shot (expected_number_of_chapters:1) or multi-chapter
    --complete                Add complete:true
    --no-crossover            Add crossover:false
    --words-min <n>           Minimum word count
    --words-max <n>           Maximum word count
    --kudos-min <n>           Minimum kudos_count
    --hits-max <n>            Maximum hits
    --lang <code>             Language code (e.g. en, es, zh)
    --updated-after <YYYY-MM-DD>
    --include <tag>           Include tag/phrase (repeatable)
    --exclude <tag>           Exclude tag/phrase (repeatable)
    --or <a,b,c>              Add OR group (repeatable)
    --summary <text>          Require phrase in summary (repeatable)
    --tag-url <url-or-id>     Extract numeric filter_ids from AO3 tag RSS URL (repeatable)
    --url                     Also print ready-to-open AO3 search URL
    --json                    Output JSON

  ouba-ao3-query lint "<query>" [--json]
  ouba-ao3-query parse "<query>" [--json]
  ouba-ao3-query presets [--id <slug>] [--json]
  ouba-ao3-query --help | --version
`);
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    printHelp();
    process.exit(0);
  }
  if (args.includes('--version') || args.includes('-v')) {
    console.log(VERSION);
    process.exit(0);
  }

  const [cmd, ...rest] = args;

  try {
    if (cmd === 'presets') {
      const jsonOut = rest.includes('--json');
      const idIdx = rest.indexOf('--id');
      const presetId = idIdx !== -1 ? rest[idIdx + 1] : null;

      if (presetId) {
        const preset = getPreset(presetId);
        if (!preset) throw new Error(`Preset "${presetId}" not found.`);
        if (jsonOut) console.log(JSON.stringify(preset, null, 2));
        else {
          console.log(`${preset.name} (${preset.id})`);
          console.log(`Query: ${preset.query}`);
          console.log(`URL:   ${buildAo3SearchUrl(preset.query)}`);
        }
        process.exit(0);
      }

      if (jsonOut) {
        console.log(JSON.stringify(PRESETS, null, 2));
      } else {
        for (const p of PRESETS) {
          console.log(`${p.id}`);
          console.log(`  ${p.name}`);
          console.log(`  ${p.query}\n`);
        }
      }
      process.exit(0);
    }

    if (cmd === 'lint') {
      const jsonOut = rest.includes('--json');
      const query = rest.filter((a) => a !== '--json').join(' ');
      const result = lintQuery(query);
      if (jsonOut) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(`Status: ${result.valid ? 'VALID' : 'INVALID'} | Errors: ${result.errors.length} | Warnings: ${result.warnings.length}`);
        for (const e of result.errors) console.log(`  [ERROR] ${e.code}: ${e.message}`);
        for (const w of result.warnings) console.log(`  [WARN] ${w.code}: ${w.message}`);
      }
      process.exit(result.valid ? 0 : 1);
    }

    if (cmd === 'parse') {
      const jsonOut = rest.includes('--json');
      const query = rest.filter((a) => a !== '--json').join(' ');
      const parsed = parseQuery(query);
      console.log(JSON.stringify(parsed, null, jsonOut ? 2 : 2));
      process.exit(0);
    }

    if (cmd === 'build') {
      const spec = {
        includeTags: [],
        excludeTags: [],
        orGroups: [],
        summary: [],
        filterIds: [],
      };
      let printUrl = false;
      let jsonOut = false;

      for (let i = 0; i < rest.length; i += 1) {
        const a = rest[i];
        if (a === '--otp') spec.otp = true;
        else if (a === '--oneshot') spec.oneShot = true;
        else if (a === '--multi') spec.multiChapter = true;
        else if (a === '--complete') spec.complete = true;
        else if (a === '--no-crossover') spec.crossover = false;
        else if (a === '--words-min') spec.words = { ...(spec.words || {}), min: Number(rest[++i]) };
        else if (a === '--words-max') spec.words = { ...(spec.words || {}), max: Number(rest[++i]) };
        else if (a === '--kudos-min') spec.kudos = { ...(spec.kudos || {}), min: Number(rest[++i]) };
        else if (a === '--hits-max') spec.hits = { ...(spec.hits || {}), max: Number(rest[++i]) };
        else if (a === '--lang') spec.language = rest[++i];
        else if (a === '--updated-after') spec.updatedAfter = rest[++i];
        else if (a === '--include') spec.includeTags.push(rest[++i]);
        else if (a === '--exclude') spec.excludeTags.push(rest[++i]);
        else if (a === '--or') spec.orGroups.push(rest[++i].split(',').map((s) => s.trim()).filter(Boolean));
        else if (a === '--summary') spec.summary.push(rest[++i]);
        else if (a === '--tag-url') {
          const id = extractTagIdFromUrl(rest[++i]);
          if (id) spec.filterIds.push(id);
        } else if (a === '--url') printUrl = true;
        else if (a === '--json') jsonOut = true;
      }

      const query = compileQuery(spec);
      const url = buildAo3SearchUrl(query);
      if (jsonOut) {
        console.log(JSON.stringify({ query, url, spec }, null, 2));
      } else {
        console.log(query);
        if (printUrl) console.log(url);
      }
      process.exit(0);
    }

    throw new Error(`Unknown command "${cmd}". Run with --help to see usage.`);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

main();
