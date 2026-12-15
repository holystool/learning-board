import { useEffect, useState } from 'react'

type Theme = 'light' | 'dark'
const KEY = 'learning-board-theme'
/** 改名前的旧 key：只读，用于迁移老用户已保存的主题偏好 */
const LEGACY_KEY = 'learning-system-theme'

function getInitial(): Theme {
  const saved = (localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY)) as Theme | null
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(getInitial)

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') root.classList.add('dark')
    else root.classList.remove('dark')
    localStorage.setItem(KEY, theme)
  }, [theme])

  const toggle = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
  return { theme, toggle }
}
