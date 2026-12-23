import {
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { ApiError, errorMessage } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { cabinetPath } from '../auth/guards'
import { readToken } from '../auth/linkToken'
import { passwordHints, passwordProblem } from '../passwordRules'
import { Button } from '../ui/Button'
import { ErrorWithRetry } from '../ui/ErrorWithRetry'
import { Form } from '../ui/Form'
import { LiveStatus } from '../ui/LiveStatus'
import { Page } from '../ui/Page'
import { PasswordInput } from '../ui/PasswordInput'
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { Title } from '../ui/Title'
import { useFieldErrors } from '../ui/useFieldErrors'
import { useHintAnnouncement } from '../ui/useHintAnnouncement'
import { missingFields } from '../userRules'

// The fragment is removed in a layout effect, after `readToken` has read it in the initialiser.
function removeFragment() {
  if (window.location.hash) {
    window.history.replaceState(
      window.history.state,
      '',
      window.location.pathname + window.location.search,
    )
  }
}

export function SetPasswordPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { state, setPasswordWithLink, retry } = useAuth()
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [token] = useState(readToken)
  useLayoutEffect(removeFragment, [])
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)
  const inFlight = useRef(false)
  const passwordInput = useRef<HTMLInputElement>(null)
  const confirmInput = useRef<HTMLInputElement>(null)
  // `token` comes from the link, not from a field: an error on it stays form-level.
  const fieldErrors = useFieldErrors([
    { key: 'password', backend: 'password', ref: passwordInput },
    // The server never names it: it holds the empty repeat field's message.
    { key: 'confirm', backend: 'confirm', ref: confirmInput },
  ])
  const { errors } = fieldErrors

  const hints = passwordHints(password, confirm)
  const announcer = useHintAnnouncement(password, confirm)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (token === undefined || inFlight.current) {
      return
    }
    setError(undefined)
    fieldErrors.clearAll()
    const missing = missingFields({ password, confirm }, t)
    // The first field from the top with a message or a hint.
    const first = (['password', 'confirm'] as const).find(
      (key) =>
        missing[key] !== undefined ||
        hints[key === 'confirm' ? 'repeat' : key] !== undefined,
    )
    if (first !== undefined || passwordProblem(password, confirm)) {
      const focused = first ?? (hints.password ? 'password' : 'confirm')
      // A hint is the message: focusing its field makes assistive technology read it.
      if (focused === 'password' && hints.password) {
        announcer.beforeFocus(passwordInput.current)
      } else if (focused === 'confirm' && hints.repeat) {
        announcer.beforeFocus(confirmInput.current)
      }
      fieldErrors.show(missing, focused)
      return
    }
    fieldErrors.rememberFocus(event.currentTarget)
    inFlight.current = true
    setSubmitting(true)
    try {
      const user = await setPasswordWithLink(token, password)
      void navigate(cabinetPath[user.role], { replace: true })
    } catch (failure) {
      if (failure instanceof ApiError && fieldErrors.place(failure)) {
        return
      }
      setError(errorMessage(failure, t))
    } finally {
      fieldErrors.endRequest()
      inFlight.current = false
      setSubmitting(false)
    }
  }

  // "Try again" gives way to "Loading…": the heading takes focus.
  function retrySession() {
    titleRef.current?.focus()
    retry()
  }

  // The form waits for the current-user check: the submit needs the CSRF cookie that its
  // answer sets. The page stays mounted, as the token is only in its state.
  function body(): ReactNode {
    if (token === undefined) {
      return (
        <StatusMessage tone="danger">
          {t('setPassword.incompleteLink')}
        </StatusMessage>
      )
    }
    if (state.status === 'loading') {
      return <Text>{t('ui.loading')}</Text>
    }
    if (state.status === 'error') {
      return (
        <ErrorWithRetry message={t('startup.error')} onRetry={retrySession} />
      )
    }
    return (
      <Form onSubmit={(event) => void onSubmit(event)}>
        <PasswordInput
          label={t('setPassword.password')}
          autoComplete="new-password"
          required
          disabled={submitting}
          inputRef={passwordInput}
          error={
            (hints.password ? t(hints.password) : undefined) ?? errors.password
          }
          value={password}
          onChange={(value) => {
            setPassword(value)
            setError(undefined)
            fieldErrors.clear('password')
          }}
        />
        <PasswordInput
          label={t('setPassword.confirm')}
          autoComplete="new-password"
          required
          disabled={submitting}
          inputRef={confirmInput}
          error={hints.repeat ? t(hints.repeat) : errors.confirm}
          value={confirm}
          onChange={(value) => {
            setConfirm(value)
            setError(undefined)
            fieldErrors.clear('confirm')
          }}
        />
        <LiveStatus message={announcer.announcement} />
        {error ? <StatusMessage tone="danger">{error}</StatusMessage> : null}
        <Button
          type="submit"
          busy={submitting}
          busyLabel={t('setPassword.submitting')}
          fullWidth
        >
          {t('setPassword.submit')}
        </Button>
      </Form>
    )
  }

  return (
    <Page layout="form">
      <Title tabIndex={-1} ref={titleRef}>
        {t('setPassword.title')}
      </Title>
      {body()}
    </Page>
  )
}
