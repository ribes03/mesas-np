/** Human-readable duration: "0.05 ms", "340 ms", "2.35 s", "3 min 5 s", with locale-aware numbers. */
export function formatDuration(ms: number, formatNumber: (value: number, fractionDigits?: number) => string): string {
  if (ms < 1000) return `${formatNumber(ms, ms < 10 ? 2 : 0)} ms`
  if (ms < 60_000) return `${formatNumber(ms / 1000, 2)} s`
  const minutes = Math.floor(ms / 60_000)
  return `${minutes} min ${Math.round((ms % 60_000) / 1000)} s`
}
