// Adapted from priyanshubishtme/x at 08204f0 (Code Trial).
export const WORKER_SOURCE = `
const fmt = (v) => { try { return v === undefined ? 'undefined' : JSON.stringify(v) } catch { return String(v) } }
const equal = (a, b) => fmt(a) === fmt(b)
self.onmessage = (e) => {
  const { code, fn, tests } = e.data
  const logs = []
  const log = (...a) => { if (logs.length < 200) logs.push(a.map((x) => typeof x === 'string' ? x : fmt(x)).join(' ')) }
  const consoleShim = { log, info: log, warn: log, error: log, debug: log }
  let target
  try {
    target = new Function('console', code + '\\n;return typeof ' + fn + ' === "function" ? ' + fn + ' : undefined;')(consoleShim)
  } catch (err) {
    self.postMessage({ error: (err && err.name ? err.name + ': ' : '') + (err && err.message ? err.message : String(err)), logs, results: [] })
    return
  }
  if (typeof target !== 'function') {
    self.postMessage({ error: 'ReferenceError: ' + fn + ' is not defined. Keep the function name from the starter code.', logs, results: [] })
    return
  }
  const results = tests.map((t) => {
    const start = performance.now()
    try {
      const args = JSON.parse(JSON.stringify(t.args))
      const got = target(...args)
      return { id: t.id, pass: equal(got, t.expected), got: fmt(got), ms: performance.now() - start }
    } catch (err) {
      return { id: t.id, pass: false, error: (err && err.name ? err.name + ': ' : '') + (err && err.message ? err.message : String(err)), ms: performance.now() - start }
    }
  })
  self.postMessage({ results, logs })
}
`;
