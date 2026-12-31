import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react'

const languages = {
  en: { lang: 'en', zh: false, t: (_, english) => english },
  zh: { lang: 'zh', zh: true, t: chinese => chinese },
}
const Locale = createContext(languages.en)

function languageFromUrl() {
  const lang = new URLSearchParams(location.search).get('lang')
  return /^(zh|zh-cn|zh-hans)$/i.test(lang) ? 'zh' : 'en'
}

export function LocaleProvider({ children }) {
  const [lang, setLang] = useState(languageFromUrl)
  useLayoutEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
  }, [lang])
  useEffect(() => {
    const sync = () => setLang(languageFromUrl())
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  function toggleLanguage() {
    const next = lang === 'zh' ? 'en' : 'zh'
    const url = new URL(location.href)
    url.searchParams.set('lang', next)
    // A standalone file may not allow history edits to its query string.
    try {
      history.replaceState(history.state, '', url)
    } catch (error) {
      if (error.name !== 'SecurityError') throw error
    }
    setLang(next)
  }
  return <Locale.Provider value={{ ...languages[lang], toggleLanguage }}>{children}</Locale.Provider>
}

export function useLocale() {
  return useContext(Locale)
}
