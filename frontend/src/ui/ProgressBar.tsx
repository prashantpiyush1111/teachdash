import styles from './ProgressBar.module.css'

// A native `<progress>` (implicit `role="progressbar"`) of 0 to 100. A determinate bar only: no
// indeterminate animation, so reduced motion needs no special case.
export function ProgressBar({
  value,
  label,
}: {
  value: number
  label: string
}) {
  return (
    <progress
      className={styles.bar}
      value={value}
      max={100}
      aria-label={label}
    />
  )
}
