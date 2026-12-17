import { compileQuery } from './compiler.mjs';

/**
 * Curated ready-to-use AO3 Search Within Results preset pack.
 */
export const PRESETS = [
  {
    id: 'strict-otp-slow-burn-50k',
    name: 'Completed 50k+ Strict-OTP Slow Burn',
    description: 'Single-ship focus with no side pairings, completed novel length, and high kudos.',
    spec: {
      otp: true,
      complete: true,
      language: 'en',
      words: { min: 50000 },
      kudos: { min: 250 },
      orGroups: [['Slow Burn', 'Mutual Pining']],
    },
  },
  {
    id: 'hidden-gem-ratio',
    name: 'Hidden Gems (High Kudos, Low Hits)',
    description: 'Completed English fics with strong reader approval that have not gone viral yet.',
    spec: {
      complete: true,
      language: 'en',
      kudos: { min: 200 },
      hits: { max: 5000 },
      words: { min: 10000 },
    },
  },
  {
    id: 'cozy-oneshot-bedtime',
    name: 'Cozy Bedtime One-Shot (2k-15k Words)',
    description: 'Finished single-chapter comfort read without heavy angst or unhappy endings.',
    spec: {
      oneShot: true,
      complete: true,
      language: 'en',
      words: { min: 2000, max: 15000 },
      orGroups: [['Fluff', 'Domestic Fluff', 'Comfort']],
      excludeTags: ['Major Character Death', 'Unhappy Ending'],
    },
  },
  {
    id: 'enemies-to-lovers-epic',
    name: 'Enemies-to-Lovers Multi-Chapter Epic',
    description: 'Strict OTP multi-chapter enemies or rivals to lovers with at least 40,000 words.',
    spec: {
      otp: true,
      multiChapter: true,
      complete: true,
      language: 'en',
      words: { min: 40000 },
      orGroups: [['Enemies to Lovers', 'Rivals to Lovers']],
    },
  },
  {
    id: 'no-crossover-canon-divergence',
    name: 'Single-Fandom Canon Divergence',
    description: 'Filters out multi-fandom crossovers and targets completed canon-divergent rewrites.',
    spec: {
      crossover: false,
      complete: true,
      language: 'en',
      includeTags: ['Canon Divergence'],
      kudos: { min: 100 },
    },
  },
  {
    id: 'fresh-2026-hits',
    name: 'Fresh 2026 Completed Reads',
    description: 'Completed English fics revised since Jan 2026 with novel/novella length.',
    spec: {
      complete: true,
      language: 'en',
      updatedAfter: '2026-01-01',
      words: { min: 15000 },
    },
  },
  {
    id: 'hurt-comfort-hopeful',
    name: 'Hurt/Comfort With Guaranteed Happy Ending',
    description: 'Emotional or physical hurt/comfort excluding unhappy endings in summary or tags.',
    spec: {
      complete: true,
      language: 'en',
      orGroups: [['Hurt/Comfort', 'Emotional Hurt/Comfort']],
      excludeSummary: ['unhappy ending'],
      excludeTags: ['Bad Ending'],
    },
  },
  {
    id: 'found-family-gen',
    name: 'Found Family Longfic (20k+)',
    description: 'Character-driven found family or platonic soulmates without crossovers.',
    spec: {
      crossover: false,
      complete: true,
      language: 'en',
      words: { min: 20000 },
      orGroups: [['Found Family', 'Platonic Soulmates']],
    },
  },
].map((preset) => ({
  ...preset,
  query: compileQuery(preset.spec),
}));

/**
 * Look up a preset by its slug ID.
 * @param {string} id
 */
export function getPreset(id) {
  return PRESETS.find((p) => p.id === id) || null;
}
