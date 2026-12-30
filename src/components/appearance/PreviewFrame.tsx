import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { PhotoSettings, ThemeAppearance, ThemeMode } from '../../appearance/model'
import { buildPreviewStylesheet } from '../../appearance/tokens'

// Each preview is its own document, so a light and a dark preview can be shown side by side
// without their theme rules or tokens leaking into each other or into the app around them.

const SRC_DOC = '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><div id="preview-root"></div></body></html>'
const COPIED = 'data-preview-copy'
const TOKENS = 'data-preview-tokens'

/** Copies the app's stylesheets (index.css, App.css, appearance.css…) into the preview. */
function syncStyles(doc: Document) {
  doc.head.querySelectorAll(`[${COPIED}]`).forEach((node) => node.remove())
  const tokens = doc.head.querySelector(`style[${TOKENS}]`)
  document.head.querySelectorAll<HTMLElement>('style, link[rel="stylesheet"]').forEach((node) => {
    if (node.hasAttribute('data-echo-appearance')) return // the saved app tokens: previews use the draft
    const copy = node.cloneNode(true) as HTMLElement
    if (copy instanceof HTMLLinkElement && node instanceof HTMLLinkElement) copy.href = node.href
    copy.setAttribute(COPIED, '')
    doc.head.insertBefore(copy, tokens)
  })
}

interface Props {
  mode: ThemeMode
  theme: ThemeAppearance
  photo: PhotoSettings
  photoUrl: string | null
  width: number
  height: number
  scale: number
  title: string
  children: ReactNode
}

export default function PreviewFrame({ mode, theme, photo, photoUrl, width, height, scale, title, children }: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const rootRef = useRef<Root | null>(null)
  const [doc, setDoc] = useState<Document | null>(null)

  // Set up the preview document once it has loaded.
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return
    let observer: MutationObserver | null = null
    let frame = 0

    function init() {
      const d = iframe?.contentDocument
      if (!d || !d.getElementById('preview-root') || rootRef.current) return
      if (!d.head.querySelector(`style[${TOKENS}]`)) {
        const tokens = d.createElement('style')
        tokens.setAttribute(TOKENS, '')
        d.head.appendChild(tokens)
      }
      // A fresh container each time, so a root that is still unmounting is never reused.
      const container = d.createElement('div')
      container.id = 'preview-root'
      d.body.replaceChildren(container)
      d.documentElement.setAttribute('data-appearance', '')
      d.documentElement.lang = document.documentElement.lang
      syncStyles(d)
      // Follow style changes in the app (e.g. hot reload during development).
      observer = new MutationObserver(() => {
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => syncStyles(d))
      })
      observer.observe(document.head, { childList: true, subtree: true, characterData: true })
      rootRef.current = createRoot(container)
      setDoc(d)
    }

    iframe.addEventListener('load', init)
    if (iframe.contentDocument?.readyState === 'complete') init()
    return () => {
      iframe.removeEventListener('load', init)
      observer?.disconnect()
      cancelAnimationFrame(frame)
      const root = rootRef.current
      rootRef.current = null
      // Unmount after the current render has finished.
      if (root) setTimeout(() => root.unmount(), 0)
    }
  }, [])

  // Theme attribute (drives the existing [data-theme="light"] rules inside the preview).
  useLayoutEffect(() => {
    doc?.documentElement.setAttribute('data-theme', mode)
  }, [doc, mode])

  // Draft tokens: updating this one <style> is all a change needs.
  useLayoutEffect(() => {
    const el = doc?.head.querySelector(`style[${TOKENS}]`)
    if (el) el.textContent = buildPreviewStylesheet(theme, photo, photoUrl)
    doc?.documentElement.toggleAttribute('data-photo', photoUrl !== null)
  }, [doc, theme, photo, photoUrl])

  // Scene content.
  useEffect(() => {
    if (doc) rootRef.current?.render(children)
  }, [doc, children])

  return (
    <div className="dp-frame-viewport" style={{ width: width * scale, height: height * scale }}>
      <iframe
        ref={iframeRef}
        className="dp-frame"
        title={title}
        srcDoc={SRC_DOC}
        style={{ width, height, transform: `scale(${scale})` }}
      />
    </div>
  )
}
