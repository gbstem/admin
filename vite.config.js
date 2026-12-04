import { fileURLToPath } from 'node:url'
import adapter from '@sveltejs/adapter-vercel'
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'
import { sveltekit } from '@sveltejs/kit/vite'
import tailwindcss from '@tailwindcss/vite'
import { cspDirectives } from './src/lib/shared/securityHeaders.ts'

/** @type {import('vite').UserConfigFnObject} */
const config = ({ command, isPreview }) => ({
  plugins: [
    sveltekit({
      // The Content-Security-Policy: see src/lib/shared/securityHeaders.ts.
      csp: {
        mode: 'nonce',
        directives: cspDirectives(command === 'serve' && !isPreview),
      },
      // Consult https://kit.svelte.dev/docs/integrations#preprocessors
      // for more information about preprocessors
      preprocess: vitePreprocess(),
      compilerOptions: { runes: true },
      // adapter-auto only supports some environments, see https://kit.svelte.dev/docs/adapter-auto for a list.
      // If your environment is not supported or you settled on a specific environment, switch out the adapter.
      // See https://kit.svelte.dev/docs/adapters for more information about adapters.
      adapter: adapter(),

      version: {
        // Lets a tab notice it is running older code than the server: SvelteKit
        // polls _app/version.json this often and flips `updated.current`, which
        // StaleClientBanner.svelte turns into a reload prompt. `version.name`
        // defaults to a build timestamp, so it changes on every deploy.
        pollInterval: 300000,
      },
    }),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      'bits-ui': fileURLToPath(
        new URL(
          './node_modules/bits-ui/dist/bits/combobox/index.js',
          import.meta.url,
        ),
      ),
    },
  },
  server: { watch: { ignored: ['**/__tests__/**', '**/cypress/**'] } },
})

export default config
