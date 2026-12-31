const DEFAULT_TIMEOUT_MS = 5000
/** The longest delay that `setTimeout` accepts. It fires a longer one at once. */
const MAX_TIMEOUT_MS = 2 ** 31 - 1

/** Falls back to the default for 0, `NaN` and other values that are not
 *  positive. Rounds up because `AbortSignal.timeout` only takes integers. */
function normalizeTimeout(timeout: number = DEFAULT_TIMEOUT_MS): number {
  return timeout > 0
    ? Math.min(Math.ceil(timeout), MAX_TIMEOUT_MS)
    : DEFAULT_TIMEOUT_MS
}

export { normalizeTimeout }
