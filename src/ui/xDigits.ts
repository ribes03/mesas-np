/** Decimals needed to print an x value of the Experiment exactly: 30, 4.5, 4.25. */
export function xDigits(x: number): number {
  return Number.isInteger(x) ? 0 : Number.isInteger(x * 2) ? 1 : 2
}
