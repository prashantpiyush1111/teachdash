import i18next from 'i18next'
import en from '../../src/i18n/en.json'
import ru from '../../src/i18n/ru.json'

// The fixture's own i18n instance, standing in for `src/i18n`: that module awaits its
// initialisation at the top level, which a script bundle cannot hold. `client.ts` and
// `media.ts` import it by that path (see `mountMediaUpload.ts`).
const lng = document.documentElement.lang === 'ru' ? 'ru' : 'en'
const i18n = i18next.createInstance()
void i18n.init({
  lng,
  resources: { en: { translation: en }, ru: { translation: ru } },
})

export default i18n
