// Runs before every test file (vite.config.js `test.setupFiles`). Tells React
// the tests drive it through act(), so it reports any state update that lands
// outside act() — a test asserting on a half-updated DOM — instead of warning
// that act() itself isn't supported.
globalThis.IS_REACT_ACT_ENVIRONMENT = true

// Storage is blocked unless a test brings its own (vi.stubGlobal). Node 25's
// own localStorage has no methods without --localstorage-file and prints a
// warning when read; older Nodes would give happy-dom's. This is the same
// everywhere.
Object.defineProperty(globalThis, 'localStorage', { value: {}, configurable: true, writable: true })
