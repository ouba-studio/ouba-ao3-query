/**
 * Reverse parser and syntax linter for Archive of Our Own (AO3) hidden search queries.
 */

export const KNOWN_OPERATORS = new Set([
  'otp',
  'expected_number_of_chapters',
  'words',
  'kudos_count',
  'hits',
  'comments_count',
  'bookmarks_count',
  'complete',
  'crossover',
  'backdate',
  'restricted',
  'language_id',
  'revised_at',
  'created_at',
  'summary',
  'notes',
  'title',
  'creators',
  'filter_ids',
  'rating_ids',
  'category_ids',
  'archive_warning_ids',
  'fandom_ids',
  'character_ids',
  'relationship_ids',
  'freeform_ids',
  'series.title',
  'series.id',
]);

const OPERATOR_TYPO_SUGGESTIONS = {
  kudos: 'kudos_count',
  comments: 'comments_count',
  bookmarks: 'bookmarks_count',
  word_count: 'words',
  wordcount: 'words',
  chapters: 'expected_number_of_chapters',
  chapter_count: 'expected_number_of_chapters',
  lang: 'language_id',
  language: 'language_id',
  author: 'creators',
  updated: 'revised_at',
  date: 'revised_at',
  completed: 'complete',
  single_ship: 'otp',
  tag_id: 'filter_ids',
};

/**
 * Tokenize an AO3 Search Within Results query string into clauses while preserving
 * quoted phrases, bracketed date ranges, and parenthesized boolean groups.
 * @param {string} query
 * @returns {string[]}
 */
export function tokenizeQuery(query) {
  const input = String(query || '').trim();
  if (!input) return [];

  const tokens = [];
  let current = '';
  let inQuotes = false;
  let parenDepth = 0;
  let bracketDepth = 0;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === '"' && input[i - 1] !== '\\') {
      inQuotes = !inQuotes;
      current += ch;
      continue;
    }
    if (!inQuotes) {
      if (ch === '(') parenDepth += 1;
      else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
      else if (ch === '[') bracketDepth += 1;
      else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);

      if (/\s/.test(ch) && parenDepth === 0 && bracketDepth === 0) {
        if (current) {
          tokens.push(current);
          current = '';
        }
        continue;
      }
    }
    current += ch;
  }
  if (current) tokens.push(current);
  return tokens;
}

function parseNumericTokenValue(val) {
  const clean = val.trim();
  const rangeMatch = clean.match(/^(\d+)-(\d+)$/);
  if (rangeMatch) return { min: Number(rangeMatch[1]), max: Number(rangeMatch[2]) };
  const gtMatch = clean.match(/^>=?(\d+)$/);
  if (gtMatch) return { min: Number(gtMatch[1]) };
  const ltMatch = clean.match(/^<=?(\d+)$/);
  if (ltMatch) return { max: Number(ltMatch[1]) };
  if (/^\d+$/.test(clean)) return { exact: Number(clean) };
  return null;
}

function stripQuotes(str) {
  return str.replace(/^"+|"+$/g, '').replace(/\\"/g, '"');
}

/**
 * Reverse-parse an AO3 query string into a structured spec + clause list.
 * @param {string} query
 */
export function parseQuery(query) {
  const rawTokens = tokenizeQuery(query);
  const spec = {
    includeTags: [],
    excludeTags: [],
    orGroups: [],
    summary: [],
    excludeSummary: [],
    notes: [],
    title: [],
    creators: [],
    excludeCreators: [],
    filterIds: [],
  };
  const clauses = [];

  for (const tok of rawTokens) {
    if (tok === 'AND' || tok === 'OR') {
      clauses.push({ type: 'boolean_op', raw: tok });
      continue;
    }

    if (tok.startsWith('(') && tok.endsWith(')')) {
      const inner = tok.slice(1, -1).trim();
      const groupItems = inner.split(/\s+OR\s+/).map((s) => s.trim()).filter(Boolean);
      const filterMatches = groupItems.every((item) => /^filter_ids:\d+$/.test(item));
      if (filterMatches) {
        for (const item of groupItems) spec.filterIds.push(item.split(':')[1]);
        clauses.push({ type: 'filter_id_group', raw: tok, ids: groupItems.map((i) => i.split(':')[1]) });
      } else {
        const cleanItems = groupItems.map(stripQuotes);
        spec.orGroups.push(cleanItems);
        clauses.push({ type: 'or_group', raw: tok, items: cleanItems });
      }
      continue;
    }

    const negated = tok.startsWith('-');
    const body = negated ? tok.slice(1) : tok;
    const opMatch = body.match(/^([a-z_.]+):(.*)$/i);

    if (opMatch) {
      const op = opMatch[1].toLowerCase();
      const val = opMatch[2];
      clauses.push({ type: 'operator', negated, operator: op, value: val, raw: tok });

      if (op === 'otp') spec.otp = val === 'true' ? !negated : negated;
      else if (op === 'complete') spec.complete = val === 'true' ? !negated : negated;
      else if (op === 'crossover') spec.crossover = val === 'true' ? !negated : negated;
      else if (op === 'backdate') spec.backdate = val === 'true' ? !negated : negated;
      else if (op === 'restricted') spec.restricted = val === 'true' ? !negated : negated;
      else if (op === 'language_id') spec.language = stripQuotes(val).toLowerCase();
      else if (op === 'expected_number_of_chapters') {
        if (val === '1' && !negated) spec.oneShot = true;
        else if (val === '1' && negated) spec.multiChapter = true;
        else spec.chapters = parseNumericTokenValue(val) || val;
      } else if (op === 'words') spec.words = parseNumericTokenValue(val) || val;
      else if (op === 'kudos_count') spec.kudos = parseNumericTokenValue(val) || val;
      else if (op === 'hits') spec.hits = parseNumericTokenValue(val) || val;
      else if (op === 'comments_count') spec.comments = parseNumericTokenValue(val) || val;
      else if (op === 'bookmarks_count') spec.bookmarks = parseNumericTokenValue(val) || val;
      else if (op === 'summary') (negated ? spec.excludeSummary : spec.summary).push(stripQuotes(val));
      else if (op === 'notes') spec.notes.push(stripQuotes(val));
      else if (op === 'title') spec.title.push(stripQuotes(val));
      else if (op === 'creators') (negated ? spec.excludeCreators : spec.creators).push(stripQuotes(val));
      else if (op === 'filter_ids') spec.filterIds.push(val.replace(/[^0-9]/g, ''));
      else if (op === 'revised_at') {
        if (val.startsWith('>')) spec.updatedAfter = val.slice(1);
        else if (val.startsWith('<')) spec.updatedBefore = val.slice(1);
      } else if (op === 'created_at') {
        if (val.startsWith('>')) spec.createdAfter = val.slice(1);
        else if (val.startsWith('<')) spec.createdBefore = val.slice(1);
      }
      continue;
    }

    const cleanTag = stripQuotes(body);
    if (negated) spec.excludeTags.push(cleanTag);
    else spec.includeTags.push(cleanTag);
    clauses.push({ type: negated ? 'exclude_term' : 'include_term', value: cleanTag, raw: tok });
  }

  return { raw: String(query || '').trim(), clauses, spec };
}

/**
 * Lint an AO3 Search Within Results string for common silent failure modes.
 * @param {string} query
 */
export function lintQuery(query) {
  const input = String(query || '').trim();
  const errors = [];
  const warnings = [];

  if (!input) {
    return { valid: true, errors, warnings };
  }

  // 1. Unbalanced quotes
  const unescapedQuotes = (input.match(/(?<!\\)"/g) || []).length;
  if (unescapedQuotes % 2 !== 0) {
    errors.push({ code: 'UNCLOSED_QUOTE', message: 'Query contains an unclosed double quote (").' });
  }

  // 2. Unbalanced parentheses
  let depth = 0;
  for (const ch of input) {
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    if (depth < 0) {
      errors.push({ code: 'UNBALANCED_PARENS', message: 'Closing parenthesis ")" appears before matching "(".' });
      break;
    }
  }
  if (depth > 0) {
    errors.push({ code: 'UNBALANCED_PARENS', message: `Unclosed "(" detected (${depth} missing closing parenthesis).` });
  }

  // 3. Space after operator colon (classic AO3 silent failure: "otp: true" or "words: >50000")
  const spaceAfterColon = input.match(/\b([a-z_]+):\s+(true|false|[<>]?\d+|"[^"]+")/gi);
  if (spaceAfterColon) {
    for (const hit of spaceAfterColon) {
      errors.push({
        code: 'SPACE_AFTER_COLON',
        snippet: hit,
        message: `Remove the space after ":" in "${hit}" (AO3 requires "${hit.replace(/:\s+/, ':')}").`,
      });
    }
  }

  // 4. Lowercase boolean "or" inside parentheses or between quoted tags
  const strippedQuotes = input.replace(/"[^"]*"/g, '""');
  if (/\bor\b/.test(strippedQuotes)) {
    warnings.push({
      code: 'LOWERCASE_OR',
      message: 'Found lowercase "or" outside quotes. AO3 boolean disjunction requires uppercase "OR".',
    });
  }

  // 5. Inspect parsed operator clauses for unknown operators and contradictions
  const parsed = parseQuery(input);
  let hasOneShot = false;
  let hasMultiChapter = false;

  for (const clause of parsed.clauses) {
    if (clause.type !== 'operator') continue;
    if (!KNOWN_OPERATORS.has(clause.operator)) {
      const suggestion = OPERATOR_TYPO_SUGGESTIONS[clause.operator];
      errors.push({
        code: 'UNKNOWN_OPERATOR',
        operator: clause.operator,
        suggestion: suggestion || null,
        message: suggestion
          ? `Unknown AO3 operator "${clause.operator}:". Did you mean "${suggestion}:"?`
          : `Unrecognized AO3 search operator "${clause.operator}:".`,
      });
    }
    if (clause.operator === 'expected_number_of_chapters' && clause.value === '1') {
      if (clause.negated) hasMultiChapter = true;
      else hasOneShot = true;
    }
  }

  if (hasOneShot && hasMultiChapter) {
    errors.push({
      code: 'CONFLICTING_CHAPTERS',
      message: 'Query requires both expected_number_of_chapters:1 (one-shot) and -expected_number_of_chapters:1 (multi-chapter).',
    });
  }

  if (parsed.spec.words && typeof parsed.spec.words === 'object') {
    const { min, max } = parsed.spec.words;
    if (typeof min === 'number' && typeof max === 'number' && min > max) {
      errors.push({
        code: 'INVALID_WORD_RANGE',
        message: `Minimum words (${min}) is greater than maximum words (${max}).`,
      });
    }
  }

  // 6. Warn on suspicious unquoted multi-word exclusion pattern like "-slow burn"
  const rawTokens = tokenizeQuery(input);
  for (let i = 0; i < rawTokens.length - 1; i += 1) {
    const cur = rawTokens[i];
    const next = rawTokens[i + 1];
    if (
      cur.startsWith('-') &&
      !cur.includes(':') &&
      !cur.includes('"') &&
      !next.startsWith('-') &&
      !next.includes(':') &&
      !next.startsWith('(') &&
      !next.startsWith('"') &&
      next !== 'OR' &&
      next !== 'AND'
    ) {
      warnings.push({
        code: 'POSSIBLE_UNQUOTED_EXCLUDE',
        snippet: `${cur} ${next}`,
        message: `"${cur} ${next}" excludes "${cur.slice(1)}" and requires "${next}". Wrap multi-word exclusions in quotes: -${'"'}${cur.slice(1)} ${next}${'"'}.`,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    parsed,
  };
}
