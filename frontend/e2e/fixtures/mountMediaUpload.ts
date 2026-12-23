import type { Page } from '@playwright/test'
import { build, type Plugin } from 'vite'

let bundle: Promise<{ css: string; script: string }> | undefined

// `src/i18n` awaits its initialisation at the top level, which a script bundle cannot hold:
// `client.ts` and `media.ts` get the fixture's own i18n instance in its place.
const fixtureI18n: Plugin = {
  name: 'fixture-i18n',
  enforce: 'pre',
  resolveId(source) {
    if (/(^|\/)i18n$/.test(source)) {
      return decodeURIComponent(
        new URL('./fixtureI18n.ts', import.meta.url).pathname,
      )
    }
  },
}

async function buildMediaUpload() {
  const result = await build({
    configFile: false,
    plugins: [fixtureI18n],
    root: decodeURIComponent(new URL('../../', import.meta.url).pathname),
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      write: false,
      lib: {
        entry: decodeURIComponent(
          new URL('./mediaUpload.tsx', import.meta.url).pathname,
        ),
        name: 'MediaUploadFixture',
        formats: ['iife'],
      },
    },
  })
  const files = [result].flat().flatMap((output) => {
    if ('output' in output) return output.output
    throw new Error('Expected a built media upload fixture')
  })
  const styles = files.find(
    (file) => file.type === 'asset' && file.fileName.endsWith('.css'),
  )
  const script = files.find((file) => file.type === 'chunk')
  if (!script) throw new Error('Expected media upload fixture JavaScript')
  return {
    css: styles?.type === 'asset' ? styles.source.toString() : '',
    script: script.code,
  }
}

export async function mountMediaUpload(
  page: Page,
  {
    lang = 'en',
    served = false,
  }: {
    lang?: 'en' | 'ru'
    // Served from the stack's origin (the request is answered by a route), so the page can
    // make same-origin requests such as the limits request; `setContent` gives `about:blank`.
    served?: boolean
  } = {},
) {
  bundle ??= buildMediaUpload()
  const { css, script } = await bundle
  const html = `<!doctype html>
    <html lang="${lang}">
      <head><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
      <body><div id="fixture"></div></body>
    </html>`
  if (served) {
    await page.route('**/media-upload-fixture', (route) =>
      route.fulfill({ contentType: 'text/html', body: html }),
    )
    await page.goto('/media-upload-fixture')
  } else {
    await page.setContent(html)
  }
  if (css) await page.addStyleTag({ content: css })
  await page.addScriptTag({ content: script })
}
