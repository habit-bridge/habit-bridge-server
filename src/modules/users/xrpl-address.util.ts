/**
 * XRPL classic address (r + base58) — MVP 검증.
 */
export function isValidXrplClassicAddress(value: string): boolean {
  return /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(value);
}
