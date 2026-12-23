import type { Page } from '@playwright/test'
import { build } from 'vite'

let bundle: Promise<string> | undefined

async function buildMediaUpload() {
  const result = await build({
    configFile: false,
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
  const script = files.find((file) => file.type === 'chunk')
  if (!script) throw new Error('Expected media upload fixture JavaScript')
  return script.code
}

export async function mountMediaUpload(
  page: Page,
  { lang = 'en' }: { lang?: 'en' | 'ru' } = {},
) {
  bundle ??= buildMediaUpload()
  const script = await bundle
  await page.setContent(`<!doctype html>
    <html lang="${lang}">
      <head><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
      <body><div id="fixture"></div></body>
    </html>`)
  await page.addScriptTag({ content: script })
}
