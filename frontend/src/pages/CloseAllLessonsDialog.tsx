import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../ui/Button'
import { Dialog, DialogActions } from '../ui/Dialog'
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { useRefocusAfterError, useSubmit } from './useSubmit'

// The confirmation before every lesson of a student is closed: the safe choice comes first
// and has the first focus. `onConfirm` resolves when the page has shown the outcome (the
// dialog stays locked until then) and rejects when the call failed, which is the banner here.
export function CloseAllLessonsDialog({
  name,
  opener,
  onCancel,
  onConfirm,
}: {
  name: string
  opener: HTMLElement
  onCancel: () => void
  onConfirm: () => Promise<void>
}) {
  const { t } = useTranslation()
  const keep = useRef<HTMLButtonElement>(null)
  const confirm = useRef<HTMLButtonElement>(null)
  const { error, submitting, inFlight, run } = useSubmit()
  // The pressed button leaves focus when it is disabled; bring it back after a failure.
  useRefocusAfterError(confirm, error, submitting)

  return (
    <Dialog
      title={t('lessonAccess.closeAll.title', { name })}
      returnFocusTo={opener}
      initialFocus={keep}
      onCancel={() => {
        if (!inFlight.current) {
          onCancel()
        }
      }}
      onClose={onCancel}
      busy={submitting}
    >
      <Text>{t('lessonAccess.closeAll.body')}</Text>
      {error ? <StatusMessage tone="danger">{error}</StatusMessage> : null}
      <DialogActions>
        <Button
          ref={keep}
          variant="secondary"
          disabled={submitting}
          onClick={onCancel}
        >
          {t('lessonAccess.closeAll.keep')}
        </Button>
        <Button
          ref={confirm}
          variant="danger"
          busy={submitting}
          busyLabel={t('lessonAccess.closeAll.confirming')}
          onClick={() => void run(onConfirm, () => false)}
        >
          {t('lessonAccess.closeAll.confirm')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
