// Character card files: reading chara/ccv3 PNG metadata and building card JSON, PNG and lorebook exports.
import { blankEntry, bookDisplayName, cardDisplayName, compileProjectCard, relText, splitKeys, type CardDoc, type CompiledCard, type Format, type LoreBook, type LoreEntry, type Project } from './shared'

const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10]

export function bytesToBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 16384) s += String.fromCharCode(...bytes.subarray(i, i + 16384))
  return btoa(s)
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export function isPng(bytes: Uint8Array) {
  return bytes.length > 8 && PNG_SIG.every((v, i) => bytes[i] === v)
}

interface Chunk { type: string; raw: Uint8Array; body: Uint8Array }

function chunks(bytes: Uint8Array): Chunk[] {
  if (!isPng(bytes)) throw new Error('Not a PNG image.')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const out: Chunk[] = []
  let off = 8
  while (off + 12 <= bytes.length) {
    const size = view.getUint32(off)
    const end = off + 12 + size
    if (end > bytes.length) throw new Error('This PNG is incomplete.')
    const type = String.fromCharCode(...bytes.subarray(off + 4, off + 8))
    out.push({ type, raw: bytes.subarray(off, end), body: bytes.subarray(off + 8, end - 4) })
    off = end
    if (type === 'IEND') return out
  }
  throw new Error('This PNG has no end marker.')
}

function keyword(c: Chunk) {
  if (c.type !== 'tEXt') return ''
  const z = c.body.indexOf(0)
  return z < 0 ? '' : new TextDecoder().decode(c.body.subarray(0, z))
}

/** Card data embedded in a PNG, or null when the image carries none. */
export function cardFromPng(bytes: Uint8Array): any | null {
  const list = chunks(bytes)
  for (const key of ['ccv3', 'chara']) {
    const c = list.find(x => keyword(x) === key)
    if (!c) continue
    const b64 = new TextDecoder().decode(c.body.subarray(c.body.indexOf(0) + 1)).trim()
    return JSON.parse(new TextDecoder().decode(base64ToBytes(b64)))
  }
  return null
}

function crc32(bytes: Uint8Array) {
  let c = 0xffffffff
  for (const b of bytes) {
    c ^= b
    for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0)
  }
  return (c ^ 0xffffffff) >>> 0
}

function textChunk(key: string, value: string) {
  const body = new TextEncoder().encode(key + '\0' + value)
  const out = new Uint8Array(body.length + 12)
  const view = new DataView(out.buffer)
  view.setUint32(0, body.length)
  out.set(new TextEncoder().encode('tEXt'), 4)
  out.set(body, 8)
  view.setUint32(out.length - 4, crc32(out.subarray(4, out.length - 4)))
  return out
}

export function embedCardInPng(png: Uint8Array, card: unknown): Uint8Array {
  const list = chunks(png)
  const meta = textChunk('chara', bytesToBase64(new TextEncoder().encode(JSON.stringify(card))))
  const parts: Uint8Array[] = [png.subarray(0, 8)]
  for (const c of list) {
    if (keyword(c) === 'chara' || keyword(c) === 'ccv3') continue
    if (c.type === 'IEND') parts.push(meta)
    parts.push(c.raw)
  }
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let o = 0
  for (const p of parts) { out.set(p, o); o += p.length }
  return out
}

/** Plain card fields from any V1/V2/V3 card payload. */
export function normalizeCardPayload(payload: any): CompiledCard & { character_book?: any } {
  const d = payload && /^chara_card_v[23]$/.test(payload.spec) ? payload.data : payload
  if (!d || typeof d !== 'object' || typeof d.name !== 'string') throw new Error('No character card data found.')
  const s = (v: unknown) => (typeof v === 'string' ? v : '')
  return {
    name: d.name,
    description: s(d.description),
    personality: s(d.personality),
    scenario: s(d.scenario),
    first_mes: s(d.first_mes),
    alternate_greetings: Array.isArray(d.alternate_greetings) ? d.alternate_greetings.filter((x: unknown) => typeof x === 'string') : [],
    mes_example: s(d.mes_example),
    creator_notes: s(d.creator_notes),
    system_prompt: s(d.system_prompt),
    post_history_instructions: s(d.post_history_instructions),
    tags: Array.isArray(d.tags) ? d.tags.filter((x: unknown) => typeof x === 'string') : [],
    creator: s(d.creator),
    character_version: s(d.character_version),
    character_book: d.character_book,
  }
}

function stEntry(e: LoreEntry, i: number) {
  return {
    uid: i,
    key: splitKeys(e.keys),
    keysecondary: splitKeys(e.secondary),
    comment: e.title,
    content: e.content.trim(),
    constant: e.constant,
    selective: splitKeys(e.secondary).length > 0,
    selectiveLogic: e.selectiveLogic,
    order: e.order,
    position: e.position,
    disable: e.disabled,
    probability: e.probability,
    useProbability: true,
    depth: e.depth,
    caseSensitive: e.caseSensitive,
    matchWholeWords: e.wholeWords,
    displayIndex: i,
  }
}

/** Lore entries to export, including the relationship graph when it goes to the lorebook. */
export function exportEntries(p: Project, book: LoreBook): LoreEntry[] {
  const list = [...book.entries]
  if (book === p.lorebooks[0] && p.rel.output === 'lore' && p.rel.links.length) {
    list.push({ ...blankEntry('relationships', 'blank', 'Relationships'), constant: true, content: relText(p) })
  }
  return list
}

export function loreBookJson(p: Project, book: LoreBook) {
  const entries: Record<string, unknown> = {}
  exportEntries(p, book).forEach((e, i) => { entries[String(i)] = stEntry(e, i) })
  return { name: bookDisplayName(p, book), entries }
}

export function cardJson(p: Project, card: CardDoc, formats: Format[]) {
  const c = compileProjectCard(p, card, formats)
  const data: Record<string, unknown> = {
    name: c.name || cardDisplayName(card),
    description: c.description,
    personality: c.personality,
    scenario: c.scenario,
    first_mes: c.first_mes,
    mes_example: c.mes_example,
    creator_notes: c.creator_notes,
    system_prompt: c.system_prompt,
    post_history_instructions: c.post_history_instructions,
    alternate_greetings: c.alternate_greetings,
    tags: c.tags,
    creator: c.creator,
    character_version: c.character_version,
    extensions: {},
  }
  // a card file can carry one book, so every lorebook attached to the characters is merged into it
  const books = p.lorebooks.filter(b => b.linkToCharacter)
  const loreList = books.flatMap(b => exportEntries(p, b))
  if (loreList.length) {
    data.character_book = {
      name: books.length === 1 ? bookDisplayName(p, books[0]) : `${data.name} lore`,
      entries: loreList.map((e, i) => ({
        id: i,
        keys: splitKeys(e.keys),
        secondary_keys: splitKeys(e.secondary),
        comment: e.title,
        content: e.content.trim(),
        constant: e.constant,
        selective: splitKeys(e.secondary).length > 0,
        insertion_order: e.order,
        enabled: !e.disabled,
        position: e.position === 1 ? 'after_char' : 'before_char',
        case_sensitive: e.caseSensitive,
        extensions: { depth: e.depth, probability: e.probability, selectiveLogic: e.selectiveLogic, position: e.position, match_whole_words: e.wholeWords },
      })),
    }
  }
  return { spec: 'chara_card_v2', spec_version: '2.0', data }
}

export function dataUrlBytes(dataUrl: string): { bytes: Uint8Array; mime: string } {
  const m = dataUrl.match(/^data:([^;,]+)?(;base64)?,(.*)$/s)
  if (!m) throw new Error('Not a data URL.')
  const mime = m[1] || 'application/octet-stream'
  const bytes = m[2] ? base64ToBytes(m[3]) : new TextEncoder().encode(decodeURIComponent(m[3]))
  return { bytes, mime }
}
