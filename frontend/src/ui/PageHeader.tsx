import type { ReactNode } from 'react'
import styles from './PageHeader.module.css'
import { Title } from './Title'
import { TitleBar, type Back } from './TitleBar'

// The page's title bar: the h1, a muted count beside it and the page action, in one
// wrapping row. The count and the action share a wrapper: full width under the h1 below
// 64rem; from 64rem the rest of the row, or the next line when they do not fit there.
// The count and the title text come from the consumer (no copy here). The h1 is the focus
// target of `AppFrame` after a view change, hence `tabIndex={-1}`.
export function PageHeader({
  title,
  count,
  action,
  reserveAction,
  reserveCount,
  phoneTitleBar,
  back,
}: {
  title: string
  count?: string
  action?: ReactNode
  // Keeps the action's height while it is not there yet (below 64rem it is a row of its own),
  // so below 64rem its arrival moves nothing below the header.
  reserveAction?: boolean
  // Keeps the count's line below 64rem while the count can still come.
  reserveCount?: boolean
  phoneTitleBar?: boolean
  // The phone title bar's back button and parent line; pass it only below 64rem.
  back?: Back
}) {
  const className = phoneTitleBar
    ? `${styles.header} ${styles.withPhoneTitleBar}`
    : styles.header

  return (
    <div className={className}>
      {phoneTitleBar ? (
        <TitleBar title={title} back={back} />
      ) : (
        <Title tabIndex={-1} noMargin>
          {title}
        </Title>
      )}
      {count || action || reserveAction || reserveCount ? (
        <div className={styles.rest}>
          {count ? (
            <span className={styles.count}>{count}</span>
          ) : reserveCount ? (
            <span
              className={`${styles.count} ${styles.countPlaceholder}`}
              aria-hidden="true"
            />
          ) : null}
          {action ? (
            <div className={styles.action}>{action}</div>
          ) : reserveAction ? (
            <div className={`${styles.action} ${styles.reserved}`} />
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
