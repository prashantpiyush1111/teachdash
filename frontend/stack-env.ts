import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Parses `KEY=value` env text the way compose reads a `.env`: an optional leading `export `,
 * a quoted value ends at its closing quote (anything after it, such as a comment, is ignored), an unquoted value drops a trailing ` # comment`.
 */
export function parseEnvText(text: string): Record<string, string> {
  const values: Record<string, string> = {}
  for (const line of text.split(/\r?\n/)) {
    const match =
      /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line)
    if (!match || line.trimStart().startsWith('#')) {
      continue
    }
    const raw = match[2]
    const quoted = /^(["'])(.*?)\1(?:\s.*)?$/.exec(raw)
    values[match[1]] = quoted ? quoted[2] : raw.replace(/\s+#.*$/, '')
  }
  return values
}

/** Reads a `KEY=value` env file; returns nothing when the file is absent. */
export function parseEnvFile(path: string): Record<string, string> {
  return existsSync(path) ? parseEnvText(readFileSync(path, 'utf8')) : {}
}

/** The repo root, found from this file (in `frontend/`), not from the working folder. */
export const repoRoot = resolve(import.meta.dirname, '..')

/** The repo-root `.env`. */
export function parseRootEnv(): Record<string, string> {
  return parseEnvFile(resolve(repoRoot, '.env'))
}

/**
 * A host port the way compose resolves it: the shell, then the root `.env`, then the
 * default. A shell variable that is set, even empty, wins over the root `.env`; an empty value counts as unset. Only the named key is validated.
 */
export function readPort(name: string, fallback: number): number {
  const raw = name in process.env ? process.env[name] : parseRootEnv()[name]
  if (!raw) {
    return fallback
  }
  const port = Number(raw)
  if (!/^\d+$/.test(raw) || port < 1 || port > 65535) {
    throw new Error(`${name} must be an integer from 1 to 65535, got "${raw}"`)
  }
  return port
}
