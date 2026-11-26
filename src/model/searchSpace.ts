/** Number of possible seating plans, k^n, computed exactly with BigInt. */
export function searchSpaceSize(k: number, n: number): bigint {
  return BigInt(k) ** BigInt(n)
}

/** Formats a big count: grouped digits when short, scientific notation ("1.21 × 10^28") when long. */
export function formatBigCount(value: bigint, maxDigits = 12): string {
  const digits = value.toString()
  if (digits.length <= maxDigits) return value.toLocaleString('en-US')
  const exponent = digits.length - 1
  // Round to 3 significant digits.
  let mantissa = Math.round(Number(digits.slice(0, 4)) / 10) / 100
  let shownExponent = exponent
  if (mantissa >= 10) {
    mantissa /= 10
    shownExponent++
  }
  return `${mantissa.toFixed(2)} × 10^${shownExponent}`
}
