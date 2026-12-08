// Every change to a project goes through here so it lands in the change history,
// whether it came from the user, Doodle, or an import.
import { loadHistory, record, saveHistory, saveProject } from './store'
import {
  blankBook,
  blankCardDoc,
  blankEntry,
  bookById,
  bookDisplayName,
  findEntry,
  cardById,
  cardDisplayName,
  findGreeting,
  findSection,
  nodeName,
  readTarget,
  splitDescription,
  targetLabel,
  uid,
  writeTarget,
  type Author,
  type CardDoc,
  type Change,
  type Format,
  type Greeting,
  type LoreBook,
  type LoreEntry,
  type Project,
  type Proposal,
  type RelLink,
  type RelNode,
  type RelOutput,
  type Section,
} from './shared'

export interface OpCtx {
  userId: string
  author: Author
  sessionId: string | null
}

export class OpError extends Error {}

function touch(c: OpCtx, p: Project, immediate = false) {
  return saveProject(c.userId, p, immediate || c.author !== 'you')
}

type Rec = Omit<Change, 'id' | 'ts' | 'reverted'>
const rec = (c: OpCtx, p: Project, r: Omit<Rec, 'author' | 'sessionId'>) => record(c.userId, p.id, { ...r, author: c.author, sessionId: c.sessionId })

export function needCard(p: Project, cardId: string | null | undefined): CardDoc {
  const card = cardId ? cardById(p, cardId) : p.cards[0]
  if (!card) throw new OpError('No card with that id. Check the card ids in the sheet.')
  return card
}

export async function setText(c: OpCtx, p: Project, target: string, value: string, label?: string) {
  const before = readTarget(p, target)
  if (before === null) throw new OpError(`Nothing at ${target}.`)
  if (before === value) return null
  const [kind, a, b] = target.split(':')
  if (kind === 'card' && (b === 'name' || (b === undefined && a === 'name')) && p.cards[0] && (b === undefined || p.cards[0].id === a)) {
    if (p.name === 'Untitled project' || p.name === before) p.name = value.trim() || 'Untitled project'
  }
  writeTarget(p, target, value)
  await touch(c, p)
  return rec(c, p, { kind: 'text', target, label: label ?? `Edited ${targetLabel(p, target)}`, before, after: value })
}

// ---------- cards ----------

export async function addCard(c: OpCtx, p: Project, format: Format | undefined, name: string) {
  const card = blankCardDoc(uid('card'), format, () => uid('sec'), name)
  p.cards.push(card)
  await touch(c, p, true)
  await rec(c, p, { kind: 'add', target: `carddoc:${card.id}`, label: `Added the card "${name || 'Unnamed card'}"`, before: '', after: JSON.stringify(card), index: p.cards.length - 1 })
  return card
}

export async function duplicateCard(c: OpCtx, p: Project, cardId: string) {
  const src = needCard(p, cardId)
  const copy: CardDoc = JSON.parse(JSON.stringify(src))
  copy.id = uid('card')
  copy.mode = 'new'
  copy.characterId = null
  copy.characterName = ''
  copy.lastApplied = null
  copy.card.name = src.card.name ? `${src.card.name} copy` : ''
  copy.sections = copy.sections.map(s => ({ ...s, id: uid('sec') }))
  copy.card.greetings = copy.card.greetings.map(g => ({ ...g, id: uid('g') }))
  const index = p.cards.indexOf(src) + 1
  p.cards.splice(index, 0, copy)
  await touch(c, p, true)
  await rec(c, p, { kind: 'add', target: `carddoc:${copy.id}`, label: `Copied the card "${cardDisplayName(src)}"`, before: '', after: JSON.stringify(copy), index })
  return copy
}

export async function removeCard(c: OpCtx, p: Project, cardId: string) {
  if (p.cards.length <= 1) throw new OpError('A project needs at least one card.')
  const index = p.cards.findIndex(x => x.id === cardId)
  if (index < 0) throw new OpError('No card with that id.')
  const [card] = p.cards.splice(index, 1)
  const links = p.rel.links.filter(l => l.from === cardId || l.to === cardId)
  p.rel.links = p.rel.links.filter(l => !links.includes(l))
  const pos = p.rel.pos[cardId]
  delete p.rel.pos[cardId]
  const ids = [...card.sections.map(s => `section:${s.id}`), ...card.card.greetings.map(g => `greeting:${g.id}`), `card:${cardId}`, `raw:${cardId}`]
  p.proposals = p.proposals.filter(pr => !ids.some(i => pr.target.startsWith(i)))
  await touch(c, p, true)
  await rec(c, p, { kind: 'remove', target: `carddoc:${cardId}`, label: `Removed the card "${cardDisplayName(card)}"`, before: JSON.stringify({ card, links, pos }), after: '', index })
}

export async function moveCard(c: OpCtx, p: Project, cardId: string, toIndex: number) {
  const from = p.cards.findIndex(x => x.id === cardId)
  if (from < 0) throw new OpError('No card with that id.')
  const to = Math.max(0, Math.min(p.cards.length - 1, toIndex))
  if (from === to) return
  const [card] = p.cards.splice(from, 1)
  p.cards.splice(to, 0, card)
  await touch(c, p)
  await rec(c, p, { kind: 'move', target: `carddoc:${cardId}`, label: `Moved the card "${cardDisplayName(card)}"`, before: String(from), after: String(to) })
}

// ---------- sections ----------

export async function addSection(c: OpCtx, p: Project, cardId: string | null, title: string, body: string, afterId: string | null) {
  const card = needCard(p, cardId)
  const s: Section = { id: uid('sec'), title: title.trim() || 'New section', body }
  let index = card.sections.length
  if (afterId === '') index = 0
  else if (afterId) {
    const i = card.sections.findIndex(x => x.id === afterId)
    if (i >= 0) index = i + 1
  }
  card.sections.splice(index, 0, s)
  await touch(c, p)
  await rec(c, p, { kind: 'add', target: `section:${s.id}`, label: `Added section "${s.title}"${p.cards.length > 1 ? ` to ${cardDisplayName(card)}` : ''}`, before: '', after: JSON.stringify({ cardId: card.id, item: s }), index })
  return s
}

export async function removeSection(c: OpCtx, p: Project, id: string) {
  const hit = findSection(p, id)
  if (!hit) throw new OpError('No section with that id.')
  const [card, s] = hit
  const index = card.sections.indexOf(s)
  card.sections.splice(index, 1)
  p.proposals = p.proposals.filter(x => !x.target.startsWith(`section:${id}:`))
  await touch(c, p)
  await rec(c, p, { kind: 'remove', target: `section:${id}`, label: `Removed section "${s.title}"${p.cards.length > 1 ? ` from ${cardDisplayName(card)}` : ''}`, before: JSON.stringify({ cardId: card.id, item: s }), after: '', index })
  return s
}

export async function moveSection(c: OpCtx, p: Project, id: string, toIndex: number) {
  const hit = findSection(p, id)
  if (!hit) throw new OpError('No section with that id.')
  const [card, s] = hit
  const from = card.sections.indexOf(s)
  const to = Math.max(0, Math.min(card.sections.length - 1, toIndex))
  if (from === to) return
  card.sections.splice(from, 1)
  card.sections.splice(to, 0, s)
  await touch(c, p)
  await rec(c, p, { kind: 'move', target: `section:${id}`, label: `Moved section "${s.title}"`, before: String(from), after: String(to) })
}

// ---------- greetings ----------

export async function addGreeting(c: OpCtx, p: Project, cardId: string | null, text: string) {
  const card = needCard(p, cardId)
  const g: Greeting = { id: uid('g'), text }
  card.card.greetings.push(g)
  await touch(c, p)
  await rec(c, p, { kind: 'add', target: `greeting:${g.id}`, label: `Added alternate greeting ${card.card.greetings.length}${p.cards.length > 1 ? ` to ${cardDisplayName(card)}` : ''}`, before: '', after: JSON.stringify({ cardId: card.id, item: g }), index: card.card.greetings.length - 1 })
  return g
}

export async function removeGreeting(c: OpCtx, p: Project, id: string) {
  const hit = findGreeting(p, id)
  if (!hit) throw new OpError('No greeting with that id.')
  const [card, g] = hit
  const index = card.card.greetings.indexOf(g)
  card.card.greetings.splice(index, 1)
  p.proposals = p.proposals.filter(x => x.target !== `greeting:${id}`)
  await touch(c, p)
  await rec(c, p, { kind: 'remove', target: `greeting:${id}`, label: `Removed alternate greeting ${index + 1}${p.cards.length > 1 ? ` from ${cardDisplayName(card)}` : ''}`, before: JSON.stringify({ cardId: card.id, item: g }), after: '', index })
}

// ---------- lore ----------

export function needBook(p: Project, bookId: string | null | undefined): LoreBook {
  const b = bookId ? bookById(p, bookId) : p.lorebooks[0]
  if (!b) throw new OpError(bookId ? `No lorebook with id ${bookId}.` : 'This project has no lorebook.')
  return b
}

/** History payload for an entry, so undo puts it back in the right book. */
const entryRec = (book: LoreBook, e: LoreEntry) => JSON.stringify({ bookId: book.id, item: e })
function entryFromRec(p: Project, raw: string): [LoreBook, LoreEntry] {
  const v = JSON.parse(raw)
  if (v && v.item && typeof v.bookId === 'string') return [bookById(p, v.bookId) ?? p.lorebooks[0], v.item]
  return [p.lorebooks[0], v]
}

export async function addEntry(c: OpCtx, p: Project, template: string, title: string, extra?: Partial<LoreEntry>, bookId?: string | null) {
  const book = needBook(p, bookId)
  const e: LoreEntry = { ...blankEntry(uid('lore'), template, title), ...(extra || {}) }
  book.entries.push(e)
  await touch(c, p)
  await rec(c, p, { kind: 'add', target: `lore:${e.id}`, label: `Added lore entry "${e.title || 'Untitled'}"${p.lorebooks.length > 1 ? ` to ${bookDisplayName(p, book)}` : ''}`, before: '', after: entryRec(book, e), index: book.entries.length - 1 })
  return e
}

export async function removeEntry(c: OpCtx, p: Project, id: string) {
  const hit = findEntry(p, id)
  if (!hit) throw new OpError('No lore entry with that id.')
  const [book, e] = hit
  const index = book.entries.indexOf(e)
  book.entries.splice(index, 1)
  p.proposals = p.proposals.filter(x => !x.target.startsWith(`lore:${id}:`))
  await touch(c, p)
  await rec(c, p, { kind: 'remove', target: `lore:${id}`, label: `Removed lore entry "${e.title || 'Untitled'}"`, before: entryRec(book, e), after: '', index })
}

export async function moveEntry(c: OpCtx, p: Project, id: string, toIndex: number) {
  const hit = findEntry(p, id)
  if (!hit) throw new OpError('No lore entry with that id.')
  const [book, e] = hit
  const from = book.entries.indexOf(e)
  const to = Math.max(0, Math.min(book.entries.length - 1, toIndex))
  if (from === to) return
  book.entries.splice(from, 1)
  book.entries.splice(to, 0, e)
  await touch(c, p)
  await rec(c, p, { kind: 'move', target: `lore:${id}`, label: `Moved lore entry "${e.title || 'Untitled'}"`, before: String(from), after: String(to) })
}

/** Moves an entry into another lorebook (as a remove + add pair in history, undone together via the move record). */
export async function moveEntryToBook(c: OpCtx, p: Project, id: string, bookId: string) {
  const hit = findEntry(p, id)
  if (!hit) throw new OpError('No lore entry with that id.')
  const [from, e] = hit
  const to = needBook(p, bookId)
  if (from === to) return
  from.entries.splice(from.entries.indexOf(e), 1)
  to.entries.push(e)
  e.remoteId = null
  await touch(c, p, true)
  await rec(c, p, { kind: 'text', target: `lorehome:${id}`, label: `Moved "${e.title || 'Untitled'}" to ${bookDisplayName(p, to)}`, before: from.id, after: to.id })
}

export async function addBook(c: OpCtx, p: Project, name: string) {
  const book = blankBook(uid('book'), name.trim())
  p.lorebooks.push(book)
  await touch(c, p, true)
  await rec(c, p, { kind: 'add', target: `book:${book.id}`, label: `Added the lorebook "${bookDisplayName(p, book)}"`, before: '', after: JSON.stringify(book), index: p.lorebooks.length - 1 })
  return book
}

export async function removeBook(c: OpCtx, p: Project, bookId: string) {
  if (p.lorebooks.length <= 1) throw new OpError('A project keeps at least one lorebook. Clear its entries instead.')
  const book = needBook(p, bookId)
  const index = p.lorebooks.indexOf(book)
  p.lorebooks.splice(index, 1)
  const ids = new Set(book.entries.map(e => e.id))
  p.proposals = p.proposals.filter(x => !(x.target.startsWith('lore:') && ids.has(x.target.split(':')[1])))
  await touch(c, p, true)
  await rec(c, p, { kind: 'remove', target: `book:${book.id}`, label: `Removed the lorebook "${bookDisplayName(p, book)}" (${book.entries.length} entr${book.entries.length === 1 ? 'y' : 'ies'})`, before: JSON.stringify(book), after: '', index })
}

const ENTRY_OPTS: Record<string, 'bool' | 'num'> = {
  constant: 'bool', disabled: 'bool', caseSensitive: 'bool', wholeWords: 'bool',
  position: 'num', depth: 'num', order: 'num', probability: 'num', selectiveLogic: 'num',
}

export async function setEntryOpt(c: OpCtx, p: Project, id: string, key: string, value: unknown) {
  const e = findEntry(p, id)?.[1]
  if (!e) throw new OpError('No lore entry with that id.')
  const kind = ENTRY_OPTS[key]
  if (!kind) throw new OpError(`Unknown entry setting ${key}.`)
  const v = kind === 'bool' ? !!value : Number(value)
  if (kind === 'num' && !Number.isFinite(v as number)) throw new OpError(`${key} must be a number.`)
  const before = (e as any)[key]
  if (before === v) return
  ;(e as any)[key] = v
  await touch(c, p)
  await rec(c, p, { kind: 'text', target: `lorefield:${id}:${key}`, label: `${e.title || 'Untitled entry'}: ${key}`, before: JSON.stringify(before), after: JSON.stringify(v) })
}

export async function setLoreOpt(c: OpCtx, p: Project, key: 'linkToCharacter' | 'worldBookId', value: unknown, bookId?: string | null) {
  const book = needBook(p, bookId)
  const before = (book as any)[key]
  const v = key === 'linkToCharacter' ? !!value : (typeof value === 'string' && value ? value : null)
  if (before === v) return
  ;(book as any)[key] = v
  await touch(c, p)
  await rec(c, p, { kind: 'text', target: `bookopt:${book.id}:${key}`, label: key === 'linkToCharacter' ? `Attach ${bookDisplayName(p, book)} to the characters` : 'Target lorebook', before: JSON.stringify(before), after: JSON.stringify(v) })
}

// ---------- relationships ----------

/** Finds a card or extra person by id or by name. Creates an extra person when `create` is set. */
export async function resolveNode(c: OpCtx, p: Project, ref: string, create: boolean): Promise<string> {
  const r = ref.trim()
  if (!r) throw new OpError('Give a name or id.')
  if (cardById(p, r) || p.rel.nodes.some(n => n.id === r)) return r
  const low = r.toLowerCase()
  const card = p.cards.find(x => cardDisplayName(x).toLowerCase() === low || x.card.name.trim().toLowerCase() === low)
  if (card) return card.id
  const node = p.rel.nodes.find(n => n.name.trim().toLowerCase() === low)
  if (node) return node.id
  if (!create) throw new OpError(`No one called "${r}" is on the graph.`)
  return (await addNode(c, p, r, '')).id
}

export async function addNode(c: OpCtx, p: Project, name: string, note: string) {
  const n: RelNode = { id: uid('node'), name: name.trim() || 'Someone', note }
  p.rel.nodes.push(n)
  await touch(c, p)
  await rec(c, p, { kind: 'add', target: `node:${n.id}`, label: `Added ${n.name} to the relationship graph`, before: '', after: JSON.stringify(n), index: p.rel.nodes.length - 1 })
  return n
}

export async function removeNode(c: OpCtx, p: Project, id: string) {
  const index = p.rel.nodes.findIndex(n => n.id === id)
  if (index < 0) throw new OpError('No person with that id on the graph.')
  const [n] = p.rel.nodes.splice(index, 1)
  const links = p.rel.links.filter(l => l.from === id || l.to === id)
  p.rel.links = p.rel.links.filter(l => !links.includes(l))
  const pos = p.rel.pos[id]
  delete p.rel.pos[id]
  await touch(c, p)
  await rec(c, p, { kind: 'remove', target: `node:${id}`, label: `Removed ${n.name} from the relationship graph`, before: JSON.stringify({ item: n, links, pos }), after: '', index })
}

export async function addLink(c: OpCtx, p: Project, from: string, to: string, label: string, reciprocal: boolean) {
  if (from === to) throw new OpError('A relationship needs two different people.')
  const dup = p.rel.links.find(l => ((l.from === from && l.to === to) || (l.reciprocal && reciprocal && l.from === to && l.to === from)) && l.label.trim().toLowerCase() === label.trim().toLowerCase())
  if (dup) return dup
  const l: RelLink = { id: uid('rel'), from, to, label: label.trim(), reciprocal }
  p.rel.links.push(l)
  await touch(c, p)
  await rec(c, p, { kind: 'add', target: `rel:${l.id}`, label: `Linked ${nodeName(p, from)} ${reciprocal ? '↔' : '→'} ${nodeName(p, to)}: ${l.label || 'related'}`, before: '', after: JSON.stringify(l), index: p.rel.links.length - 1 })
  return l
}

export async function removeLink(c: OpCtx, p: Project, id: string) {
  const index = p.rel.links.findIndex(l => l.id === id)
  if (index < 0) throw new OpError('No relationship with that id.')
  const [l] = p.rel.links.splice(index, 1)
  p.proposals = p.proposals.filter(x => !x.target.startsWith(`rel:${id}:`))
  await touch(c, p)
  await rec(c, p, { kind: 'remove', target: `rel:${id}`, label: `Removed ${nodeName(p, l.from)} ${l.reciprocal ? '↔' : '→'} ${nodeName(p, l.to)}: ${l.label || 'related'}`, before: JSON.stringify(l), after: '', index })
}

export async function setLinkOpt(c: OpCtx, p: Project, id: string, key: 'reciprocal' | 'reverse', value: boolean) {
  const l = p.rel.links.find(x => x.id === id)
  if (!l) throw new OpError('No relationship with that id.')
  const before = JSON.stringify(l)
  if (key === 'reverse') { const f = l.from; l.from = l.to; l.to = f }
  else if (l.reciprocal === value) return
  else l.reciprocal = value
  await touch(c, p)
  await rec(c, p, { kind: 'text', target: `relfield:${id}`, label: `${key === 'reverse' ? 'Reversed' : value ? 'Made two-way' : 'Made one-way'}: ${nodeName(p, l.from)} and ${nodeName(p, l.to)}`, before, after: JSON.stringify(l) })
}

export async function setRelOutput(c: OpCtx, p: Project, output: RelOutput) {
  const before = p.rel.output
  if (before === output) return
  p.rel.output = output
  await touch(c, p)
  const words = { cards: 'written into each card', lore: 'one lorebook entry', none: 'not exported' }
  await rec(c, p, { kind: 'text', target: 'relout', label: `Relationships are now ${words[output]}`, before: JSON.stringify(before), after: JSON.stringify(output) })
}

export async function setPositions(userId: string, p: Project, pos: Record<string, { x: number; y: number }>) {
  for (const [id, v] of Object.entries(pos)) if (v && Number.isFinite(v.x) && Number.isFinite(v.y)) p.rel.pos[id] = { x: Math.round(v.x), y: Math.round(v.y) }
  await saveProject(userId, p)
}

// ---------- card-level settings ----------

function cardSnap(card: CardDoc) {
  return JSON.stringify({ sections: card.sections, rawDescription: card.rawDescription, descriptionMode: card.descriptionMode, formatId: card.formatId })
}

async function snapshotChange(c: OpCtx, p: Project, card: CardDoc, label: string, mutate: () => void) {
  const before = cardSnap(card)
  mutate()
  const after = cardSnap(card)
  if (before === after) return
  await touch(c, p)
  await rec(c, p, { kind: 'text', target: `cardsnap:${card.id}`, label, before, after })
}

export async function setFormat(c: OpCtx, p: Project, cardId: string | null, format: Format, addMissingSections: boolean) {
  const card = needCard(p, cardId)
  await snapshotChange(c, p, card, `Switched ${p.cards.length > 1 ? `${cardDisplayName(card)}'s` : 'the'} format to ${format.name}`, () => {
    card.formatId = format.id
    if (addMissingSections) {
      const have = new Set(card.sections.map(s => s.title.trim().toLowerCase()))
      for (const s of format.sections) if (!have.has(s.title.toLowerCase())) card.sections.push({ id: uid('sec'), title: s.title, body: '' })
    }
  })
}

export async function setDescriptionMode(c: OpCtx, p: Project, cardId: string | null, mode: 'sections' | 'raw') {
  const card = needCard(p, cardId)
  await snapshotChange(c, p, card, mode === 'raw' ? 'Switched description to raw text' : 'Switched description to sections', () => { card.descriptionMode = mode })
}

export async function splitRaw(c: OpCtx, p: Project, cardId: string | null) {
  const card = needCard(p, cardId)
  await snapshotChange(c, p, card, `Sorted ${p.cards.length > 1 ? `${cardDisplayName(card)}'s` : 'the'} raw description into sections`, () => {
    const parts = splitDescription(card.rawDescription, () => uid('sec'))
    if (!parts.length) throw new OpError('The raw description is empty.')
    card.sections = parts
    card.rawDescription = ''
    card.descriptionMode = 'sections'
  })
}

export async function setAvatar(c: OpCtx, p: Project, cardId: string | null, dataUrl: string | null) {
  const card = needCard(p, cardId)
  card.avatar = dataUrl
  await touch(c, p, true)
  await rec(c, p, { kind: 'text', target: `cardavatar:${card.id}`, label: `${dataUrl ? 'Set' : 'Removed'} ${p.cards.length > 1 ? `${cardDisplayName(card)}'s` : 'the'} avatar image`, before: '', after: '' })
}

const WHOLE = {
  card: (card: CardDoc) => JSON.stringify(card),
  lore: (p: Project) => JSON.stringify({ lorebooks: p.lorebooks }),
}

/** Replaces one card wholesale (loading a library card) as one undoable change. */
export async function replaceCard(c: OpCtx, p: Project, cardId: string | null, label: string, mutate: (card: CardDoc) => void) {
  const card = needCard(p, cardId)
  const before = WHOLE.card(card)
  mutate(card)
  await touch(c, p, true)
  await rec(c, p, { kind: 'import', target: `cardwhole:${card.id}`, label, before, after: WHOLE.card(card) })
}

export async function replaceLore(c: OpCtx, p: Project, label: string, mutate: () => void) {
  const before = WHOLE.lore(p)
  mutate()
  await touch(c, p, true)
  await rec(c, p, { kind: 'import', target: 'project:lore', label, before, after: WHOLE.lore(p) })
}

// ---------- proposals ----------

export async function propose(c: OpCtx, p: Project, target: string, after: string, reason: string): Promise<Proposal> {
  const current = readTarget(p, target)
  if (current === null) throw new OpError(`Nothing at ${target}.`)
  const existing = p.proposals.find(x => x.target === target)
  if (existing) {
    existing.after = after
    existing.reason = reason || existing.reason
    existing.ts = Date.now()
    await touch(c, p, true)
    return existing
  }
  const pr: Proposal = { id: uid('pr'), target, before: current, after, reason, sessionId: c.sessionId, ts: Date.now() }
  p.proposals.push(pr)
  await touch(c, p, true)
  return pr
}

export async function keepProposal(userId: string, p: Project, id: string, edited: string | null) {
  const pr = p.proposals.find(x => x.id === id)
  if (!pr) throw new OpError('That suggestion is gone.')
  p.proposals = p.proposals.filter(x => x.id !== id)
  const value = edited ?? pr.after
  const changed = edited !== null && edited !== pr.after
  const label = changed ? `Kept Doodle's suggestion for ${targetLabel(p, pr.target)}, with your edits` : `Kept Doodle's suggestion for ${targetLabel(p, pr.target)}`
  const ch = await setText({ userId, author: changed ? 'you' : 'doodle', sessionId: pr.sessionId }, p, pr.target, value, label)
  if (!ch) await saveProject(userId, p, true)
  p.feedback.push(`The user kept your change to ${targetLabel(p, pr.target)}${changed ? ' after editing it' : ''}.`)
}

export async function declineProposal(userId: string, p: Project, id: string) {
  const pr = p.proposals.find(x => x.id === id)
  if (!pr) return
  p.proposals = p.proposals.filter(x => x.id !== id)
  p.feedback.push(`The user declined your suggested change to ${targetLabel(p, pr.target)}. It was: ${pr.after.slice(0, 300)}`)
  await saveProject(userId, p, true)
}

// ---------- revert ----------

function insertAt<T>(arr: T[], index: number | undefined, item: T) {
  const i = typeof index === 'number' ? Math.max(0, Math.min(arr.length, index)) : arr.length
  arr.splice(i, 0, item)
}

/** Older history entries stored the bare item; newer ones store {cardId, item}. */
function unwrap(json: string, p: Project): { card: CardDoc; item: any } {
  const v = JSON.parse(json)
  if (v && typeof v === 'object' && 'item' in v && 'cardId' in v) return { card: cardById(p, v.cardId) ?? p.cards[0], item: v.item }
  return { card: p.cards[0], item: v }
}

export async function revertChange(c: OpCtx, p: Project, changeId: string): Promise<Change> {
  const list = await loadHistory(c.userId, p.id)
  const ch = list.find(x => x.id === changeId)
  if (!ch) throw new OpError('That change is no longer in the history.')
  if (ch.reverted) throw new OpError('That change was already undone.')
  const [kind, id, field] = ch.target.split(':')
  const base = { author: c.author, sessionId: c.sessionId, target: ch.target }
  const undid = `Undid: ${ch.label}`
  let undo: Rec

  if (ch.kind === 'add') {
    if (kind === 'section') {
      const hit = findSection(p, id)
      if (!hit) throw new OpError('That section is already gone.')
      const i = hit[0].sections.indexOf(hit[1])
      hit[0].sections.splice(i, 1)
      undo = { ...base, kind: 'remove', label: undid, before: JSON.stringify({ cardId: hit[0].id, item: hit[1] }), after: '', index: i }
    } else if (kind === 'greeting') {
      const hit = findGreeting(p, id)
      if (!hit) throw new OpError('That greeting is already gone.')
      const i = hit[0].card.greetings.indexOf(hit[1])
      hit[0].card.greetings.splice(i, 1)
      undo = { ...base, kind: 'remove', label: undid, before: JSON.stringify({ cardId: hit[0].id, item: hit[1] }), after: '', index: i }
    } else if (kind === 'lore') {
      const hit = findEntry(p, id)
      if (!hit) throw new OpError('That entry is already gone.')
      const i = hit[0].entries.indexOf(hit[1])
      hit[0].entries.splice(i, 1)
      undo = { ...base, kind: 'remove', label: undid, before: entryRec(hit[0], hit[1]), after: '', index: i }
    } else if (kind === 'book') {
      if (p.lorebooks.length <= 1) throw new OpError('A project keeps at least one lorebook.')
      const i = p.lorebooks.findIndex(x => x.id === id)
      if (i < 0) throw new OpError('That lorebook is already gone.')
      const [b] = p.lorebooks.splice(i, 1)
      undo = { ...base, kind: 'remove', label: undid, before: JSON.stringify(b), after: '', index: i }
    } else if (kind === 'carddoc') {
      if (p.cards.length <= 1) throw new OpError('A project needs at least one card.')
      const i = p.cards.findIndex(x => x.id === id)
      if (i < 0) throw new OpError('That card is already gone.')
      const [card] = p.cards.splice(i, 1)
      const links = p.rel.links.filter(l => l.from === id || l.to === id)
      p.rel.links = p.rel.links.filter(l => !links.includes(l))
      undo = { ...base, kind: 'remove', label: undid, before: JSON.stringify({ card, links, pos: p.rel.pos[id] }), after: '', index: i }
    } else if (kind === 'node') {
      const i = p.rel.nodes.findIndex(x => x.id === id)
      if (i < 0) throw new OpError('That person is already gone.')
      const [n] = p.rel.nodes.splice(i, 1)
      const links = p.rel.links.filter(l => l.from === id || l.to === id)
      p.rel.links = p.rel.links.filter(l => !links.includes(l))
      undo = { ...base, kind: 'remove', label: undid, before: JSON.stringify({ item: n, links, pos: p.rel.pos[id] }), after: '', index: i }
    } else if (kind === 'rel') {
      const i = p.rel.links.findIndex(x => x.id === id)
      if (i < 0) throw new OpError('That relationship is already gone.')
      const [l] = p.rel.links.splice(i, 1)
      undo = { ...base, kind: 'remove', label: undid, before: JSON.stringify(l), after: '', index: i }
    } else throw new OpError('This change cannot be undone.')
  } else if (ch.kind === 'remove') {
    if (kind === 'section') { const { card, item } = unwrap(ch.before, p); insertAt(card.sections, ch.index, item) }
    else if (kind === 'greeting') { const { card, item } = unwrap(ch.before, p); insertAt(card.card.greetings, ch.index, item) }
    else if (kind === 'lore') { const [book, e] = entryFromRec(p, ch.before); insertAt(book.entries, ch.index, e) }
    else if (kind === 'book') insertAt(p.lorebooks, ch.index, JSON.parse(ch.before))
    else if (kind === 'carddoc') {
      const v = JSON.parse(ch.before)
      insertAt(p.cards, ch.index, v.card)
      p.rel.links.push(...(v.links || []))
      if (v.pos) p.rel.pos[v.card.id] = v.pos
    } else if (kind === 'node') {
      const v = JSON.parse(ch.before)
      insertAt(p.rel.nodes, ch.index, v.item)
      p.rel.links.push(...(v.links || []))
      if (v.pos) p.rel.pos[v.item.id] = v.pos
    } else if (kind === 'rel') insertAt(p.rel.links, ch.index, JSON.parse(ch.before))
    else throw new OpError('This change cannot be undone.')
    undo = { ...base, kind: 'add', label: undid, before: '', after: ch.before, index: ch.index }
  } else if (ch.kind === 'move') {
    let arr: Array<{ id: string }>
    if (kind === 'section') arr = findSection(p, id)?.[0].sections ?? []
    else if (kind === 'carddoc') arr = p.cards
    else arr = findEntry(p, id)?.[0].entries ?? []
    const from = arr.findIndex(x => x.id === id)
    if (from < 0) throw new OpError('That item is gone.')
    const [it] = arr.splice(from, 1)
    arr.splice(Math.min(arr.length, Number(ch.before)), 0, it)
    undo = { ...base, kind: 'move', label: undid, before: String(from), after: ch.before }
  } else if (ch.kind === 'text') {
    if (kind === 'cardavatar' || ch.target === 'project:avatar') throw new OpError('Avatar changes cannot be undone from history. Pick the image again.')
    if (kind === 'cardsnap' || ch.target === 'project:snapshot') {
      const card = kind === 'cardsnap' ? needCard(p, id) : p.cards[0]
      const now = cardSnap(card)
      Object.assign(card, JSON.parse(ch.before))
      undo = { ...base, kind: 'text', label: undid, before: now, after: ch.before }
    } else if (kind === 'lorefield') {
      const e = findEntry(p, id)?.[1]
      if (!e) throw new OpError('That entry is gone.')
      const now = (e as any)[field]
      ;(e as any)[field] = JSON.parse(ch.before)
      undo = { ...base, kind: 'text', label: undid, before: JSON.stringify(now), after: ch.before }
    } else if (kind === 'lorebook' && id !== 'name' && field === undefined) {
      // older records: lorebook:<option> on the first book
      const book = p.lorebooks[0]
      const now = (book as any)[id]
      ;(book as any)[id] = JSON.parse(ch.before)
      undo = { ...base, kind: 'text', label: undid, before: JSON.stringify(now), after: ch.before }
    } else if (kind === 'bookopt') {
      const book = needBook(p, id)
      const now = (book as any)[field]
      ;(book as any)[field] = JSON.parse(ch.before)
      undo = { ...base, kind: 'text', label: undid, before: JSON.stringify(now), after: ch.before }
    } else if (kind === 'lorehome') {
      const hit = findEntry(p, id)
      if (!hit) throw new OpError('That entry is gone.')
      const back = needBook(p, ch.before)
      hit[0].entries.splice(hit[0].entries.indexOf(hit[1]), 1)
      back.entries.push(hit[1])
      hit[1].remoteId = null
      undo = { ...base, kind: 'text', label: undid, before: hit[0].id, after: back.id }
    } else if (kind === 'relfield') {
      const i = p.rel.links.findIndex(x => x.id === id)
      if (i < 0) throw new OpError('That relationship is gone.')
      const now = JSON.stringify(p.rel.links[i])
      p.rel.links[i] = JSON.parse(ch.before)
      undo = { ...base, kind: 'text', label: undid, before: now, after: ch.before }
    } else if (kind === 'relout') {
      const now = p.rel.output
      p.rel.output = JSON.parse(ch.before)
      undo = { ...base, kind: 'text', label: undid, before: JSON.stringify(now), after: ch.before }
    } else {
      const now = readTarget(p, ch.target)
      if (now === null) throw new OpError('That field no longer exists.')
      writeTarget(p, ch.target, ch.before)
      undo = { ...base, kind: 'text', label: undid, before: now, after: ch.before }
    }
  } else if (ch.kind === 'import') {
    if (ch.target === 'project:lore') {
      const now = WHOLE.lore(p)
      const prev = JSON.parse(ch.before)
      if (Array.isArray(prev.lorebooks)) p.lorebooks = prev.lorebooks
      else if (prev.lore) p.lorebooks = [{ ...prev.lore, id: p.lorebooks[0]?.id ?? uid('book') }, ...p.lorebooks.slice(1)]
      undo = { ...base, kind: 'import', label: undid, before: now, after: ch.before }
    } else if (kind === 'cardwhole' || ch.target === 'project:card') {
      const card = kind === 'cardwhole' ? needCard(p, id) : p.cards[0]
      const now = WHOLE.card(card)
      const prev = JSON.parse(ch.before)
      if (kind === 'cardwhole') Object.assign(card, prev)
      else Object.assign(card, { card: prev.card, sections: prev.sections, rawDescription: prev.rawDescription, descriptionMode: prev.descriptionMode, mode: prev.mode, characterId: prev.characterId, characterName: prev.characterName })
      undo = { ...base, kind: 'import', label: undid, before: now, after: ch.before }
    } else throw new OpError('This change cannot be undone.')
  } else throw new OpError('This kind of change cannot be undone.')

  ch.reverted = true
  await touch(c, p, true)
  const r = await record(c.userId, p.id, undo)
  await saveHistory(c.userId, p.id, list, true)
  return r
}
