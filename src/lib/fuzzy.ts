/**
 * Lightweight fuzzy search helpers.
 *
 * Matches a multi-word query against one or more text fields. Every query
 * token must match somewhere (in any field) for a record to be included.
 * Supports prefix, substring and subsequence matching plus a small typo
 * tolerance for tokens of 3+ characters. Returns a score where higher is
 * better, or null when the record does not match.
 */

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9.+&\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function editDistance(a: string, b: string): number {
  const m = a.length
  const n = b.length
  if (m === 0) return n
  if (n === 0) return m

  let prev = Array.from({ length: n + 1 }, (_, i) => i)
  for (let i = 1; i <= m; i += 1) {
    const curr = [i]
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
    }
    prev = curr
  }
  return prev[n]
}

/** True when every character of `query` appears in `text` in order. */
function isSubsequence(query: string, text: string): boolean {
  let qi = 0
  for (let ti = 0; ti < text.length && qi < query.length; ti += 1) {
    if (text[ti] === query[qi]) qi += 1
  }
  return qi === query.length
}

/** Best score for a single token against a list of words, or null. */
function scoreTokenAgainstWord(token: string, word: string): number | null {
  if (!word) return null
  if (word === token) return 100
  if (word.startsWith(token)) return 80 - Math.min(word.length - token.length, 10)

  const idx = word.indexOf(token)
  if (idx !== -1) return 60 - Math.min(idx, 10)

  if (token.length >= 3) {
    const limit = token.length <= 4 ? 1 : 2
    if (Math.abs(word.length - token.length) <= limit && editDistance(token, word) <= limit) {
      return 45
    }
  }

  if (token.length >= 2 && isSubsequence(token, word)) {
    return 25 + Math.round((token.length / word.length) * 10)
  }

  return null
}

/**
 * Fuzzy-match a query against a record's searchable text.
 * Returns a score (higher = better match) or null when it does not match.
 */
export function fuzzyScore(query: string, fields: string[]): number | null {
  const q = normalize(query)
  if (!q) return 0

  const tokens = q.split(' ').filter(Boolean)
  if (tokens.length === 0) return 0

  const words = normalize(fields.filter(Boolean).join(' '))
    .split(' ')
    .filter(Boolean)

  let total = 0

  for (const token of tokens) {
    let best: number | null = null
    for (const word of words) {
      const score = scoreTokenAgainstWord(token, word)
      if (score !== null && (best === null || score > best)) best = score
    }
    if (best === null) return null
    total += best
  }

  // Prefer shorter fields / tighter matches slightly.
  return total / tokens.length
}
