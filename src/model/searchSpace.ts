/** Number of possible seating plans, k^n, computed exactly with BigInt. */
export function searchSpaceSize(k: number, n: number): bigint {
  return BigInt(k) ** BigInt(n)
}

/**
 * Formats a big count for a locale: grouped digits when short ("1,024" / "1.024"),
 * scientific notation when long ("1.22 × 10^19" / "1,22 × 10^19").
 */
export function formatBigCount(value: bigint, locale = 'en-US', maxDigits = 12): string {
  const digits = value.toString()
  if (digits.length <= maxDigits) {
    return new Intl.NumberFormat(locale, { useGrouping: 'always' }).format(value)
  }
  const exponent = digits.length - 1
  // Round to 3 significant digits.
  let mantissa = Math.round(Number(digits.slice(0, 4)) / 10) / 100
  let shownExponent = exponent
  if (mantissa >= 10) {
    mantissa /= 10
    shownExponent++
  }
  const mantissaText = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    mantissa,
  )
  return `${mantissaText} × 10^${shownExponent}`
}
