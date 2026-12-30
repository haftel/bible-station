const normalizeWord = (word) =>
  String(word || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

/**
 * Word-level LCS diff between baseText and compareText.
 * Returns [{ text: string, isDifferent: boolean }] for compareText.
 */
export const diffVerseWords = (baseText, compareText) => {
  const baseWords = String(baseText || '').trim().split(/\s+/).filter(Boolean)
  const cmpWords = String(compareText || '').trim().split(/\s+/).filter(Boolean)
  if (cmpWords.length === 0) return []
  if (baseWords.length === 0) {
    return cmpWords.map((w) => ({ text: w, isDifferent: true }))
  }

  const a = baseWords.map(normalizeWord)
  const b = cmpWords.map(normalizeWord)
  const n = a.length
  const m = b.length

  // DP table for LCS length
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] && a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1]
      }
    }
  }

  const matchedCmp = new Uint8Array(m)
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] && a[i] === b[j]) {
      matchedCmp[j] = 1
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++
    } else {
      j++
    }
  }

  return cmpWords.map((text, idx) => ({
    text,
    isDifferent: matchedCmp[idx] === 0
  }))
}
