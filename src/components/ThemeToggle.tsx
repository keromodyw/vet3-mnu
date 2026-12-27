import { Moon, Sun } from 'lucide-react'

// same shape as the toggle in el-dof3a-events
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const toggle = () => {
    const dark = document.documentElement.classList.toggle('dark')
    try { localStorage.setItem('theme', dark ? 'dark' : 'light') } catch { /* private mode */ }
  }
  return (
    <button onClick={toggle} aria-label="تغيير المظهر" className={`p-2.5 rounded-xl border transition active:scale-95 ${className}`}>
      <Sun className="w-5 h-5 hidden dark:block" />
      <Moon className="w-5 h-5 dark:hidden" />
    </button>
  )
}
