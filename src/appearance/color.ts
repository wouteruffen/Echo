// Small colour helpers for the appearance system (HEX only, sRGB).

export type Rgb = [number, number, number]

const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i

/** Accepts "#abc", "abc", "#aabbcc" or "aabbcc"; returns "#aabbcc" (lowercase) or null. */
export function normalizeHex(value: string): string | null {
  const m = value.trim().match(HEX_RE)
  if (!m) return null
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1]
  return `#${h.toLowerCase()}`
}

export function hexToRgb(hex: string): Rgb {
  const h = (normalizeHex(hex) ?? '#000000').slice(1)
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

export function rgbToHex([r, g, b]: Rgb): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}

/** Linear mix: weight 0 → a, weight 1 → b. */
export function mix(a: string, b: string, weight: number): string {
  const ra = hexToRgb(a)
  const rb = hexToRgb(b)
  return rgbToHex([0, 1, 2].map((i) => ra[i] + (rb[i] - ra[i]) * weight) as Rgb)
}

function channel(v: number): number {
  const s = v / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex)
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/** WCAG 2.x contrast ratio, 1–21. */
export function contrast(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

export const isDark = (hex: string) => luminance(hex) < 0.18

/** Black or white, whichever reads best on the given background. */
export function readableOn(bg: string): string {
  return contrast(bg, '#ffffff') >= contrast(bg, '#06101f') ? '#ffffff' : '#06101f'
}

/**
 * Returns `color`, nudged towards `toward` in small steps until it reaches `min` contrast
 * against `bg` (or `toward` itself if that is the best available).
 */
export function ensureContrast(color: string, bg: string, min: number, toward: string): string {
  if (contrast(color, bg) >= min) return color
  for (let w = 0.1; w <= 1; w += 0.1) {
    const candidate = mix(color, toward, w)
    if (contrast(candidate, bg) >= min) return candidate
  }
  return toward
}

/** rgba() string from a hex colour, for shadows and glows. */
export function alpha(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`
}
