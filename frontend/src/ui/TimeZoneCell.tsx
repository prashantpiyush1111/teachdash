import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { zoneLines, zoneOf } from '../zoneText'
import styles from './TimeZoneCell.module.css'

// Lets an id wrap after a "/", between its parts. A `<wbr>` adds no text.
function breakable(id: string) {
  return id.split(/(?<=\/)/).map((part, index) => (
    <Fragment key={index}>
      {index > 0 ? <wbr /> : null}
      {part}
    </Fragment>
  ))
}

// The time zone of a table row: the name with the current offset, and the IANA id as a
// second line under it (web-client R2).
export function TimeZoneCell({ id }: { id: string }) {
  const { i18n } = useTranslation()
  const [first, second] = zoneLines(zoneOf(id, i18n.language))
  return (
    <>
      <div className={styles.name}>{first === id ? breakable(id) : first}</div>
      {second ? <div className={styles.id}>{breakable(second)}</div> : null}
    </>
  )
}
