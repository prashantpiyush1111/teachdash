import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { passwordHints, type PasswordProblem } from '../passwordRules'

const DELAY_MS = 1000

type Hints = ReturnType<typeof passwordHints>

// The password hints that are new since the last announcement, 1 second after the last edit,
// as the text of a `LiveStatus`. A submit that moves the focus to a field that shows a hint
// calls `beforeFocus` with it: the field's description then reads the hint.
export function useHintAnnouncement(password: string, repeat: string) {
  const { t, i18n } = useTranslation()
  const { language } = i18n
  const hints = passwordHints(password, repeat)
  const { password: passwordHint, repeat: repeatHint } = hints
  const [announced, setAnnounced] = useState<{
    keys: PasswordProblem[]
    language: string
  }>({ keys: [], language })
  const heard = useRef<Hints>({})
  const heardLanguage = useRef(language)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // A gone hint, and another UI language, empty the text in the same render, silently.
  if (
    announced.language !== language ||
    announced.keys.some((key) => key !== passwordHint && key !== repeatHint)
  ) {
    setAnnounced({ keys: [], language })
  }

  useEffect(() => {
    const current: Hints = { password: passwordHint, repeat: repeatHint }
    if (heardLanguage.current !== language) {
      heardLanguage.current = language
      heard.current = current
      return
    }
    // A gone hint is forgotten, so it is announced again if it comes back.
    if (heard.current.password !== passwordHint) {
      heard.current.password = undefined
    }
    if (heard.current.repeat !== repeatHint) {
      heard.current.repeat = undefined
    }
    timer.current = setTimeout(() => {
      const keys = [
        heard.current.password ? undefined : passwordHint,
        heard.current.repeat ? undefined : repeatHint,
      ].filter((key) => key !== undefined)
      if (keys.length > 0) {
        heard.current = current
        setAnnounced({ keys, language })
      }
    }, DELAY_MS)
    return () => clearTimeout(timer.current)
  }, [password, repeat, passwordHint, repeatHint, language])

  // Returns `field`. A field that is already focused says nothing, so the timer runs on.
  function beforeFocus(field: HTMLElement | null) {
    if (field !== document.activeElement) {
      clearTimeout(timer.current)
      heard.current = hints
    }
    return field
  }

  return {
    announcement: announced.keys.map((key) => t(key)).join(' '),
    beforeFocus,
  }
}
