export default function ThemeSwitcher({ theme, onChange }) {
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      className="theme-toggle"
      role="switch"
      aria-label="夜间场景"
      aria-checked={dark}
      onClick={() => onChange(dark ? 'light' : 'dark')}
    >
      <span className="theme-toggle__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="3.6" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
        </svg>
        <svg viewBox="0 0 24 24">
          <path d="M19.8 14.1A8.3 8.3 0 0 1 9.9 4.2a8.2 8.2 0 1 0 9.9 9.9Z" />
        </svg>
      </span>
    </button>
  )
}
