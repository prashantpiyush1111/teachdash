import i18n from './fixtureI18n'

// Stands in for `src/i18n` in the rail fixture (see `mountRail.ts`): `Rail` imports
// `setUiLanguage` from it.
export function setUiLanguage(code: string) {
  return i18n.changeLanguage(code)
}

export default i18n
