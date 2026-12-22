import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/** Reads a `KEY=value` env file; returns nothing when the file is absent. */
export function parseEnvFile(path: string): Record<string, string> {
  const values: Record<string, string> = {}
  if (!existsSync(path)) {
    return values
  }
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line)
    if (!match || line.trimStart().startsWith('#')) {
      continue
    }
    values[match[1]] = match[2].replace(/^(["'])(.*)\1$/, '$2')
  }
  return values
}

/** The repo-root `.env`; the tools run from `frontend/`. */
export function parseRootEnv(): Record<string, string> {
  return parseEnvFile(resolve(process.cwd(), '..', '.env'))
}

/**
 * A host port the way compose resolves it: the shell, then the root `.env`, then the
 * default. An empty value counts as unset. Only the named key is validated.
 */
export function readPort(name: string, fallback: number): number {
  const raw = process.env[name] || parseRootEnv()[name]
  if (!raw) {
    return fallback
  }
  const port = Number(raw)
  if (!/^\d+$/.test(raw) || port < 1 || port > 65535) {
    throw new Error(`${name} must be an integer from 1 to 65535, got "${raw}"`)
  }
  return port
}
