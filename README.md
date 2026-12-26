# `ouba-ao3-query`

Zero-dependency MIT JavaScript compiler, reverse parser, syntax linter, and BookTok/fandom preset pack for **Archive of Our Own (AO3) hidden "Search Within Results" syntax** (`otp:true`, `expected_number_of_chapters:1`, `words:>50000`, `kudos_count`, boolean `OR` groups, and RSS `filter_ids:`).

- **100%-Local Visual Query Builder (Browser):** [ouba.art/tools/ao3-search-filter-builder](https://www.ouba.art/tools/ao3-search-filter-builder)
- **Sister Ouba Tool - AI Fiction Slop & Overused RP Name Checker:** [ouba.art/tools/ai-slop-checker](https://www.ouba.art/tools/ai-slop-checker)

[![License: MIT](https://img.shields.io/badge/license-MIT-22c55e?style=flat-square)](./LICENSE)
[![dependencies: 0](https://img.shields.io/badge/dependencies-0-22c55e?style=flat-square)](./package.json)
[![Node.js >=20](https://img.shields.io/badge/node-%3E%3D20-3b82f6?style=flat-square)](./package.json)
[![Ouba Tools](https://img.shields.io/badge/Ouba-Free%20Browser%20Tools-c084fc?style=flat-square)](https://www.ouba.art/tools/ao3-search-filter-builder)

---

## Features

- **Pure ESM query compiler**: Compiles clean JS objects into copy-paste AO3 `Search Within Results` strings with automatic quoting of multi-word tags, numeric ranges, date filters, and `OR` groups.
- **Syntax linter catching silent AO3 failures**: Flags spaces after colons (`otp: true`), misspelled operators (`kudos:` -> `kudos_count:`, `lang:` -> `language_id:`), lowercase `or`, unquoted multi-word exclusions (`-slow burn`), unbalanced quotes/parentheses, and contradictory chapter filters.
- **Reverse parser**: Turns any existing AO3 hidden-syntax string back into a structured spec object.
- **RSS tag-ID extractor & URL builder**: Extracts numeric `filter_ids:` directly from AO3 `/tags/<id>/feed.atom` URLs and constructs valid AO3 search URLs.
- **8 curated fandom presets**: Strict-OTP 50k+ slow burn, hidden gems (high kudos / low hits), cozy bedtime one-shots, enemies-to-lovers epics, and more.

---

## Quick Start (CLI)

```bash
git clone https://github.com/ouba-studio/ouba-ao3-query.git
cd ouba-ao3-query

# Run built-in test suite
npm test

# Build a strict-OTP 50k+ slow burn query with a ready-to-open AO3 URL
node bin/ouba-ao3-query.mjs build --otp --complete --lang en --words-min 50000 --kudos-min 500 --or "Slow Burn,Mutual Pining" --exclude "Major Character Death" --url

# Lint a handwritten query for silent AO3 syntax breaks
node bin/ouba-ao3-query.mjs lint 'otp: true kudos:>200 ("Slow Burn" or "Pining")'

# Reverse-parse an AO3 query string into JSON
node bin/ouba-ao3-query.mjs parse 'otp:true -expected_number_of_chapters:1 words:>40000 hits:<10000'

# List built-in fandom presets
node bin/ouba-ao3-query.mjs presets
```

---

## Programmatic ESM API

```js
import { compileQuery, lintQuery, parseQuery, buildAo3SearchUrl, getPreset } from './src/index.mjs';

const query = compileQuery({
  otp: true,
  oneShot: true,
  complete: true,
  language: 'en',
  words: { min: 3000, max: 15000 },
  kudos: { min: 200 },
  hits: { max: 5000 },
  excludeTags: ['Major Character Death'],
  orGroups: [['Mutual Pining', 'Fake/Pretend Relationship']],
});

console.log(query);
console.log(buildAo3SearchUrl(query));

const check = lintQuery('otp:true words:>50000');
console.log(check.valid, check.warnings);

const preset = getPreset('strict-otp-slow-burn-50k');
console.log(preset.query);
```

---

## AO3 Hidden Operator Quick Reference

| Operator | Example | Meaning |
| :--- | :--- | :--- |
| `otp:true` | `otp:true` | Strict single relationship tag (no side ships) |
| `expected_number_of_chapters:` | `expected_number_of_chapters:1` | One-shots only (prefix `-` for multi-chapter) |
| `words:` | `words:>50000` / `words:10000-40000` | Word count threshold or range |
| `kudos_count:` | `kudos_count:>500` | Minimum or maximum kudos |
| `hits:` | `hits:<10000` | Filter by hit count (useful for hidden gems) |
| `language_id:` | `language_id:en` | ISO language code filter |
| `crossover:` | `crossover:false` | Exclude multi-fandom crossovers |
| `summary:` / `notes:` | `summary:"fake dating"` | Match or exclude text in summary or author notes |
| `revised_at:` | `revised_at:>2026-01-01` | Filter by last updated date |
| `filter_ids:` | `(filter_ids:123 OR filter_ids:456)` | Boolean OR across numeric AO3 tag IDs |

---

## License

[MIT](./LICENSE) Copyright (c) 2026 Ouba Studio.

## Ouba Open Tools

- **AO3 Search Within Results Visual Builder (Browser):** https://www.ouba.art/tools/ao3-search-filter-builder
- **AI Fiction Slop & Overused RP Name Checker:** https://www.ouba.art/tools/ai-slop-checker
- **Reading & Short-Drama App Cost Calculator:** https://www.ouba.art/tools/reading-app-coin-cost-calculator
- **Play interactive romance & build custom tropes in `/create`:** https://www.ouba.art/
- **Contact:** team@ouba.art

## Companion Tool: AO3 Full-Cast Audiobook Maker ($0 Local WebGPU)

Found a 200k-word fic using this query builder? Turn any AO3 EPUB or work page into a **100%-local multi-voice full-cast audiobook** (Kokoro-82M WebGPU + downloadable `.wav`, zero server upload):

- **AO3 Audiobook Maker Guide & Live Studio:** https://www.ouba.art/ao3-audiobook-maker · https://www.ouba.art/tools/story-to-audiobook
- **One-Click AO3 Userscript & Browser Extensions (MIT):** https://github.com/ouba-studio/ouba-extensions
- **Free T4 GPU Google Colab Batch Audiobook Notebook:** https://colab.research.google.com/github/ouba-studio/ouba-extensions/blob/main/notebooks/ao3_epub_to_fullcast_audiobook.ipynb
