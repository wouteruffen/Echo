import { useState, useEffect, useCallback, useMemo, useId } from 'react'
import { motion } from 'framer-motion'
import {
  fetchWeatherData,
  dateKeyFromIso,
  type WeatherData,
  type DayWeather,
} from '../services/buienradarService'
import { translations, type Lang, type WeatherViewStrings } from '../i18n/translations'
import WeatherIcon from './WeatherIcon'

// ── Date helpers (local calendar dates, keyed as YYYY-MM-DD) ──────────────

type DateKey = string

function keyOf(d: Date): DateKey {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function parseKey(k: DateKey): Date {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function addDays(k: DateKey, n: number): DateKey {
  const d = parseKey(k)
  d.setDate(d.getDate() + n)
  return keyOf(d)
}

function monthBounds(k: DateKey): { start: DateKey; end: DateKey } {
  const d = parseKey(k)
  return {
    start: keyOf(new Date(d.getFullYear(), d.getMonth(), 1)),
    end: keyOf(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
  }
}

function diffDays(a: DateKey, b: DateKey): number {
  return Math.round((parseKey(a).getTime() - parseKey(b).getTime()) / 86_400_000)
}

function shiftMonth(k: DateKey, n: number): DateKey {
  const d = parseKey(k)
  return keyOf(new Date(d.getFullYear(), d.getMonth() + n, 1))
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function fmt(k: DateKey, locale: string, opts: Intl.DateTimeFormatOptions): string {
  return parseKey(k).toLocaleDateString(locale, opts)
}

/** "16–22 december 2026", "28 december – 3 januari 2027", "28 december 2026 – 3 januari 2027" */
function formatRange(a: DateKey, b: DateKey, locale: string): string {
  const da = parseKey(a)
  const db = parseKey(b)
  const month = (d: Date) => d.toLocaleDateString(locale, { month: 'long' })
  if (da.getFullYear() !== db.getFullYear()) {
    const full: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }
    return `${da.toLocaleDateString(locale, full)} – ${db.toLocaleDateString(locale, full)}`
  }
  if (da.getMonth() !== db.getMonth()) {
    return `${da.getDate()} ${month(da)} – ${db.getDate()} ${month(db)} ${db.getFullYear()}`
  }
  return `${da.getDate()}–${db.getDate()} ${month(db)} ${db.getFullYear()}`
}

// ── Small inline icons (inherit currentColor) ─────────────────────────────

const Chevron = ({ dir }: { dir: 'left' | 'right' }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path
      d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}
      fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
    />
  </svg>
)

const DropIcon = () => (
  <svg className="wx-mini-icon wx-mini-icon--rain" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M12 3.5c3.2 4 6 7.4 6 10.6a6 6 0 1 1-12 0c0-3.2 2.8-6.6 6-10.6z" fill="currentColor" />
  </svg>
)

const SunIcon = () => (
  <svg className="wx-mini-icon wx-mini-icon--sun" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <circle cx="12" cy="12" r="4.5" fill="currentColor" />
    <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
    </g>
  </svg>
)

const InfoIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2" />
    <path d="M12 11v6M12 7.5v.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
)

// ── Component ─────────────────────────────────────────────────────────────

type View = 'week' | 'month'
type Status = 'loading' | 'ready' | 'error'

const REFRESH_MS = 30 * 60 * 1000

interface Props { lang: Lang }

/** Live weather card: loads Buienradar data and renders it with WeatherCardView. */
export default function WeatherCard({ lang }: Props) {
  const [weather, setWeather] = useState<WeatherData | null>(null)
  const [status, setStatus] = useState<Status>('loading')

  const load = useCallback((signal?: { cancelled: boolean }) => {
    fetchWeatherData()
      .then(data => { if (!signal?.cancelled) { setWeather(data); setStatus('ready') } })
      // Keep the last real data on a failed background refresh; never substitute sample data.
      .catch(() => { if (!signal?.cancelled) setStatus(prev => (prev === 'ready' ? 'ready' : 'error')) })
  }, [])

  useEffect(() => {
    const signal = { cancelled: false }
    load(signal)
    const id = setInterval(() => load(signal), REFRESH_MS)
    return () => { signal.cancelled = true; clearInterval(id) }
  }, [load])

  const retry = () => { setStatus('loading'); load() }

  return <WeatherCardView lang={lang} weather={weather} status={status} onRetry={retry} />
}

interface ViewProps {
  lang: Lang
  weather: WeatherData | null
  status: Status
  onRetry: () => void
  /** Skip the entrance animation (used by the Display Settings previews). */
  static?: boolean
}

/** Presentation only: no data fetching. Also used with sample data in the Display Settings previews. */
export function WeatherCardView({ lang, weather, status, onRetry, static: isStatic = false }: ViewProps) {
  const tr = translations[lang]
  const t: WeatherViewStrings = tr.weatherView
  const locale = t.locale
  const infoId = useId()

  const [view, setView] = useState<View>('week')
  const [focusKey, setFocusKey] = useState<DateKey | null>(null)
  const [selectedKey, setSelectedKey] = useState<DateKey | null>(null)

  // ── Derived data ────────────────────────────────────────────
  const todayKey = keyOf(new Date())

  const byKey = useMemo(() => {
    const m = new Map<DateKey, DayWeather>()
    weather?.days.forEach(d => m.set(dateKeyFromIso(d.dateIso), d))
    return m
  }, [weather])

  const dataKeys = useMemo(() => [...byKey.keys()].sort(), [byKey])
  const firstKey = dataKeys[0]
  const lastKey = dataKeys[dataKeys.length - 1]

  const hasDataIn = useCallback(
    (start: DateKey, end: DateKey) => dataKeys.some(k => k >= start && k <= end),
    [dataKeys],
  )

  const defaultKey = byKey.has(todayKey) ? todayKey : firstKey

  // Period currently shown. Falls back to the default if the stored focus no longer has data
  // (e.g. after a refresh past midnight).
  const focus = (() => {
    if (!focusKey) return defaultKey
    if (view === 'week') return hasDataIn(focusKey, addDays(focusKey, 6)) ? focusKey : defaultKey
    const { start, end } = monthBounds(focusKey)
    return hasDataIn(start, end) ? focusKey : defaultKey
  })()

  const period = (() => {
    if (!focus) return null
    if (view === 'week') return { start: focus, end: addDays(focus, 6) }
    return monthBounds(focus)
  })()

  const prevTarget = (() => {
    if (!period) return null
    if (view === 'week') {
      const s = addDays(period.start, -7)
      return hasDataIn(s, addDays(s, 6)) ? s : null
    }
    const m = monthBounds(shiftMonth(period.start, -1))
    return hasDataIn(m.start, m.end) ? (dataKeys.find(k => k >= m.start) ?? m.start) : null
  })()

  const nextTarget = (() => {
    if (!period) return null
    if (view === 'week') {
      const s = addDays(period.start, 7)
      return hasDataIn(s, addDays(s, 6)) ? s : null
    }
    const m = monthBounds(shiftMonth(period.start, 1))
    return hasDataIn(m.start, m.end) ? (dataKeys.find(k => k >= m.start) ?? m.start) : null
  })()

  const visibleKeys = (() => {
    if (!period) return [] as DateKey[]
    const out: DateKey[] = []
    for (let k = period.start; k <= period.end; k = addDays(k, 1)) out.push(k)
    return out
  })()

  const detailKey = (() => {
    if (selectedKey && byKey.has(selectedKey) && visibleKeys.includes(selectedKey)) return selectedKey
    return visibleKeys.find(k => byKey.has(k)) ?? null
  })()

  const outlook = weather?.outlook ?? null
  const outlookVisible = !!(outlook && period && outlook.startKey <= period.end && outlook.endKey >= period.start)
  const inOutlook = (k: DateKey) => !!outlook && !byKey.has(k) && k >= outlook.startKey && k <= outlook.endKey

  const heading = period
    ? view === 'week'
      ? formatRange(period.start, period.end, locale)
      : capitalize(fmt(period.start, locale, { month: 'long', year: 'numeric' }))
    : ''

  const dayName = (k: DateKey) => {
    if (k === todayKey) return tr.today
    if (k === addDays(todayKey, 1)) return tr.tomorrow
    return capitalize(fmt(k, locale, { weekday: 'long' }))
  }
  const longDate = (k: DateKey) => capitalize(fmt(k, locale, { weekday: 'long', day: 'numeric', month: 'long' }))
  const tempsLabel = (d: DayWeather) => `${t.max} ${d.high}°, ${t.min} ${d.low}°`

  const navigate = (target: DateKey | null) => { if (target) setFocusKey(target) }

  const switchView = (v: View) => {
    if (v === view) return
    // Keep the user's place: the month view opens on the month of the current week; the week
    // view opens on the 7-day window (aligned to today) that contains the selected day.
    if (v === 'week') {
      setFocusKey(detailKey && defaultKey
        ? addDays(defaultKey, Math.floor(diffDays(detailKey, defaultKey) / 7) * 7)
        : null)
    } else {
      setFocusKey(period?.start ?? null)
    }
    setView(v)
  }

  // Short Dutch explanation of why a direction is unavailable.
  const infoParts: string[] = []
  if (status === 'ready' && period) {
    if (!prevTarget) infoParts.push(t.noHistory)
    if (!nextTarget && lastKey) infoParts.push(t.forecastUntil(fmt(lastKey, locale, { weekday: 'long', day: 'numeric', month: 'long' })))
  }

  const prevLabel = view === 'week' ? t.prevWeek : t.prevMonth
  const nextLabel = view === 'week' ? t.nextWeek : t.nextMonth

  // Weekday headers for the month grid (Monday first); 1 Jan 2024 was a Monday.
  const weekdayHeaders = useMemo(
    () => Array.from({ length: 7 }, (_, i) =>
      new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: 'short' }).replace('.', '')),
    [locale],
  )

  // ── Render pieces ───────────────────────────────────────────

  const renderWeek = () => (
    <div className="wx-week" role="list">
      {visibleKeys.map(k => {
        const d = byKey.get(k)
        const isToday = k === todayKey
        const shortDate = fmt(k, locale, { day: 'numeric', month: 'short' }).replace('.', '')
        if (!d) {
          const past = k < (firstKey ?? todayKey)
          return (
            <div key={k} role="listitem" className={`wx-day wx-day--empty${isToday ? ' wx-day--today' : ''}`}>
              <span className="wx-day-name">{dayName(k)}</span>
              <span className="wx-day-date">{shortDate}</span>
              <span className="wx-icon-well wx-icon-well--empty" aria-hidden="true" />
              <span className="wx-day-nodata">
                {past ? t.pastNoData : inOutlook(k) ? t.outlookShort : t.noForecast}
              </span>
            </div>
          )
        }
        const selected = k === detailKey
        return (
          <div key={k} role="listitem" className="wx-day-item">
            <button
              type="button"
              className={`wx-day${isToday ? ' wx-day--today' : ''}${selected ? ' wx-day--selected' : ''}`}
              aria-pressed={selected}
              aria-label={`${longDate(k)}: ${tempsLabel(d)}, ${d.description}. ${t.selectDay(longDate(k))}`}
              onClick={() => setSelectedKey(k)}
            >
              <span className="wx-day-name">{dayName(k)}</span>
              <span className="wx-day-date">{shortDate}</span>
              <span className="wx-icon-well"><WeatherIcon code={d.iconCode} size={52} /></span>
              <span className="wx-temps">
                <span className="wx-temp wx-temp--max"><span className="wx-temp-label">{t.max}</span>{d.high}°</span>
                <span className="wx-temp wx-temp--min"><span className="wx-temp-label">{t.min}</span>{d.low}°</span>
              </span>
              <span className="wx-cond">{d.description}</span>
              <span className="wx-meta">
                <span className="wx-meta-item" title={t.rainChance}><DropIcon />{d.rainChance}%</span>
                <span className="wx-meta-item" title={t.sunChance}><SunIcon />{d.sunChance}%</span>
              </span>
            </button>
          </div>
        )
      })}
    </div>
  )

  const renderMonth = () => {
    if (!period) return null
    const first = parseKey(period.start)
    const offset = (first.getDay() + 6) % 7   // Monday = 0
    return (
      <div className="wx-month">
        <div className="wx-month-grid">
          <div className="wx-month-row wx-month-head" aria-hidden="true">
            {weekdayHeaders.map(h => <span key={h} className="wx-month-wd">{h}</span>)}
          </div>
          {(() => {
            const cells: (DateKey | null)[] = [...Array(offset).fill(null), ...visibleKeys]
            while (cells.length % 7) cells.push(null)
            const rows: (DateKey | null)[][] = []
            for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7))
            return rows.map((row, ri) => (
              <div key={ri} className="wx-month-row">
                {row.map((k, ci) => {
                  if (!k) return <span key={`e${ri}-${ci}`} className="wx-mday wx-mday--blank" aria-hidden="true" />
                  const d = byKey.get(k)
                  const isToday = k === todayKey
                  const num = parseKey(k).getDate()
                  if (!d) {
                    const trend = inOutlook(k)
                    return (
                      <span
                        key={k}
                        className={`wx-mday wx-mday--none${k < todayKey ? ' wx-mday--past' : ''}${trend ? ' wx-mday--trend' : ''}${isToday ? ' wx-mday--today' : ''}`}
                        title={trend ? t.outlookNote : k < todayKey ? t.noHistory : t.noForecast}
                      >
                        <span className="wx-mday-num">{num}</span>
                      </span>
                    )
                  }
                  const selected = k === detailKey
                  return (
                    <span key={k} className="wx-mday-cell">
                      <button
                        type="button"
                        className={`wx-mday wx-mday--data${isToday ? ' wx-mday--today' : ''}${selected ? ' wx-mday--selected' : ''}`}
                        aria-pressed={selected}
                        aria-label={`${longDate(k)}: ${tempsLabel(d)}, ${d.description}`}
                        onClick={() => setSelectedKey(k)}
                      >
                        <span className="wx-mday-num">{num}</span>
                        <span className="wx-mday-icon"><WeatherIcon code={d.iconCode} size={30} /></span>
                        <span className="wx-mday-temp">{d.high}°<span className="wx-mday-low">/{d.low}°</span></span>
                      </button>
                    </span>
                  )
                })}
              </div>
            ))
          })()}
        </div>
        <div className="wx-legend" aria-hidden="true">
          <span className="wx-legend-item"><span className="wx-legend-swatch wx-legend-swatch--data" />{t.legendForecast}</span>
          {outlookVisible && <span className="wx-legend-item"><span className="wx-legend-swatch wx-legend-swatch--trend" />{t.legendTrend}</span>}
          <span className="wx-legend-item"><span className="wx-legend-swatch wx-legend-swatch--none" />{t.noForecastShort}</span>
        </div>
      </div>
    )
  }

  const renderDetail = () => {
    if (!detailKey) return null
    const d = byKey.get(detailKey)
    if (!d) return null
    const isLiveToday = d.isToday && detailKey === todayKey
    const stats: { label: string; value: string; tone?: 'rain' | 'sun' }[] = []
    if (isLiveToday && d.current != null) stats.push({ label: t.now, value: `${d.current}°` })
    if (isLiveToday && d.feelTemperature != null) stats.push({ label: tr.feelsLike, value: `${d.feelTemperature}°` })
    stats.push({ label: t.max, value: `${d.high}°` })
    stats.push({ label: t.min, value: `${d.low}°` })
    stats.push({ label: t.rainChance, value: `${d.rainChance}%`, tone: 'rain' })
    // Buienradar often sends 0/0 mm and 0 Bft as unfilled placeholders (even at 100% rain chance),
    // so these are only shown when the provider supplies a real value.
    if (d.rainMmMin != null && d.rainMmMax != null && d.rainMmMax > 0) {
      stats.push({ label: t.rainAmount, value: d.rainMmMin === d.rainMmMax ? `${d.rainMmMax} mm` : `${d.rainMmMin}–${d.rainMmMax} mm` })
    }
    stats.push({ label: t.sunChance, value: `${d.sunChance}%`, tone: 'sun' })
    if (isLiveToday && d.windSpeed != null) {
      stats.push({ label: t.wind, value: `${d.windDirection ? `${d.windDirection} ` : ''}${d.windSpeed.toLocaleString(locale)} m/s` })
    } else if (d.forecastWindBft != null && d.forecastWindBft > 0) {
      stats.push({ label: t.wind, value: `${d.forecastWindDirection ? `${d.forecastWindDirection} ` : ''}${d.forecastWindBft} Bft` })
    }
    if (isLiveToday && d.humidity != null) stats.push({ label: tr.humidity, value: `${Math.round(d.humidity)}%` })

    return (
      <section className="wx-detail" aria-live="polite" aria-label={longDate(detailKey)}>
        <div className="wx-detail-head">
          <span className="wx-icon-well wx-icon-well--lg"><WeatherIcon code={d.iconCode} size={48} /></span>
          <div className="wx-detail-title">
            <strong>{longDate(detailKey)}</strong>
            <span>{d.description}</span>
          </div>
          {isLiveToday && <span className="wx-detail-live"><span className="weather-live-dot" />{t.liveLabel}</span>}
        </div>
        <dl className="wx-stats">
          {stats.map(s => (
            <div key={s.label} className="wx-stat">
              <dt className={s.tone ? `wx-stat-label wx-stat-label--${s.tone}` : 'wx-stat-label'}>
                {s.tone === 'rain' && <DropIcon />}{s.tone === 'sun' && <SunIcon />}{s.label}
              </dt>
              <dd className="wx-stat-value">{s.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    )
  }

  // ── Render ──────────────────────────────────────────────────
  return (
    <motion.div
      className="card weather-card"
      initial={isStatic ? false : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2, duration: 0.6 }}
    >
      <div className="card-header">
        <span className="card-label">{tr.weather}</span>
        <div className="weather-header-right">
          {status === 'ready' && weather?.isLive && (
            <span className="weather-live-badge">
              <span className="weather-live-dot" />
              {t.liveLabel}
            </span>
          )}
          {status === 'ready' && weather && (
            <span className="card-tag" title={t.station}>{weather.stationName}</span>
          )}
        </div>
      </div>

      {status === 'loading' && (
        <div className="weather-loading" role="status" aria-label="…">
          <span className="weather-loading-dot" />
          <span className="weather-loading-dot" />
          <span className="weather-loading-dot" />
        </div>
      )}

      {status === 'error' && (
        <div className="wx-error" role="alert">
          <strong>{t.errorTitle}</strong>
          <p>{t.errorBody}</p>
          <button type="button" className="wx-btn" onClick={onRetry}>{t.retry}</button>
        </div>
      )}

      {status === 'ready' && weather && period && (
        <>
          <div className="wx-toolbar">
            <div className="wx-segmented" role="group" aria-label={t.viewLabel}>
              {(['week', 'month'] as const).map(v => (
                <button
                  key={v}
                  type="button"
                  className={`wx-seg${view === v ? ' wx-seg--active' : ''}`}
                  aria-pressed={view === v}
                  onClick={() => switchView(v)}
                >
                  {v === 'week' ? t.week : t.month}
                </button>
              ))}
            </div>

            <div className="wx-nav">
              <button
                type="button"
                className="wx-nav-btn"
                aria-label={prevLabel}
                title={prevTarget ? prevLabel : t.noHistory}
                disabled={!prevTarget}
                onClick={() => navigate(prevTarget)}
              >
                <Chevron dir="left" />
              </button>
              <h3 className="wx-range" aria-live="polite">{heading}</h3>
              <button
                type="button"
                className="wx-nav-btn"
                aria-label={nextLabel}
                title={nextTarget ? nextLabel : t.forecastEnds}
                disabled={!nextTarget}
                onClick={() => navigate(nextTarget)}
              >
                <Chevron dir="right" />
              </button>
            </div>
          </div>

          {infoParts.length > 0 && (
            <p className="wx-info" id={infoId}>
              <InfoIcon />
              <span>{infoParts.join(' ')}</span>
            </p>
          )}

          {view === 'week' ? renderWeek() : renderMonth()}

          {renderDetail()}

          {outlookVisible && outlook && (
            <aside className="wx-outlook">
              <strong>{t.outlookTitle(formatRange(outlook.startKey, outlook.endKey, locale))}</strong>
              <p>{outlook.text}</p>
              <span className="wx-outlook-note">{t.outlookNote}</span>
            </aside>
          )}

          <div className="weather-footer">
            <span className="weather-updated">{tr.updated} {weather.lastUpdated}</span>
            <a
              href="https://www.buienradar.nl"
              target="_blank"
              rel="noopener noreferrer"
              className="weather-attribution"
            >
              {tr.attribution}
            </a>
          </div>
        </>
      )}
    </motion.div>
  )
}
