import type { Page } from '@playwright/test'
import { build, type Plugin } from 'vite'
import { settle } from '../layout'

let bundle: Promise<{ css: string; script: string }> | undefined

// `Rail` imports `src/i18n`, whose top-level await a script bundle cannot hold.
const railI18n: Plugin = {
  name: 'rail-i18n',
  enforce: 'pre',
  resolveId(source) {
    if (/(^|\/)i18n$/.test(source)) {
      return decodeURIComponent(
        new URL('./railI18n.ts', import.meta.url).pathname,
      )
    }
  },
}

async function buildRail() {
  const result = await build({
    configFile: false,
    plugins: [railI18n],
    root: decodeURIComponent(new URL('../../', import.meta.url).pathname),
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      write: false,
      lib: {
        entry: decodeURIComponent(
          new URL('./rail.tsx', import.meta.url).pathname,
        ),
        name: 'RailFixture',
        formats: ['iife'],
      },
    },
  })
  const files = [result].flat().flatMap((output) => {
    if ('output' in output) return output.output
    throw new Error('Expected a built rail fixture')
  })
  const styles = files.find(
    (file) => file.type === 'asset' && file.fileName.endsWith('.css'),
  )
  const script = files.find((file) => file.type === 'chunk')
  if (!styles || styles.type !== 'asset' || !script) {
    throw new Error('Expected rail fixture CSS and JavaScript')
  }
  return { css: styles.source.toString(), script: script.code }
}

// The real `Rail` with five links, on the given route.
export async function mountRail(
  page: Page,
  { lang = 'en', path = '/one' }: { lang?: 'en' | 'ru'; path?: string } = {},
) {
  bundle ??= buildRail()
  const { css, script } = await bundle
  await page.setContent(`<!doctype html>
    <html lang="${lang}">
      <head><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
      <body><div id="fixture" data-path="${path}"></div></body>
    </html>`)
  await page.addStyleTag({ content: css })
  await page.addScriptTag({ content: script })
  await settle(page)
}
