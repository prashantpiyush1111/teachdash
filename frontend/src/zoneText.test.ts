import { expect, test } from 'vitest'
import {
  orderedZones,
  zoneHint,
  zoneLabel,
  zoneMatcher,
  zoneOf,
} from './zoneText'

const JANUARY = new Date('2027-01-15T12:00:00Z')

function found(query: string, ids: string[]) {
  const matches = zoneMatcher(query, 'en')
  return ids.filter((id) => matches(zoneOf(id, 'en', JANUARY)))
}

test('[web-client/R2-S6] A zone reads as name, offset and id, its hint as offset and id', () => {
  const moscow = zoneOf('Europe/Moscow', 'en', JANUARY)
  expect(zoneLabel(moscow)).toBe(
    'Moscow Standard Time (UTC+03:00), Europe/Moscow',
  )
  expect(zoneHint(moscow)).toBe('UTC+03:00, Europe/Moscow')
  expect(zoneLabel(zoneOf('Europe/Moscow', 'ru', JANUARY))).toBe(
    'Москва, стандартное время (UTC+03:00), Europe/Moscow',
  )
})

test('[web-client/R2-S13] A name that is only an offset is left out', () => {
  expect(zoneLabel(zoneOf('Etc/GMT+3', 'en', JANUARY))).toBe(
    'UTC-03:00, Etc/GMT+3',
  )
  expect(zoneLabel(zoneOf('UTC', 'ru', JANUARY))).toBe('UTC+00:00, UTC')
})

test('[web-client/R2-S14] A zone Intl rejects is its raw id and comes last', () => {
  const unknown = zoneOf('Mars/Olympus', 'en', JANUARY)
  expect(zoneLabel(unknown)).toBe('Mars/Olympus')
  expect(zoneHint(unknown)).toBe('Mars/Olympus')
  expect(
    orderedZones(
      ['Mars/Olympus', 'Etc/GMT-13', 'Etc/GMT+10'],
      'en',
      JANUARY,
    ).map((zone) => zone.id),
  ).toEqual(['Etc/GMT+10', 'Etc/GMT-13', 'Mars/Olympus'])
})

test('[web-client/R2-S8] Negative offsets come first, the largest first', () => {
  expect(
    orderedZones(
      ['Asia/Tokyo', 'Etc/GMT+3', 'UTC', 'Etc/GMT+10', 'Asia/Kolkata'],
      'en',
      JANUARY,
    ).map((zone) => zone.id),
  ).toEqual(['Etc/GMT+10', 'Etc/GMT+3', 'UTC', 'Asia/Kolkata', 'Asia/Tokyo'])
})

test('[web-client/R2-S9] An offset is found in each way of writing it', () => {
  const ids = [
    'Europe/Moscow',
    'Etc/GMT-13',
    'Asia/Kolkata',
    'America/Sao_Paulo',
  ]
  for (const query of ['+3', '+03', 'utc+3', 'GMT+3', 'UTC+03:00']) {
    expect(found(query, ids), query).toEqual(['Europe/Moscow'])
  }
  for (const query of ['+5:30', '+05:30', 'gmt+5:30', 'utc+05:30']) {
    expect(found(query, ids), query).toEqual(['Asia/Kolkata'])
  }
  for (const query of ['-3', 'gmt-03:00']) {
    expect(found(query, ids), query).toEqual(['America/Sao_Paulo'])
  }
  expect(found('+13', ids)).toEqual(['Etc/GMT-13'])
})

test('[web-client/R2-S9] An underscore of an id reads as a space', () => {
  const ids = ['America/New_York', 'Europe/Moscow']
  expect(found('new york', ids)).toEqual(['America/New_York'])
  expect(found('new_york', ids)).toEqual(['America/New_York'])
  expect(found('   ', ids)).toEqual(ids)
})
