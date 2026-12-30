// Scenes rendered inside the Display Settings preview frames.
//
// Real components are used where they have no side effects (Sidebar, Clock, WeatherCardView,
// EchoWaveform, SettingsMenuPanel). Widgets that talk to Hue, Google Calendar, Gemini or Supabase
// are shown with the same markup and CSS classes as the real components, filled with isolated
// sample data, so previews never control devices, call ECHO or touch real cards.

import type { CSSProperties } from 'react'
import { MemoryRouter } from 'react-router-dom'
import Sidebar from '../Sidebar'
import Clock, { ClockGreeting } from '../Clock'
import { WeatherCardView } from '../WeatherCard'
import EchoWaveform from '../EchoWaveform'
import { SettingsMenuPanel } from '../SettingsMenu'
import { AssistantIcon, DisplayIcon } from '../SettingsIcons'
import { translations, type Lang } from '../../i18n/translations'
import { displaySettingsStrings, type PreviewId } from '../../i18n/displaySettings'
import type { ThemeMode } from '../../appearance/model'
import type { DayWeather, WeatherData, WeatherIconCode } from '../../services/buienradarService'

const noop = () => {}

// ── Sample data ──────────────────────────────────────────────────────────

const pad = (n: number) => String(n).padStart(2, '0')
function dayKey(offset: number): string {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function sampleWeather(lang: Lang): WeatherData {
  const nl = lang === 'nl'
  const days: Array<[WeatherIconCode, number, number, string, string, number, number]> = [
    ['partly-cloudy', 7, 2, 'Half bewolkt', 'Partly cloudy', 20, 40],
    ['rain', 6, 3, 'Zwaar bewolkt en regen', 'Overcast with rain', 85, 10],
    ['overcast', 5, 1, 'Zwaar bewolkt', 'Overcast', 30, 15],
    ['sunny', 4, -2, 'Zonnig', 'Sunny', 5, 75],
    ['snow', 2, -3, 'Lichte sneeuw', 'Light snow', 60, 20],
  ]
  const list: DayWeather[] = days.map(([iconCode, high, low, dNl, dEn, rainChance, sunChance], i) => ({
    dateIso: `${dayKey(i)}T00:00:00`,
    isToday: i === 0,
    iconCode,
    high,
    low,
    description: nl ? dNl : dEn,
    rainChance,
    sunChance,
    current: i === 0 ? 5.4 : null,
    feelTemperature: i === 0 ? 2.1 : null,
    humidity: i === 0 ? 84 : null,
    windSpeed: i === 0 ? 4.2 : null,
    windDirection: i === 0 ? 'ZW' : null,
    forecastWindBft: 3,
    forecastWindDirection: 'ZW',
    rainMmMin: i === 1 ? 2 : 0,
    rainMmMax: i === 1 ? 6 : 0,
  }))
  return {
    stationName: nl ? 'Voorbeeldstation' : 'Sample station',
    lastUpdated: new Date().toISOString(),
    isLive: true,
    days: list,
    outlook: {
      startKey: dayKey(6),
      endKey: dayKey(10),
      text: nl ? 'Wisselvallig met af en toe regen, rond het vriespunt in de nacht.' : 'Changeable with occasional rain, around freezing at night.',
    },
  }
}

type Priority = 'high' | 'medium' | 'low'
interface SampleCard { id: string; title: string; priority: Priority; context?: string; due?: number; done?: boolean }
interface SampleList { id: string; title: string; color?: string; cards: SampleCard[]; history?: number }

const PRIORITY_LABEL: Record<Priority, string> = { high: 'Hoog', medium: 'Normaal', low: 'Laag' }

const SAMPLE_LISTS: SampleList[] = [
  {
    id: 'todo', title: 'Te doen', cards: [
      { id: 'a', title: 'Offerte website afronden', priority: 'high', context: 'Laatste prijzen controleren en de PDF naar de klant sturen.', due: 1 },
      { id: 'b', title: 'Boodschappen voor het weekend', priority: 'low', context: 'Brood, groente, koffie.' },
      { id: 'c', title: 'Tandarts bellen', priority: 'medium', due: 3 },
    ],
  },
  {
    id: 'doing', title: 'Bezig', color: 'teal', cards: [
      { id: 'd', title: 'Presentatie kwartaalcijfers', priority: 'medium', context: 'Grafieken bijwerken met de cijfers van december en een korte samenvatting schrijven.', due: 2 },
      { id: 'e', title: 'Fiets naar de reparateur', priority: 'low' },
    ],
  },
  { id: 'done', title: 'Klaar', cards: [], history: 6 },
]

function shortDate(offset: number): string {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short' }).format(d)
}

// ── Widget replicas (same markup and classes as the live components) ────

function SampleCalendar({ lang }: { lang: Lang }) {
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  const events = lang === 'nl'
    ? [['09:30', 'Stand-up met het team', '09:45'], ['13:00', 'Lunch met Sanne', '14:00'], ['16:30', 'Sporten', '17:30']]
    : [['09:30', 'Team stand-up', '09:45'], ['13:00', 'Lunch with Sanne', '14:00'], ['16:30', 'Workout', '17:30']]
  return (
    <div className="card calendar-card">
      <div className="card-header">
        <span className="card-label">Google Calendar</span>
        <span className="card-tag green">{today}</span>
      </div>
      <div className="cal-events">
        {events.map(([start, title, end]) => (
          <div key={start} className="cal-event">
            <span className="cal-event-time">{start}</span>
            <span className="cal-event-title">{title}</span>
            <span className="cal-event-end">–&thinsp;{end}</span>
          </div>
        ))}
      </div>
      <div className="cal-footer"><button type="button" className="cal-disconnect">Disconnect</button></div>
    </div>
  )
}

function SampleTerminal({ lang }: { lang: Lang }) {
  const tr = translations[lang]
  const nl = lang === 'nl'
  const messages: Array<['user' | 'echo', string, string]> = [
    ['echo', tr.echoReady, '08:58'],
    ['user', nl ? 'Wat staat er vandaag op de planning?' : 'What is on my calendar today?', '09:01'],
    ['echo', nl ? 'Je hebt 3 afspraken vandaag: 09:30 stand-up, 13:00 lunch en 16:30 sporten.' : 'You have 3 events today: 09:30 stand-up, 13:00 lunch and 16:30 workout.', '09:01'],
  ]
  return (
    <div className="card echo-terminal">
      <div className="card-header">
        <span className="card-label">{tr.echoTerminal}</span>
        <div className="echo-header-right">
          <button type="button" className="insight-btn">BRIEF</button>
          <button type="button" className="voice-toggle voice-toggle--active">VOX</button>
          <span className="ai-pulse"><span className="ai-dot" />{tr.ready}</span>
        </div>
      </div>
      <div className="voice-settings-row">
        <select className="voice-select" defaultValue="" aria-label="Voice"><option value="">Auto (fallback)</option></select>
        <button type="button" className="voice-test-btn">Test</button>
      </div>
      <EchoWaveform isSpeaking={false} wordBoundaryCount={0} currentWordLength={0} />
      <div className="terminal-output">
        {messages.map(([role, text, ts], i) => (
          <div key={i} className={`terminal-msg terminal-msg--${role}`}>
            <span className="terminal-prompt">{role === 'user' ? '>' : '~'}</span>
            <div className="terminal-msg-body">
              <span className="terminal-msg-text">{text}</span>
              <span className="terminal-msg-ts">{ts}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="terminal-input-row">
        <span className="terminal-input-prompt">&gt;</span>
        <input className="terminal-input" defaultValue={nl ? 'Zet focusmodus aan' : 'Turn on focus mode'} placeholder={tr.askEcho} readOnly aria-label={tr.askEcho} />
        <button type="button" className="terminal-send">Send</button>
      </div>
    </div>
  )
}

function SampleHue() {
  const lights: Array<[string, boolean]> = [['Woonkamer', true], ['Bureau', true], ['Keuken', false]]
  return (
    <div className="card hue-card">
      <div className="card-header">
        <span className="card-label">Philips Hue</span>
        <span className="card-tag green">3 connected</span>
      </div>
      <div className="hue-lights">
        {lights.map(([name, on]) => (
          <div key={name} className="hue-light-row">
            <span className={`hue-light-dot${on ? ' hue-light-dot--on' : ''}`} />
            <span className="hue-light-name">{name}</span>
            <span className="hue-light-badge">{on ? 'on' : 'off'}</span>
          </div>
        ))}
      </div>
      <div className="hue-actions">
        <button type="button" className="hue-btn">All On</button>
        <button type="button" className="hue-btn">All Off</button>
        <button type="button" className="hue-btn hue-btn--accent">Focus</button>
        <button type="button" className="hue-btn hue-btn--amber">Evening</button>
      </div>
    </div>
  )
}

function SampleCardFace({ card }: { card: SampleCard }) {
  return (
    <article className="trello-card" role="button" tabIndex={0} aria-label={card.title}>
      <div className="trello-card-tools">
        <button className="trello-card-edit" type="button" aria-label={`Acties voor ${card.title}`}>⋯</button>
      </div>
      <div className="kanban-card-content">
        <div className="kanban-card-title">{card.title}</div>
        <div className="kanban-card-priority-row">
          <span className={`kanban-priority kanban-priority--${card.priority}`}>{PRIORITY_LABEL[card.priority]}</span>
        </div>
        {card.context && <div className="kanban-card-context">{card.context}</div>}
      </div>
      {card.due !== undefined && <footer><span className="kanban-due-date">◷ {shortDate(card.due)}</span></footer>}
    </article>
  )
}

function SampleBoard() {
  return (
    <section className="kanban-page">
      <header className="kanban-header">
        <h1 className="kanban-title">Kanban Board</h1>
        <button type="button" className="agent-mode agent-mode--green">
          <span className="agent-mode-dot" aria-hidden="true" />
          <span className="agent-mode-label">Alleen voorstellen</span>
          <span className="agent-mode-caret" aria-hidden="true">▾</span>
        </button>
      </header>
      <section className="trello-board">
        <div className="trello-lists" aria-label="Kanbanbord">
          {SAMPLE_LISTS.map((list) => (
            <article
              key={list.id}
              className={`trello-list${list.color ? ' trello-list--colored' : ''}`}
              style={list.color ? { '--list-accent': `var(--list-${list.color})` } as CSSProperties : undefined}
            >
              <header className="trello-list-header">
                <h2>{list.title}</h2>
                <div className="trello-list-actions">
                  <span>{list.history ?? list.cards.length}</span>
                  <button className="trello-menu-trigger" type="button" aria-label={`Acties voor ${list.title}`}>•••</button>
                </div>
              </header>
              {list.history !== undefined && (
                <button type="button" className="trello-history-toggle" aria-expanded={false}>
                  <span className="trello-history-check" aria-hidden="true">✓</span>
                  <span className="trello-history-text"><strong>{list.history} afgeronde taken</strong><small>Laatst afgerond {shortDate(-1)}</small></span>
                  <span className="trello-history-action">Toon geschiedenis</span>
                </button>
              )}
              <div className="trello-cards" role="list">
                {list.cards.map((card) => <div key={card.id} role="listitem" className="trello-card-slot"><SampleCardFace card={card} /></div>)}
              </div>
              <button className="trello-add-card" type="button">＋ Kaart toevoegen</button>
            </article>
          ))}
          <div className="trello-add-list"><button type="button">＋ Nieuwe lijst toevoegen</button></div>
        </div>
      </section>
    </section>
  )
}

function SampleCardModal() {
  const card = SAMPLE_LISTS[1].cards[0]
  return (
    <div className="kanban-modal-backdrop" role="presentation">
      <section className="card-modal card-modal--medium" role="dialog" aria-label="Kaartdetails">
        <form onSubmit={(event) => event.preventDefault()}>
          <header className="card-modal-bar">
            <button type="button" className="card-chip card-chip--list">
              <span className="card-chip-dot" aria-hidden="true" />Bezig<span className="card-chip-caret" aria-hidden="true">▾</span>
            </button>
            <div className="card-modal-bar-actions">
              <button className="card-icon-button" type="button" aria-label="Meer kaartacties">⋯</button>
              <button className="card-icon-button" type="button" aria-label="Kaartdetails sluiten">×</button>
            </div>
          </header>
          <div className="card-modal-body">
            <div className="card-modal-title-row">
              <button type="button" className="card-done-toggle" aria-pressed={false} aria-label="Markeer als klaar" />
              <input className="card-title-input" defaultValue={card.title} aria-label="Titel" readOnly />
            </div>
            <div className="card-fields">
              <div className="card-field">
                <span className="card-field-label">Prioriteit</span>
                <button type="button" className="card-chip card-chip--priority-medium">
                  <span className="card-chip-dot" aria-hidden="true" />Normaal<span className="card-chip-caret" aria-hidden="true">▾</span>
                </button>
              </div>
              <div className="card-field">
                <span className="card-field-label">Deadline</span>
                <div className="card-chip card-chip--date card-chip--filled"><span aria-hidden="true">◷</span><span>{shortDate(2)}</span></div>
              </div>
            </div>
            <section className="card-section">
              <h3><span aria-hidden="true">☰</span> Omschrijving</h3>
              <textarea className="card-description" defaultValue={card.context} rows={4} readOnly aria-label="Omschrijving" />
            </section>
            <section className="card-section">
              <h3><span aria-hidden="true">☑</span> Subtaken <small className="card-subtask-count">1/3</small></h3>
              <div className="card-subtask-progress" aria-hidden="true"><span style={{ width: '33%' }} /></div>
              <ul className="card-subtasks">
                {[['Cijfers december ophalen', true], ['Grafieken bijwerken', false], ['Samenvatting schrijven', false]].map(([title, done]) => (
                  <li key={String(title)}><label className={done ? 'is-done' : undefined}><input type="checkbox" checked={Boolean(done)} readOnly /><span>{title}</span></label></li>
                ))}
              </ul>
            </section>
            <section className="card-section echo-section">
              <div className="echo-section-head">
                <h3><span aria-hidden="true">◈</span> ECHO</h3>
                <button type="button" className="echo-analyze">Analyseer met ECHO</button>
              </div>
            </section>
            <footer className="card-modal-actions">
              <span className="card-modal-meta">Aangemaakt 18 december 2026</span>
              <button className="kanban-add-button" type="button">Opslaan</button>
              <button className="kanban-modal-cancel" type="button">Annuleren</button>
            </footer>
          </div>
        </form>
      </section>
    </div>
  )
}

function SampleSidebarPage({ lang }: { lang: Lang }) {
  return (
    <div className="dashboard-home">
      <header className="dashboard-header"><ClockGreeting lang={lang} /><Clock lang={lang} /></header>
      <div className="dashboard-content">
        <SampleCalendar lang={lang} />
        <SampleHue />
      </div>
    </div>
  )
}

// ── Scene ────────────────────────────────────────────────────────────────

const ROUTES: Record<PreviewId, string> = { dashboard: '/', kanban: '/board', card: '/board', sidebar: '/' }

export function PreviewScene({ id, lang, mode }: { id: PreviewId; lang: Lang; mode: ThemeMode }) {
  const menu = displaySettingsStrings[lang].menu
  return (
    <MemoryRouter initialEntries={[ROUTES[id]]}>
      <div className="shell">
        <Sidebar theme={mode} onToggleTheme={noop} lang={lang} onSetLang={noop} onOpenSettings={noop} settingsOpen={id === 'sidebar'} session={null} />
        <main className="main scrollable">
          {id === 'dashboard' && (
            <div className="dashboard-home">
              <header className="dashboard-header"><ClockGreeting lang={lang} /><Clock lang={lang} /></header>
              <div className="dashboard-content">
                <WeatherCardView lang={lang} weather={sampleWeather(lang)} status="ready" onRetry={noop} static />
                <SampleCalendar lang={lang} />
                <div className="dashboard-bottom">
                  <SampleTerminal lang={lang} />
                  <SampleHue />
                </div>
              </div>
            </div>
          )}
          {id === 'kanban' && <SampleBoard />}
          {id === 'card' && <><SampleBoard /><SampleCardModal /></>}
          {id === 'sidebar' && <SampleSidebarPage lang={lang} />}
        </main>
        {id === 'sidebar' && (
          <SettingsMenuPanel
            title={menu.title}
            closeLabel={menu.close}
            onClose={noop}
            style={{ position: 'fixed', left: 84, bottom: 64, width: 300 }}
            items={[
              { id: 'display', label: menu.display.label, hint: menu.display.hint, icon: <DisplayIcon />, active: true, onSelect: noop },
              { id: 'assistant', label: menu.assistant.label, hint: menu.assistant.hint, icon: <AssistantIcon />, onSelect: noop },
            ]}
          />
        )}
      </div>
    </MemoryRouter>
  )
}
