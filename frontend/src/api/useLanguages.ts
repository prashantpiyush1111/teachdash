import { useCallback, useEffect, useState } from 'react'
import { listContentLanguages, listLanguages } from './languages'

export type Languages = {
  codes: string[]
  // Stays true while a retry is pending, until it succeeds.
  failed: boolean
  retrying: boolean
  retry: () => void
}

// Loads the list when the form mounts; no cache beyond the component. `contentOnly` keeps
// the languages a course can use.
export function useLanguages(contentOnly = false): Languages {
  const [codes, setCodes] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const load = contentOnly ? listContentLanguages : listLanguages
    load(controller.signal).then(
      (list) => {
        if (!controller.signal.aborted) {
          setCodes(list)
          setFailed(false)
          setRetrying(false)
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setFailed(true)
          setRetrying(false)
        }
      },
    )
    return () => controller.abort()
  }, [attempt, contentOnly])

  const retry = useCallback(() => {
    setRetrying(true)
    setAttempt((value) => value + 1)
  }, [])

  return { codes, failed, retrying, retry }
}
