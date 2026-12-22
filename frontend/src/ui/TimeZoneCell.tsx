import { useTranslation } from 'react-i18next'
import { zoneLines, zoneOf } from '../zoneText'
import styles from './TimeZoneCell.module.css'

// The time zone of a table row: the name with the current offset, and the IANA id as a
// second line under it (web-client R2).
export function TimeZoneCell({ id }: { id: string }) {
  const { i18n } = useTranslation()
  const [first, second] = zoneLines(zoneOf(id, i18n.language))
  return (
    <>
      <div className={styles.name}>{first}</div>
      {second ? <div className={styles.id}>{second}</div> : null}
    </>
  )
}
