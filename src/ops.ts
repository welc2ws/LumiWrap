// Every change to a project goes through here so it lands in the change history,
// whether it came from the user, Doodle, or an import.
import { loadHistory, record, saveHistory, saveProject } from './store'
import {
  blankEntry,
  readTarget,
  splitDescription,
  targetLabel,
  uid,
  writeTarget,
  type Author,
  type Change,
  type Format,
  type Greeting,
  type LoreEntry,
  type Project,
  type Proposal,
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

export async function setText(c: OpCtx, p: Project, target: string, value: string, label?: string) {
  const before = readTarget(p, target)
  if (before === null) throw new OpError(`Nothing at ${target}.`)
  if (before === value) return null
  if (target === 'card:name' && (p.name === 'Untitled project' || p.name === before)) p.name = value.trim() || 'Untitled project'
  writeTarget(p, target, value)
  await touch(c, p)
  return record(c.userId, p.id, { author: c.author, kind: 'text', target, label: label ?? `Edited ${targetLabel(p, target)}`, before, after: value, sessionId: c.sessionId })
}

// ---------- sections ----------

export async function addSection(c: OpCtx, p: Project, title: string, body: string, afterId: string | null) {
  const s: Section = { id: uid('sec'), title: title.trim() || 'New section', body }
  let index = p.sections.length
  if (afterId === '') index = 0
  else if (afterId) {
    const i = p.sections.findIndex(x => x.id === afterId)
    if (i >= 0) index = i + 1
  }
  p.sections.splice(index, 0, s)
  await touch(c, p)
  await record(c.userId, p.id, { author: c.author, kind: 'add', target: `section:${s.id}`, label: `Added section "${s.title}"`, before: '', after: JSON.stringify(s), sessionId: c.sessionId, index })
  return s
}

export async function removeSection(c: OpCtx, p: Project, id: string) {
  const index = p.sections.findIndex(x => x.id === id)
  if (index < 0) throw new OpError('No section with that id.')
  const [s] = p.sections.splice(index, 1)
  p.proposals = p.proposals.filter(x => !x.target.startsWith(`section:${id}:`))
  await touch(c, p)
  await record(c.userId, p.id, { author: c.author, kind: 'remove', target: `section:${id}`, label: `Removed section "${s.title}"`, before: JSON.stringify(s), after: '', sessionId: c.sessionId, index })
  return s
}

export async function moveSection(c: OpCtx, p: Project, id: string, toIndex: number) {
  const from = p.sections.findIndex(x => x.id === id)
  if (from < 0) throw new OpError('No section with that id.')
  const to = Math.max(0, Math.min(p.sections.length - 1, toIndex))
  if (from === to) return
  const [s] = p.sections.splice(from, 1)
  p.sections.splice(to, 0, s)
  await touch(c, p)
  await record(c.userId, p.id, { author: c.author, kind: 'move', target: `section:${id}`, label: `Moved section "${s.title}"`, before: String(from), after: String(to), sessionId: c.sessionId })
}

// ---------- greetings ----------

export async function addGreeting(c: OpCtx, p: Project, text: string) {
  const g: Greeting = { id: uid('g'), text }
  p.card.greetings.push(g)
  await touch(c, p)
  await record(c.userId, p.id, { author: c.author, kind: 'add', target: `greeting:${g.id}`, label: `Added alternate greeting ${p.card.greetings.length}`, before: '', after: JSON.stringify(g), sessionId: c.sessionId, index: p.card.greetings.length - 1 })
  return g
}

export async function removeGreeting(c: OpCtx, p: Project, id: string) {
  const index = p.card.greetings.findIndex(x => x.id === id)
  if (index < 0) throw new OpError('No greeting with that id.')
  const [g] = p.card.greetings.splice(index, 1)
  p.proposals = p.proposals.filter(x => x.target !== `greeting:${id}`)
  await touch(c, p)
  await record(c.userId, p.id, { author: c.author, kind: 'remove', target: `greeting:${id}`, label: `Removed alternate greeting ${index + 1}`, before: JSON.stringify(g), after: '', sessionId: c.sessionId, index })
}

// ---------- lore ----------

export async function addEntry(c: OpCtx, p: Project, template: string, title: string, extra?: Partial<LoreEntry>) {
  const e: LoreEntry = { ...blankEntry(uid('lore'), template, title), ...(extra || {}) }
  p.lore.entries.push(e)
  await touch(c, p)
  await record(c.userId, p.id, { author: c.author, kind: 'add', target: `lore:${e.id}`, label: `Added lore entry "${e.title || 'Untitled'}"`, before: '', after: JSON.stringify(e), sessionId: c.sessionId, index: p.lore.entries.length - 1 })
  return e
}

export async function removeEntry(c: OpCtx, p: Project, id: string) {
  const index = p.lore.entries.findIndex(x => x.id === id)
  if (index < 0) throw new OpError('No lore entry with that id.')
  const [e] = p.lore.entries.splice(index, 1)
  p.proposals = p.proposals.filter(x => !x.target.startsWith(`lore:${id}:`))
  await touch(c, p)
  await record(c.userId, p.id, { author: c.author, kind: 'remove', target: `lore:${id}`, label: `Removed lore entry "${e.title || 'Untitled'}"`, before: JSON.stringify(e), after: '', sessionId: c.sessionId, index })
}

export async function moveEntry(c: OpCtx, p: Project, id: string, toIndex: number) {
  const from = p.lore.entries.findIndex(x => x.id === id)
  if (from < 0) throw new OpError('No lore entry with that id.')
  const to = Math.max(0, Math.min(p.lore.entries.length - 1, toIndex))
  if (from === to) return
  const [e] = p.lore.entries.splice(from, 1)
  p.lore.entries.splice(to, 0, e)
  await touch(c, p)
  await record(c.userId, p.id, { author: c.author, kind: 'move', target: `lore:${id}`, label: `Moved lore entry "${e.title || 'Untitled'}"`, before: String(from), after: String(to), sessionId: c.sessionId })
}

const ENTRY_OPTS: Record<string, 'bool' | 'num'> = {
  constant: 'bool', disabled: 'bool', caseSensitive: 'bool', wholeWords: 'bool',
  position: 'num', depth: 'num', order: 'num', probability: 'num', selectiveLogic: 'num',
}

export async function setEntryOpt(c: OpCtx, p: Project, id: string, key: string, value: unknown) {
  const e = p.lore.entries.find(x => x.id === id)
  if (!e) throw new OpError('No lore entry with that id.')
  const kind = ENTRY_OPTS[key]
  if (!kind) throw new OpError(`Unknown entry setting ${key}.`)
  const v = kind === 'bool' ? !!value : Number(value)
  if (kind === 'num' && !Number.isFinite(v as number)) throw new OpError(`${key} must be a number.`)
  const before = (e as any)[key]
  if (before === v) return
  ;(e as any)[key] = v
  await touch(c, p)
  await record(c.userId, p.id, { author: c.author, kind: 'text', target: `lorefield:${id}:${key}`, label: `${e.title || 'Untitled entry'}: ${key}`, before: JSON.stringify(before), after: JSON.stringify(v), sessionId: c.sessionId })
}

export async function setLoreOpt(c: OpCtx, p: Project, key: 'linkToCharacter' | 'worldBookId', value: unknown) {
  const before = (p.lore as any)[key]
  const v = key === 'linkToCharacter' ? !!value : (typeof value === 'string' && value ? value : null)
  if (before === v) return
  ;(p.lore as any)[key] = v
  await touch(c, p)
  await record(c.userId, p.id, { author: c.author, kind: 'text', target: `lorebook:${key}`, label: key === 'linkToCharacter' ? 'Link lorebook to character' : 'Target lorebook', before: JSON.stringify(before), after: JSON.stringify(v), sessionId: c.sessionId })
}

// ---------- project-level ----------

function snapshotOf(p: Project) {
  return JSON.stringify({ sections: p.sections, rawDescription: p.rawDescription, descriptionMode: p.descriptionMode, formatId: p.formatId })
}

async function snapshotChange(c: OpCtx, p: Project, label: string, mutate: () => void) {
  const before = snapshotOf(p)
  mutate()
  const after = snapshotOf(p)
  if (before === after) return
  await touch(c, p)
  await record(c.userId, p.id, { author: c.author, kind: 'text', target: 'project:snapshot', label, before, after, sessionId: c.sessionId })
}

export async function setFormat(c: OpCtx, p: Project, format: Format, addMissingSections: boolean) {
  await snapshotChange(c, p, `Switched format to ${format.name}`, () => {
    p.formatId = format.id
    if (addMissingSections) {
      const have = new Set(p.sections.map(s => s.title.trim().toLowerCase()))
      for (const s of format.sections) if (!have.has(s.title.toLowerCase())) p.sections.push({ id: uid('sec'), title: s.title, body: '' })
    }
  })
}

export async function setDescriptionMode(c: OpCtx, p: Project, mode: 'sections' | 'raw') {
  await snapshotChange(c, p, mode === 'raw' ? 'Switched description to raw text' : 'Switched description to sections', () => {
    p.descriptionMode = mode
  })
}

export async function splitRaw(c: OpCtx, p: Project) {
  await snapshotChange(c, p, 'Sorted the raw description into sections', () => {
    const parts = splitDescription(p.rawDescription, () => uid('sec'))
    if (!parts.length) throw new OpError('The raw description is empty.')
    p.sections = parts
    p.rawDescription = ''
    p.descriptionMode = 'sections'
  })
}

export async function setAvatar(c: OpCtx, p: Project, dataUrl: string | null) {
  p.avatar = dataUrl
  await touch(c, p, true)
  await record(c.userId, p.id, { author: c.author, kind: 'text', target: 'project:avatar', label: dataUrl ? 'Set the avatar image' : 'Removed the avatar image', before: '', after: '', sessionId: c.sessionId })
}

const WHOLE = {
  card: (p: Project) => JSON.stringify({ card: p.card, sections: p.sections, rawDescription: p.rawDescription, descriptionMode: p.descriptionMode, mode: p.mode, characterId: p.characterId, characterName: p.characterName }),
  lore: (p: Project) => JSON.stringify({ lore: p.lore }),
}

/** Replaces a large part of the project (loading a card or a lorebook) as one undoable change. */
export async function replaceWhole(c: OpCtx, p: Project, key: 'card' | 'lore', label: string, mutate: () => void) {
  const before = WHOLE[key](p)
  mutate()
  const after = WHOLE[key](p)
  await touch(c, p, true)
  await record(c.userId, p.id, { author: c.author, kind: 'import', target: `project:${key}`, label, before, after, sessionId: c.sessionId })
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
  const label = edited !== null && edited !== pr.after ? `Kept Doodle's suggestion for ${targetLabel(p, pr.target)}, with your edits` : `Kept Doodle's suggestion for ${targetLabel(p, pr.target)}`
  const ch = await setText({ userId, author: edited !== null && edited !== pr.after ? 'you' : 'doodle', sessionId: pr.sessionId }, p, pr.target, value, label)
  if (!ch) await saveProject(userId, p, true)
  p.feedback.push(`The user kept your change to ${targetLabel(p, pr.target)}${edited !== null && edited !== pr.after ? ' after editing it' : ''}.`)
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

export async function revertChange(c: OpCtx, p: Project, changeId: string): Promise<Change> {
  const list = await loadHistory(c.userId, p.id)
  const ch = list.find(x => x.id === changeId)
  if (!ch) throw new OpError('That change is no longer in the history.')
  if (ch.reverted) throw new OpError('That change was already undone.')
  const [kind, id, field] = ch.target.split(':')
  let undo: Omit<Change, 'id' | 'ts' | 'reverted'>
  const base = { author: c.author, sessionId: c.sessionId, target: ch.target }

  if (ch.kind === 'add') {
    if (kind === 'section') {
      const i = p.sections.findIndex(x => x.id === id)
      if (i < 0) throw new OpError('That section is already gone.')
      const [s] = p.sections.splice(i, 1)
      undo = { ...base, kind: 'remove', label: `Undid: ${ch.label}`, before: JSON.stringify(s), after: '', index: i }
    } else if (kind === 'greeting') {
      const i = p.card.greetings.findIndex(x => x.id === id)
      if (i < 0) throw new OpError('That greeting is already gone.')
      const [g] = p.card.greetings.splice(i, 1)
      undo = { ...base, kind: 'remove', label: `Undid: ${ch.label}`, before: JSON.stringify(g), after: '', index: i }
    } else if (kind === 'lore') {
      const i = p.lore.entries.findIndex(x => x.id === id)
      if (i < 0) throw new OpError('That entry is already gone.')
      const [e] = p.lore.entries.splice(i, 1)
      undo = { ...base, kind: 'remove', label: `Undid: ${ch.label}`, before: JSON.stringify(e), after: '', index: i }
    } else throw new OpError('This change cannot be undone.')
  } else if (ch.kind === 'remove') {
    const item = JSON.parse(ch.before)
    if (kind === 'section') insertAt(p.sections, ch.index, item)
    else if (kind === 'greeting') insertAt(p.card.greetings, ch.index, item)
    else if (kind === 'lore') insertAt(p.lore.entries, ch.index, item)
    else throw new OpError('This change cannot be undone.')
    undo = { ...base, kind: 'add', label: `Undid: ${ch.label}`, before: '', after: ch.before, index: ch.index }
  } else if (ch.kind === 'move') {
    const arr: Array<{ id: string }> = kind === 'section' ? p.sections : p.lore.entries
    const from = arr.findIndex(x => x.id === id)
    if (from < 0) throw new OpError('That item is gone.')
    const [it] = arr.splice(from, 1)
    arr.splice(Math.min(arr.length, Number(ch.before)), 0, it)
    undo = { ...base, kind: 'move', label: `Undid: ${ch.label}`, before: String(from), after: ch.before }
  } else if (ch.kind === 'text') {
    if (ch.target === 'project:avatar') throw new OpError('Avatar changes cannot be undone from history. Pick the image again.')
    if (ch.target === 'project:snapshot') {
      const now = snapshotOf(p)
      Object.assign(p, JSON.parse(ch.before))
      undo = { ...base, kind: 'text', label: `Undid: ${ch.label}`, before: now, after: ch.before }
    } else if (kind === 'lorefield') {
      const e = p.lore.entries.find(x => x.id === id)
      if (!e) throw new OpError('That entry is gone.')
      const now = (e as any)[field]
      ;(e as any)[field] = JSON.parse(ch.before)
      undo = { ...base, kind: 'text', label: `Undid: ${ch.label}`, before: JSON.stringify(now), after: ch.before }
    } else if (kind === 'lorebook' && id !== 'name') {
      const now = (p.lore as any)[id]
      ;(p.lore as any)[id] = JSON.parse(ch.before)
      undo = { ...base, kind: 'text', label: `Undid: ${ch.label}`, before: JSON.stringify(now), after: ch.before }
    } else {
      const now = readTarget(p, ch.target)
      if (now === null) throw new OpError('That field no longer exists.')
      writeTarget(p, ch.target, ch.before)
      undo = { ...base, kind: 'text', label: `Undid: ${ch.label}`, before: now, after: ch.before }
    }
  } else if (ch.kind === 'import' && (ch.target === 'project:card' || ch.target === 'project:lore')) {
    const key = ch.target === 'project:card' ? 'card' : 'lore'
    const now = WHOLE[key](p)
    Object.assign(p, JSON.parse(ch.before))
    undo = { ...base, kind: 'import', label: `Undid: ${ch.label}`, before: now, after: ch.before }
  } else throw new OpError('This kind of change cannot be undone.')

  ch.reverted = true
  await touch(c, p, true)
  const rec = await record(c.userId, p.id, undo)
  await saveHistory(c.userId, p.id, list, true)
  return rec
}
