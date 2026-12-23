import type { TFunction } from 'i18next'

// The user fields, named as the backend names them.
export const USER_FIELDS = {
  name: { key: 'name', backend: 'name' },
  email: { key: 'email', backend: 'email' },
  timeZone: { key: 'timeZone', backend: 'timeZone' },
  nativeLanguage: { key: 'nativeLanguage', backend: 'nativeLanguage' },
} as const

// Free text is empty when blank; a password or a select only when nothing was entered or chosen.
const TEXT_FIELDS: readonly string[] = [
  USER_FIELDS.name.key,
  USER_FIELDS.email.key,
]

// The required message for every empty value, all at once; an absent key is not checked.
export function missingFields<K extends string>(
  values: Partial<Record<K, string>>,
  t: TFunction,
): Partial<Record<K, string>> {
  const missing: Partial<Record<K, string>> = {}
  for (const [key, value] of Object.entries(values) as [K, string][]) {
    if ((TEXT_FIELDS.includes(key) ? value.trim() : value) === '') {
      missing[key] = t(
        key === 'nativeLanguage'
          ? 'languages.required'
          : 'fieldErrors.REQUIRED',
      )
    }
  }
  return missing
}
