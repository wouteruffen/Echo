import { useCallback, useState } from 'react'
import { Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Clock, { ClockGreeting } from './components/Clock'
import WeatherCard from './components/WeatherCard'
import EchoTerminal from './components/EchoTerminal'
import HueControl from './components/HueControl'
import CalendarOverview from './components/CalendarOverview'
import VoicePlaygroundPage from './pages/VoicePlaygroundPage'
import KanbanPage from './pages/KanbanPage'
import AgentsPage from './pages/AgentsPage'
import { useTheme } from './hooks/useTheme'
import { useLanguage } from './hooks/useLanguage'
import SettingsModal from './components/SettingsModal'
import SettingsMenu, { type SettingsMenuItem } from './components/SettingsMenu'
import { AssistantIcon, DisplayIcon } from './components/SettingsIcons'
import DisplaySettingsPage from './pages/DisplaySettingsPage'
import { useAppearance } from './appearance/useAppearance'
import { displaySettingsStrings } from './i18n/displaySettings'
import AccountMenu from './components/AccountMenu'
import { useSession } from './hooks/useSession'
import './App.css'
import './appearance/appearance.css'

export default function App() {
  const { theme, toggle: toggleTheme } = useTheme()
  const { lang, setLang } = useLanguage()
  const { settings: appearance, save: saveAppearance } = useAppearance()
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const [assistantOpen, setAssistantOpen] = useState(false)
  const session = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const menuText = displaySettingsStrings[lang].menu
  const closeMenu = useCallback(() => setMenuAnchor(null), [])
  const closeAssistant = useCallback(() => setAssistantOpen(false), [])
  const toggleMenu = (anchor: HTMLElement) => setMenuAnchor((current) => (current ? null : anchor))

  // Settings categories. Add new ones here; each opens its own page or panel.
  const settingsItems: SettingsMenuItem[] = [
    {
      id: 'display',
      label: menuText.display.label,
      hint: menuText.display.hint,
      icon: <DisplayIcon />,
      active: location.pathname === '/settings/display',
      onSelect: () => { setMenuAnchor(null); navigate('/settings/display') },
    },
    ...(session ? [{
      id: 'assistant',
      label: menuText.assistant.label,
      hint: menuText.assistant.hint,
      icon: <AssistantIcon />,
      onSelect: () => { setMenuAnchor(null); setAssistantOpen(true) },
    }] : []),
  ]

  return (
    <div className="shell">
      <Sidebar
        theme={theme}
        onToggleTheme={toggleTheme}
        lang={lang}
        onSetLang={setLang}
        onOpenSettings={toggleMenu}
        settingsOpen={menuAnchor !== null}
        session={session}
      />
      {session && <div className="account-mobile"><AccountMenu session={session} /></div>}
      <button className="settings-fab" type="button" aria-label={menuText.open} aria-haspopup="menu" aria-expanded={menuAnchor !== null} onClick={(event) => toggleMenu(event.currentTarget)}>⚙</button>
      {menuAnchor && <SettingsMenu anchor={menuAnchor} title={menuText.title} closeLabel={menuText.close} items={settingsItems} onClose={closeMenu} />}
      {assistantOpen && session && <SettingsModal onClose={closeAssistant} userId={session.user.id} />}
      <main className="main scrollable">
        <Routes>
          <Route path="/" element={
            <div className="dashboard-home">
              <header className="dashboard-header">
                <ClockGreeting lang={lang} />
                <Clock lang={lang} />
              </header>
              <div className="dashboard-content">
                <WeatherCard lang={lang} />
                <CalendarOverview />
                <div className="dashboard-bottom">
                  <EchoTerminal lang={lang} />
                  <HueControl />
                </div>
              </div>
            </div>
          } />
          <Route path="/voice-playground" element={<VoicePlaygroundPage />} />
          <Route path="/board" element={<KanbanPage />} />
          <Route path="/agents" element={<AgentsPage />} />
          <Route path="/settings/display" element={<DisplaySettingsPage lang={lang} saved={appearance} onSave={saveAppearance} appTheme={theme} />} />
        </Routes>
      </main>
    </div>
  )
}
