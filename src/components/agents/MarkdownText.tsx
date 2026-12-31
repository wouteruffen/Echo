import { Fragment, type ReactNode } from 'react'

/** Renders **bold** inside a line. Plain React text nodes only: no HTML from the model is ever injected. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => part.startsWith('**') && part.endsWith('**') && part.length > 4
    ? <strong key={index}>{part.slice(2, -2)}</strong>
    : <Fragment key={index}>{part}</Fragment>)
}

type Block =
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'paragraph'; lines: string[] }

function parse(text: string): Block[] {
  const blocks: Block[] = []
  const last = () => blocks[blocks.length - 1] as Block | undefined
  let open = false // whether the last list/paragraph block may still grow
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    if (!line.trim()) { open = false; continue }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line)
    if (heading) { blocks.push({ kind: 'heading', level: heading[1].length, text: heading[2] }); open = false; continue }
    const item = /^\s*(?:([-*•])|\d+[.)])\s+(.*)$/.exec(line)
    const prev = open ? last() : undefined
    if (item) {
      const ordered = !item[1]
      if (prev?.kind === 'list' && prev.ordered === ordered) prev.items.push(item[2])
      else blocks.push({ kind: 'list', ordered, items: [item[2]] })
    } else if (prev?.kind === 'paragraph') prev.lines.push(line)
    else blocks.push({ kind: 'paragraph', lines: [line] })
    open = true
  }
  return blocks
}

/** Minimal, safe Markdown view for agent output: headings, bullet and numbered lists, paragraphs. */
export default function MarkdownText({ text }: { text: string }) {
  return <div className="agents-markdown">{parse(text).map((block, index) => {
    if (block.kind === 'heading') {
      const content = inline(block.text)
      return block.level <= 1 ? <h3 key={index}>{content}</h3> : block.level === 2 ? <h4 key={index}>{content}</h4> : <h5 key={index}>{content}</h5>
    }
    if (block.kind === 'list') {
      const items = block.items.map((item, i) => <li key={i}>{inline(item)}</li>)
      return block.ordered ? <ol key={index}>{items}</ol> : <ul key={index}>{items}</ul>
    }
    return <p key={index}>{block.lines.map((line, i) => <Fragment key={i}>{i > 0 && <br />}{inline(line)}</Fragment>)}</p>
  })}</div>
}
