import { createRoot } from 'react-dom/client'
import Studio from './Studio'
import { applyTheme } from './themes'

const initialTheme = document.documentElement.dataset.theme
applyTheme(initialTheme)

const rootElement = document.getElementById('root')
const root = rootElement.__reactRoot ?? createRoot(rootElement)
rootElement.__reactRoot = root
root.render(<Studio initialTheme={initialTheme} />)
