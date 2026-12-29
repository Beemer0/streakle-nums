import { defineConfig } from 'vite'
import { configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // React and the router, which only change with a dependency update, in
        // a file of their own: a deploy that touches app code leaves its hash,
        // and so every returning player's cached copy, alone. Not everything in
        // node_modules: Supabase stays out of the first load (supabaseLoader.js).
        codeSplitting: {
          groups: [{
            name: 'vendor',
            test: /[\\/]node_modules[\\/](?:react|react-dom|scheduler|react-router|react-router-dom)[\\/]/,
          }],
        },
      },
    },
  },
  test: {
    // .claude holds session worktrees: whole copies of the repo and its tests.
    exclude: [...configDefaults.exclude, '.claude/**', 'dist/**'],
    setupFiles: ['./src/test-setup.js'],
    // Named, because Vitest gives an AI coding agent a reporter that hides what
    // passing tests print, and stderr has to stay clean whoever runs it.
    reporters: ['default'],
    // The slowest DOM tests take ~2 s on a desktop; the 5 s default timed them
    // out on a busy machine, and the deploy gate runs on Vercel's builders.
    testTimeout: 15000,
    // Every core: the default (cores - 1) ran Vercel's 2-core builder on one.
    maxWorkers: '100%',
    // npm run test:coverage (the deploy gate runs it). The thresholds sit
    // about a point under the 95.03 / 90.02 / 95.22 / 97.33 % measured on
    // 2026-12-29: raise them as tests land; never lower them to get a deploy
    // through.
    // Per-file report: npm run test:coverage -- --coverage.reporter=html
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/**/*.test.{js,jsx}', 'src/main.jsx', 'src/test-setup.js', 'src/octagon/fixtures/**'],
      reporter: ['text-summary'],
      thresholds: { statements: 94, branches: 89, functions: 94, lines: 96.5 },
    },
  },
})
