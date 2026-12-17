/**
 * Compiler for Archive of Our Own (AO3) hidden "Search Within Results" syntax.
 * Reference grammar: Elasticsearch / Lucene query syntax supported by AO3 work search.
 */

function quoteIfNeeded(value) {
  const clean = String(value || '').trim().replace(/^"+|"+$/g, '');
  if (!clean) return '';
  if (/[\s/:()|&-]/.test(clean)) {
    return `"${clean.replace(/"/g, '\\"')}"`;
  }
  return clean;
}

function compileNumericRange(field, range) {
  if (range === undefined || range === null) return [];
  if (typeof range === 'number') {
    return [`${field}:${Math.max(0, Math.round(range))}`];
  }
  const tokens = [];
  const hasMin = typeof range.min === 'number' && !Number.isNaN(range.min);
  const hasMax = typeof range.max === 'number' && !Number.isNaN(range.max);
  const hasExact = typeof range.exact === 'number' && !Number.isNaN(range.exact);

  if (hasExact) {
    return [`${field}:${Math.max(0, Math.round(range.exact))}`];
  }
  if (hasMin && hasMax) {
    tokens.push(`${field}:${Math.round(range.min)}-${Math.round(range.max)}`);
  } else if (hasMin) {
    tokens.push(`${field}:>${Math.round(range.min)}`);
  } else if (hasMax) {
    tokens.push(`${field}:<${Math.round(range.max)}`);
  }
  return tokens;
}

/**
 * Compile a structured query spec into a validated AO3 Search Within Results string.
 * @param {object} spec
 * @returns {string}
 */
export function compileQuery(spec = {}) {
  const parts = [];

  if (spec.otp === true) parts.push('otp:true');
  else if (spec.otp === false) parts.push('otp:false');

  if (spec.oneShot === true) {
    parts.push('expected_number_of_chapters:1');
  } else if (spec.multiChapter === true) {
    parts.push('-expected_number_of_chapters:1');
  }

  if (typeof spec.complete === 'boolean') {
    parts.push(`complete:${spec.complete}`);
  }
  if (typeof spec.crossover === 'boolean') {
    parts.push(`crossover:${spec.crossover}`);
  }
  if (typeof spec.backdate === 'boolean') {
    parts.push(`backdate:${spec.backdate}`);
  }
  if (typeof spec.restricted === 'boolean') {
    parts.push(`restricted:${spec.restricted}`);
  }

  if (spec.language) {
    parts.push(`language_id:${String(spec.language).trim().toLowerCase()}`);
  }

  parts.push(...compileNumericRange('words', spec.words));
  parts.push(...compileNumericRange('kudos_count', spec.kudos));
  parts.push(...compileNumericRange('hits', spec.hits));
  parts.push(...compileNumericRange('comments_count', spec.comments));
  parts.push(...compileNumericRange('bookmarks_count', spec.bookmarks));
  parts.push(...compileNumericRange('expected_number_of_chapters', spec.chapters));

  if (spec.updatedAfter && spec.updatedBefore) {
    parts.push(`revised_at:["${spec.updatedAfter}" TO "${spec.updatedBefore}"]`);
  } else if (spec.updatedAfter) {
    parts.push(`revised_at:>${spec.updatedAfter}`);
  } else if (spec.updatedBefore) {
    parts.push(`revised_at:<${spec.updatedBefore}`);
  }

  if (spec.createdAfter && spec.createdBefore) {
    parts.push(`created_at:["${spec.createdAfter}" TO "${spec.createdBefore}"]`);
  } else if (spec.createdAfter) {
    parts.push(`created_at:>${spec.createdAfter}`);
  } else if (spec.createdBefore) {
    parts.push(`created_at:<${spec.createdBefore}`);
  }

  for (const term of spec.title || []) {
    const q = quoteIfNeeded(term);
    if (q) parts.push(`title:${q}`);
  }
  for (const term of spec.summary || []) {
    const q = quoteIfNeeded(term);
    if (q) parts.push(`summary:${q}`);
  }
  for (const term of spec.excludeSummary || []) {
    const q = quoteIfNeeded(term);
    if (q) parts.push(`-summary:${q}`);
  }
  for (const term of spec.notes || []) {
    const q = quoteIfNeeded(term);
    if (q) parts.push(`notes:${q}`);
  }
  for (const creator of spec.creators || []) {
    const q = quoteIfNeeded(creator);
    if (q) parts.push(`creators:${q}`);
  }
  for (const creator of spec.excludeCreators || []) {
    const q = quoteIfNeeded(creator);
    if (q) parts.push(`-creators:${q}`);
  }

  for (const tag of spec.includeTags || []) {
    const q = quoteIfNeeded(tag);
    if (q) parts.push(q);
  }
  for (const tag of spec.excludeTags || []) {
    const q = quoteIfNeeded(tag);
    if (q) parts.push(`-${q}`);
  }

  for (const group of spec.orGroups || []) {
    if (!Array.isArray(group)) continue;
    const cleaned = group.map(quoteIfNeeded).filter(Boolean);
    if (cleaned.length === 1) {
      parts.push(cleaned[0]);
    } else if (cleaned.length > 1) {
      parts.push(`(${cleaned.join(' OR ')})`);
    }
  }

  if (Array.isArray(spec.filterIds) && spec.filterIds.length > 0) {
    const ids = spec.filterIds
      .map((id) => String(id).replace(/[^0-9]/g, ''))
      .filter(Boolean);
    if (ids.length === 1) {
      parts.push(`filter_ids:${ids[0]}`);
    } else if (ids.length > 1) {
      parts.push(`(${ids.map((id) => `filter_ids:${id}`).join(' OR ')})`);
    }
  }

  return parts.join(' ');
}

/**
 * Extract numeric AO3 tag/filter ID from an AO3 RSS feed URL or filter_ids token.
 * Example: https://archiveofourown.org/tags/12345/feed.atom -> "12345"
 * @param {string} input
 * @returns {string | null}
 */
export function extractTagIdFromUrl(input) {
  const str = String(input || '').trim();
  const feedMatch = str.match(/\/tags\/(\d+)(?:\/feed\.atom|\/works|$)/i);
  if (feedMatch) return feedMatch[1];
  const filterMatch = str.match(/filter_ids:(\d+)/i);
  if (filterMatch) return filterMatch[1];
  if (/^\d+$/.test(str)) return str;
  return null;
}

/**
 * Build a ready-to-open AO3 search URL from a compiled query string.
 * @param {string} query
 * @param {{ tagSlug?: string, sortBy?: string }} [options]
 * @returns {string}
 */
export function buildAo3SearchUrl(query, options = {}) {
  const params = new URLSearchParams();
  if (options.tagSlug) {
    params.set('work_search[search_within_results]', query);
    if (options.sortBy) params.set('work_search[sort_column]', options.sortBy);
    return `https://archiveofourown.org/tags/${encodeURIComponent(options.tagSlug)}/works?${params.toString()}`;
  }
  params.set('work_search[query]', query);
  if (options.sortBy) params.set('work_search[sort_column]', options.sortBy);
  return `https://archiveofourown.org/works/search?${params.toString()}`;
}
