import { motion } from 'framer-motion'
import { useNavigate, useLocation } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import type { Theme } from '../hooks/useTheme'
import AccountMenu from './AccountMenu'
import { translations, type Lang } from '../i18n/translations'
import { displaySettingsStrings } from '../i18n/displaySettings'

interface SidebarProps {
  theme: Theme
  onToggleTheme: () => void
  lang: Lang
  onSetLang: (l: Lang) => void
  onOpenSettings: (anchor: HTMLElement) => void
  /** Whether the settings menu is currently open (for aria-expanded). */
  settingsOpen?: boolean
  session: Session | null
}

export default function Sidebar({ theme, onToggleTheme, lang, onSetLang, onOpenSettings, settingsOpen = false, session }: SidebarProps) {
  const isDark = theme === 'dark'
  const tr = translations[lang]
  const navigate = useNavigate()
  const location = useLocation()

  const isHome = location.pathname === '/'
  const isVoicePlayground = location.pathname === '/voice-playground'
  const isBoard = location.pathname === '/board'
  const isAgents = location.pathname === '/agents'
  const isSettings = location.pathname.startsWith('/settings')
  const menuText = displaySettingsStrings[lang].menu

  return (
    <motion.nav
      className="sidebar"
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
    >
      <div className="sidebar-logo">
        {session
          ? <AccountMenu session={session} />
          : <><span className="logo-mark">◈</span><span className="logo-text">ECHO</span></>}
      </div>

      <div className="lang-switcher">
        <button
          className={`lang-seg ${lang === 'nl' ? 'lang-seg--active' : ''}`}
          onClick={() => onSetLang('nl')}
          title="Nederlands"
        >
          NL
        </button>
        <button
          className={`lang-seg ${lang === 'en' ? 'lang-seg--active' : ''}`}
          onClick={() => onSetLang('en')}
          title="English"
        >
          EN
        </button>
      </div>

      <button
        className="theme-toggle"
        onClick={onToggleTheme}
        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        <span className="theme-toggle-icon">{isDark ? '○' : '◑'}</span>
        <span className="theme-toggle-label">{isDark ? tr.light : tr.dark}</span>
      </button>

      <div className="sidebar-nav">
        <button
          className={`nav-item ${isHome ? 'active' : ''}`}
          title={tr.home}
          onClick={() => navigate('/')}
        >
          <span className="nav-icon">⬡</span>
          <span className="nav-label">{tr.home}</span>
          {isHome && (
            <motion.span
              className="nav-indicator"
              layoutId="nav-indicator"
              transition={{ type: 'spring', stiffness: 400, damping: 35 }}
            />
          )}
        </button>

        <button
          className={`nav-item ${isBoard ? 'active' : ''}`}
          title="Kanban board"
          onClick={() => navigate('/board')}
        >
          <span className="nav-icon">▦</span>
          <span className="nav-label">Board</span>
          {isBoard && (
            <motion.span
              className="nav-indicator"
              layoutId="nav-indicator"
              transition={{ type: 'spring', stiffness: 400, damping: 35 }}
            />
          )}
        </button>

        <button
          className={`nav-item ${isAgents ? 'active' : ''}`}
          title="AI-agents"
          onClick={() => navigate('/agents')}
        >
          <span className="nav-icon">✦</span>
          <span className="nav-label">Agents</span>
          {isAgents && (
            <motion.span
              className="nav-indicator"
              layoutId="nav-indicator"
              transition={{ type: 'spring', stiffness: 400, damping: 35 }}
            />
          )}
        </button>

        <button
          className={`nav-item ${isVoicePlayground ? 'active' : ''}`}
          title="Voice Playground"
          onClick={() => navigate('/voice-playground')}
        >
          <span className="nav-icon">◎</span>
          <span className="nav-label">Voice</span>
          {isVoicePlayground && (
            <motion.span
              className="nav-indicator"
              layoutId="nav-indicator"
              transition={{ type: 'spring', stiffness: 400, damping: 35 }}
            />
          )}
        </button>
      </div>

      <button
        className={`sidebar-settings${isSettings ? ' sidebar-settings--active' : ''}`}
        type="button"
        aria-label={menuText.open}
        title={menuText.title}
        aria-haspopup="menu"
        aria-expanded={settingsOpen}
        onClick={(event) => onOpenSettings(event.currentTarget)}
      >
        <span aria-hidden="true">⚙</span>
      </button>

      <div className="sidebar-echo-status">
        <span className="echo-status-dot" />
        <span className="echo-status-label">ECHO</span>
        <span className="echo-status-sub">Online</span>
      </div>
    </motion.nav>
  )
}
