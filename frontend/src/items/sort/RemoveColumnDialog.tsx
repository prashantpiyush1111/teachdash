import { useRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../ui/Button'
import { Dialog, DialogActions } from '../../ui/Dialog'
import { Text } from '../../ui/Text'

// "Remove column n?" (web-item-sort R2): asked before a column, its title and its words go.
// "Keep column" comes first and takes focus, the danger "Remove column" second. "Keep column",
// Escape and the close button call `onCancel`, and the dialog gives the focus back to `opener`,
// the button that opened it. Nothing is sent: the Editor removes the column itself on
// `onConfirm`. When the opener is gone or disabled by then (a resync shrank the list),
// `fallbackFocus` gets the focus, so it never falls to the page. The fifth copy of the remove
// dialog of the test, numeric, true-false and reorder editors, with its own body (D6); #753
// extracts them.
export function RemoveColumnDialog({
  number,
  opener,
  fallbackFocus,
  onCancel,
  onConfirm,
}: {
  number: string
  opener: HTMLElement | null
  fallbackFocus: RefObject<HTMLElement | null>
  onCancel: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation()
  const keep = useRef<HTMLButtonElement>(null)
  return (
    <Dialog
      title={t('items.sort.removeDialog.title', { number })}
      returnFocusTo={opener}
      fallbackFocus={fallbackFocus}
      initialFocus={keep}
      onCancel={onCancel}
      onClose={onCancel}
    >
      <Text>{t('items.sort.removeDialog.body', { number })}</Text>
      <DialogActions>
        <Button ref={keep} variant="secondary" onClick={onCancel}>
          {t('items.sort.removeDialog.cancel')}
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          {t('items.sort.removeDialog.confirm')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
