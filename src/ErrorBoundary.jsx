import { Component } from 'react'

// Catches render-time crashes in any route so a single broken page
// can't white-screen the whole app.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('Render error caught by ErrorBoundary:', error, info)
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <main style={{
        minHeight: '100vh',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        gap: 14, padding: 24, textAlign: 'center', color: 'var(--ink)',
      }}>
        <div style={{
          fontFamily: 'var(--font-display)',
          fontSize: 44, fontWeight: 800, letterSpacing: 5, color: 'var(--ink)', lineHeight: 1,
        }}>
          STREAKLE
        </div>
        {/* The page and its focus are gone: only an alert tells a screen reader. */}
        <div role="alert" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <h1 style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink)', margin: '4px 0 0' }}>
            Something went wrong
          </h1>
          <div style={{ fontSize: 13, color: 'var(--muted)', maxWidth: 320, lineHeight: 1.6 }}>
            This page hit an unexpected error. Reloading usually fixes it.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
          <button type="button"
            onClick={() => window.location.reload()}
            style={{
              background: 'var(--gold)', color: 'var(--bg)', border: 'none',
              borderRadius: 8, padding: '10px 24px',
              fontSize: 14, fontWeight: 700, cursor: 'pointer',
            }}
          >
            Reload
          </button>
          <a
            href="/"
            style={{
              color: 'var(--gold)', border: '1px solid var(--border)',
              borderRadius: 8, padding: '10px 24px',
              fontSize: 14, fontWeight: 700, textDecoration: 'none',
            }}
          >
            Home
          </a>
        </div>
      </main>
    )
  }
}
