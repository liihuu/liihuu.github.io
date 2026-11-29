export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.content = theme === 'light' ? '#f5f7fc' : '#020208'
  try {
    localStorage.setItem('theme', theme)
  } catch {}
}
