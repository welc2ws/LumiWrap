declare const spindle: import('lumiverse-spindle-types').SpindleAPI

import {
  COMPILED_LABELS,
  DEFAULT_PERSONA,
  SAMPLER_DEFS,
  VERSION,
  blankEntry,
  blankProject,
  bookById,
  bookDisplayName,
  cardById,
  cardDisplayName,
  compileMarkdown,
  compileProjectCard,
  compiledValue,
  relText,
  splitKeys,
  uid,
  type Attachment,
  type CardDoc,
  type CompiledCard,
  type DoodleMessage,
  type Format,
  type LoreEntry,
  type Project,
  type Session,
} from './shared'
import * as store from './store'
import * as ops from './ops'
import * as doodle from './doodle'
import { bytesToBase64, base64ToBytes, cardFromPng, cardJson, dataUrlBytes, embedCardInPng, isPng, loreBookJson, normalizeCardPayload } from './cardfile'

const NEEDED = ['generation', 'characters', 'chats', 'chat_mutation', 'world_books', 'images', 'app_manipulation']

function send(userId: string, payload: Record<string, unknown>) {
  spindle.sendToFrontend(payload, userId)
}

async function pushProject(userId: string, p: Project, withHistory = true) {
  send(userId, { type: 'project', project: p, ...(withHistory ? { history: await store.loadHistory(userId, p.id) } : {}) })
}

async function pushLists(userId: string) {
  send(userId, { type: 'lists', projects: await store.listProjects(userId), sessions: await store.listSessions(userId) })
}

async function needProject(userId: string, id: unknown): Promise<Project> {
  const p = typeof id === 'string' ? await store.loadProject(userId, id) : null
  if (!p) throw new Error('That project could not be found.')
  return p
}

const you = (userId: string): ops.OpCtx => ({ userId, author: 'you', sessionId: null })

// ---------- loading a library card ----------

function fillFromCard(card: CardDoc, c: CompiledCard, newId: () => string) {
  const f = card.card
  f.name = c.name
  f.personality = c.personality
  f.scenario = c.scenario
  f.first_mes = c.first_mes
  f.greetings = c.alternate_greetings.map(text => ({ id: newId(), text }))
  f.mes_example = c.mes_example
  f.creator_notes = c.creator_notes
  f.system_prompt = c.system_prompt
  f.post_history_instructions = c.post_history_instructions
  f.tags = c.tags.join(', ')
  f.creator = c.creator
  f.character_version = c.character_version
  card.rawDescription = c.description
  card.descriptionMode = 'raw'
  card.sections = []
}

function entryFromRemote(e: any): LoreEntry {
  return {
    ...blankEntry(uid('lore'), 'blank', e.comment || ''),
    keys: (e.key || []).join(', '),
    secondary: (e.keysecondary || []).join(', '),
    content: e.content || '',
    constant: !!e.constant,
    disabled: !!e.disabled,
    position: typeof e.position === 'number' ? e.position : 0,
    depth: typeof e.depth === 'number' ? e.depth : 4,
    order: typeof e.order_value === 'number' ? e.order_value : 100,
    probability: typeof e.probability === 'number' ? e.probability : 100,
    selectiveLogic: typeof e.selective_logic === 'number' ? e.selective_logic : 0,
    caseSensitive: !!e.case_sensitive,
    wholeWords: e.match_whole_words !== false,
    remoteId: e.id,
  }
}

function entryFromCardBook(e: any): LoreEntry {
  return {
    ...blankEntry(uid('lore'), 'blank', e.comment || e.name || ''),
    keys: (e.keys || e.key || []).join(', '),
    secondary: (e.secondary_keys || e.keysecondary || []).join(', '),
    content: e.content || '',
    constant: !!e.constant,
    disabled: e.enabled === false || !!e.disable,
    order: typeof e.insertion_order === 'number' ? e.insertion_order : typeof e.order === 'number' ? e.order : 100,
    position: e.position === 'after_char' ? 1 : typeof e.position === 'number' ? e.position : 0,
  }
}

/** Loads a library character into a card. With `asNewCard` it becomes an extra card instead of replacing one. */
async function loadCharacterInto(userId: string, p: Project, cardId: string | null, characterId: string, asNewCard = false) {
  const c = await spindle.characters.get(characterId, userId)
  if (!c) throw new Error('That character is no longer in your library.')
  let target = cardId
  if (asNewCard) {
    const formats = await store.loadFormats(userId)
    target = (await ops.addCard(you(userId), p, formats.find(f => f.enabled), c.name)).id
  }
  await ops.replaceCard(you(userId), p, target, `Loaded "${c.name}" from the library`, card => {
    fillFromCard(card, normalizeCardPayload(c), () => uid('g'))
    card.mode = 'edit'
    card.characterId = c.id
    card.characterName = c.name
  })
  if (p.name === 'Untitled project') { p.name = c.name; await store.saveProject(userId, p, true) }
  return { character: c, cardId: target }
}

/** Loads a library lorebook into one of the project's books, or into a new book when `asNewBook`. */
async function loadWorldBookInto(userId: string, p: Project, worldBookId: string, intoBookId: string | null = null, asNewBook = false) {
  const b = await spindle.world_books.get(worldBookId, userId)
  if (!b) throw new Error('That lorebook is gone.')
  const all: any[] = []
  for (let offset = 0; ; offset += 200) {
    const page = await spindle.world_books.entries.list(b.id, { limit: 200, offset, userId })
    all.push(...page.data)
    if (all.length >= page.total || !page.data.length) break
  }
  // a library book already linked to one of ours is refreshed in place
  const already = p.lorebooks.find(x => x.worldBookId === b.id)
  let target = already ?? (asNewBook ? null : ops.needBook(p, intoBookId))
  if (!target) {
    // the first book is reused while it is still empty and unnamed
    const first = p.lorebooks[0]
    target = !first.entries.length && !first.name && !first.worldBookId ? first : await ops.addBook(you(userId), p, b.name)
  }
  const book = target
  await ops.replaceLore(you(userId), p, `Loaded lorebook "${b.name}" (${all.length} entries)`, () => {
    book.name = b.name
    book.worldBookId = b.id
    book.entries = all.map(entryFromRemote)
  })
  return book
}

// ---------- apply ----------

interface ApplyField { key: keyof CompiledCard; label: string; before: string; after: string; changed: boolean; clears: boolean }
interface ApplyEntry { id: string; title: string; action: 'create' | 'update' | 'same' }
interface RemoteOnly { id: string; title: string }

async function previewCard(userId: string, p: Project, card: CardDoc, formats: Format[]) {
  const compiled = compileProjectCard(p, card, formats)
  const lib = card.mode === 'edit' && card.characterId ? await spindle.characters.get(card.characterId, userId) : null
  const libCard = lib ? normalizeCardPayload(lib) : null
  const fields: ApplyField[] = []
  for (const [key, label] of COMPILED_LABELS) {
    const after = compiledValue(compiled, key)
    const before = libCard ? compiledValue(libCard, key) : ''
    if (!libCard && !after.trim()) continue
    fields.push({ key, label, before, after, changed: before !== after, clears: !!before.trim() && !after.trim() })
  }
  return {
    cardId: card.id,
    name: cardDisplayName(card),
    target: libCard ? { kind: 'update', name: lib!.name, id: lib!.id } : { kind: 'create', name: compiled.name || cardDisplayName(card) },
    fields,
    avatar: !!card.avatar,
    missingCharacter: card.mode === 'edit' && !!card.characterId && !lib,
  }
}

async function applyPreview(userId: string, p: Project) {
  const formats = await store.loadFormats(userId)
  const cards = []
  for (const card of p.cards) cards.push(await previewCard(userId, p, card, formats))
  const relOn = p.rel.output === 'lore' && p.rel.links.length > 0
  const books = []
  for (const lb of p.lorebooks) {
    const isFirst = lb === p.lorebooks[0]
    const entries: ApplyEntry[] = []
    const remoteOnly: RemoteOnly[] = []
    let book: { id: string; name: string } | null = null
    if (lb.worldBookId) {
      const b = await spindle.world_books.get(lb.worldBookId, userId).catch(() => null)
      if (b) book = { id: b.id, name: b.name }
    }
    const remote = new Map<string, any>()
    if (book) {
      const page = await spindle.world_books.entries.list(book.id, { limit: 1000, userId })
      for (const e of page.data) remote.set(e.id, e)
    }
    for (const e of lb.entries) {
      const r = e.remoteId ? remote.get(e.remoteId) : null
      if (!r) { entries.push({ id: e.id, title: e.title || 'Untitled entry', action: 'create' }); continue }
      const same = r.content === e.content.trim() && r.comment === e.title && r.key.join(',') === splitKeys(e.keys).join(',') &&
        r.keysecondary.join(',') === splitKeys(e.secondary).join(',') && r.constant === e.constant && r.disabled === e.disabled &&
        r.position === e.position && r.depth === e.depth && r.order_value === e.order && r.probability === e.probability
      entries.push({ id: e.id, title: e.title || 'Untitled entry', action: same ? 'same' : 'update' })
    }
    if (isFirst && relOn) {
      const r = p.rel.loreRemoteId ? remote.get(p.rel.loreRemoteId) : null
      entries.push({ id: 'rel', title: 'Relationships (from the graph)', action: !r ? 'create' : r.content === relText(p) ? 'same' : 'update' })
    }
    const localRemote = new Set([...lb.entries.map(e => e.remoteId), isFirst ? p.rel.loreRemoteId : null].filter(Boolean))
    for (const [id, e] of remote) if (!localRemote.has(id)) remoteOnly.push({ id, title: e.comment || 'Untitled entry' })
    if (!entries.length && !remoteOnly.length) continue
    books.push({ bookId: lb.id, book, bookName: bookDisplayName(p, lb), entries, remoteOnly, link: lb.linkToCharacter })
  }
  return { projectId: p.id, cards, books }
}

function entryDto(e: LoreEntry) {
  const keys = splitKeys(e.keys)
  const secondary = splitKeys(e.secondary)
  return {
    key: keys, keysecondary: secondary, content: e.content.trim(), comment: e.title,
    constant: e.constant, disabled: e.disabled, position: e.position, depth: e.depth, order_value: e.order,
    probability: e.probability, use_probability: true, selective: secondary.length > 0, selective_logic: e.selectiveLogic,
    case_sensitive: e.caseSensitive, match_whole_words: e.wholeWords,
  }
}

interface CardChoice { cardId: string; fields: string[]; avatar: boolean }

async function applyCommit(userId: string, p: Project, choice: { cards: CardChoice[]; books: string[]; deleteRemote: string[] }) {
  const formats = await store.loadFormats(userId)
  const done: string[] = []
  const applied: Array<{ id: string; worldBookIds: string[] }> = []
  for (const ch of choice.cards) {
    const card = cardById(p, ch.cardId)
    if (!card) continue
    const compiled = compileProjectCard(p, card, formats)
    const picked = new Set(ch.fields)
    const dto: Record<string, unknown> = {}
    for (const [key] of COMPILED_LABELS) if (picked.has(key)) dto[key] = compiled[key]
    let character = card.mode === 'edit' && card.characterId ? await spindle.characters.get(card.characterId, userId) : null
    const label = cardDisplayName(card)
    if (character) {
      if (Object.keys(dto).length) {
        character = await spindle.characters.update(character.id, dto as any, userId)
        done.push(`updated ${label} (${Object.keys(dto).length} field${Object.keys(dto).length === 1 ? '' : 's'})`)
      }
    } else if (picked.size || ch.avatar) {
      const name = (dto.name as string) || compiled.name || label
      character = await spindle.characters.create({ ...(dto as any), name }, userId)
      done.push(`created "${character.name}"`)
      card.mode = 'edit'
      card.characterId = character.id
      card.characterName = character.name
    }
    if (character && ch.avatar && card.avatar) {
      const { bytes, mime } = dataUrlBytes(card.avatar)
      await spindle.characters.setAvatar(character.id, { data: bytes, mime_type: mime, filename: `avatar.${mime.split('/')[1] || 'png'}` }, userId)
      done.push(`set ${label}'s avatar`)
    }
    if (character) {
      card.lastApplied = { at: Date.now(), characterId: character.id, worldBookId: p.lorebooks[0]?.worldBookId ?? null }
      applied.push({ id: character.id, worldBookIds: character.world_book_ids })
    }
  }
  const relOn = p.rel.output === 'lore' && p.rel.links.length > 0
  const want = new Set(choice.books)
  let made = 0, updated = 0, linked = 0
  for (const lb of p.lorebooks) {
    const isFirst = lb === p.lorebooks[0]
    if (!want.has(lb.id) || !(lb.entries.length || (isFirst && relOn))) continue
    let bookId = lb.worldBookId
    if (bookId && !(await spindle.world_books.get(bookId, userId).catch(() => null))) bookId = null
    const name = bookDisplayName(p, lb)
    if (!bookId) {
      const b = await spindle.world_books.create({ name, description: '' }, userId)
      bookId = b.id
      lb.worldBookId = b.id
      if (!lb.name) lb.name = b.name
      done.push(`created lorebook "${b.name}"`)
    } else {
      await spindle.world_books.update(bookId, { name } as any, userId).catch(() => {})
    }
    const target = bookId
    const sync = async (e: LoreEntry, remoteId: string | null) => {
      if (remoteId) {
        const ok = await spindle.world_books.entries.update(remoteId, entryDto(e) as any, userId).then(() => true).catch(() => false)
        if (ok) { updated++; return remoteId }
      }
      const created = await spindle.world_books.entries.create(target, entryDto(e) as any, userId)
      made++
      return created.id
    }
    for (const e of lb.entries) e.remoteId = await sync(e, e.remoteId)
    if (isFirst && relOn) p.rel.loreRemoteId = await sync({ ...blankEntry('rel', 'blank', 'Relationships'), constant: true, content: relText(p) }, p.rel.loreRemoteId)
    if (lb.linkToCharacter) {
      for (const a of applied) {
        if (a.worldBookIds.includes(target)) continue
        a.worldBookIds = [...a.worldBookIds, target]
        await spindle.characters.update(a.id, { world_book_ids: a.worldBookIds }, userId)
        linked++
      }
    }
  }
  for (const id of choice.deleteRemote) await spindle.world_books.entries.delete(id, userId).catch(() => {})
  if (made || updated) done.push(`${made ? `added ${made} ` : ''}${made && updated ? 'and ' : ''}${updated ? `synced ${updated} ` : ''}lore entr${made + updated === 1 ? 'y' : 'ies'}`)
  if (choice.deleteRemote.length) done.push(`deleted ${choice.deleteRemote.length} old entr${choice.deleteRemote.length === 1 ? 'y' : 'ies'}`)
  if (linked) done.push(`attached ${linked} lorebook link${linked === 1 ? '' : 's'} to characters`)
  await store.saveProject(userId, p, true)
  const summary = done.length ? done.join(', ') : 'nothing to change'
  await store.record(userId, p.id, { author: 'you', kind: 'apply', target: 'project:apply', label: `Applied to library: ${summary}`, before: '', after: '', sessionId: null })
  return summary
}

// ---------- Doodle turns ----------

async function startTurn(userId: string, p: Project, s: Session, userMsg: DoodleMessage) {
  await store.saveSession(userId, s)
  await store.saveProject(userId, p, true)
  await pushLists(userId)
  send(userId, { type: 'session', session: s, running: true })
  doodle.runTurn({
    userId, session: s, project: p, userMessage: userMsg,
    send: payload => send(userId, payload),
    pushProject: proj => { pushProject(userId, proj).catch(() => {}) },
  }).catch(err => send(userId, { type: 'error', message: err?.message || String(err) }))
    .finally(() => { pushLists(userId).catch(() => {}) })
}

// ---------- import files ----------

async function cardFromFile(name: string, b64: string) {
  const bytes = base64ToBytes(b64)
  let payload: any
  let avatar: string | null = null
  if (isPng(bytes)) {
    payload = cardFromPng(bytes)
    if (!payload) throw new Error('That PNG has no character data in it.')
    avatar = `data:image/png;base64,${b64}`
  } else {
    const text = new TextDecoder().decode(bytes).replace(/^﻿/, '')
    if (/\.(txt|md)$/i.test(name)) payload = { name: name.replace(/\.(txt|md)$/i, ''), description: text }
    else payload = JSON.parse(text)
  }
  return { card: normalizeCardPayload(payload), avatar }
}

/** Imports a card file as a new project, or as an extra card in an existing one. */
async function importCardFile(userId: string, name: string, b64: string, intoProjectId: string | null) {
  const { card, avatar } = await cardFromFile(name, b64)
  const formats = await store.loadFormats(userId)
  const fmt = formats.find(f => f.enabled)
  let p: Project
  let doc: CardDoc
  if (intoProjectId) {
    p = await needProject(userId, intoProjectId)
    doc = await ops.addCard(you(userId), p, fmt, card.name)
  } else {
    p = blankProject(uid('p'), card.name, fmt, () => uid('sec'))
    doc = p.cards[0]
  }
  fillFromCard(doc, card, () => uid('g'))
  doc.avatar = avatar
  const cb = card.character_book
  if (cb && Array.isArray(cb.entries) && cb.entries.length) {
    // a fresh project fills its first book; an extra card brings its book in as a new one
    const first = p.lorebooks[0]
    const target = !first.entries.length && !first.worldBookId ? first : await ops.addBook(you(userId), p, cb.name || `${card.name} lore`)
    if (!target.name) target.name = cb.name || ''
    target.entries.push(...cb.entries.map(entryFromCardBook))
  }
  await store.saveProject(userId, p, true)
  await store.record(userId, p.id, { author: 'you', kind: 'import', target: 'project:file', label: `Imported ${name}`, before: '', after: '', sessionId: null })
  return { p, doc }
}

function attachmentText(name: string, mime: string, b64: string): string {
  const bytes = base64ToBytes(b64)
  if (isPng(bytes)) {
    const card = cardFromPng(bytes)
    if (card) {
      const c = normalizeCardPayload(card)
      return `Character card "${c.name}"\n\nDescription:\n${c.description}\n\nPersonality: ${c.personality}\nScenario: ${c.scenario}\n\nFirst message:\n${c.first_mes}\n\nExample dialogue:\n${c.mes_example}`
    }
  }
  const text = new TextDecoder().decode(bytes).replace(/^﻿/, '')
  if (/json/.test(mime) || /\.json$/i.test(name)) {
    try {
      const c = normalizeCardPayload(JSON.parse(text))
      return `Character card "${c.name}"\n\nDescription:\n${c.description}\n\nPersonality: ${c.personality}\nScenario: ${c.scenario}\n\nFirst message:\n${c.first_mes}\n\nExample dialogue:\n${c.mes_example}`
    } catch { /* plain JSON, keep as text */ }
  }
  return text.length > 120_000 ? text.slice(0, 120_000) + '\n[cut: file too long]' : text
}

// ---------- handler ----------

async function handle(msg: any, userId: string) {
  switch (msg?.type) {
    case 'init': {
      const [settings, formats, projects, sessions, ui] = await Promise.all([
        store.loadSettings(userId), store.loadFormats(userId), store.listProjects(userId), store.listSessions(userId), store.loadUi(userId),
      ])
      let granted: string[] = []
      try { granted = await spindle.permissions.getGranted() } catch { granted = NEEDED }
      const connections = await spindle.connections.list(userId).then(list => list.map(c => ({ id: c.id, name: c.name, model: c.model, provider: c.provider, isDefault: c.is_default }))).catch(() => [])
      send(userId, {
        type: 'init', version: VERSION, settings, formats, projects, sessions, ui, connections,
        missing: NEEDED.filter(x => !granted.includes(x)),
        defaults: { persona: DEFAULT_PERSONA, body: doodle.BUILTIN_BODY, samplers: SAMPLER_DEFS },
      })
      return
    }
    case 'save_ui':
      await store.saveUi(userId, { lastProjectId: msg.lastProjectId ?? null, lastSessionId: msg.lastSessionId ?? null })
      return

    // projects
    case 'project_open': {
      const p = await needProject(userId, msg.id)
      await pushProject(userId, p)
      return
    }
    case 'project_new': {
      const formats = await store.loadFormats(userId)
      const fmt = formats.find(f => f.id === msg.formatId && f.enabled) ?? formats.find(f => f.enabled)
      const p = blankProject(uid('p'), String(msg.name || '').trim(), fmt, () => uid('sec'))
      await store.saveProject(userId, p, true)
      await store.record(userId, p.id, { author: 'you', kind: 'add', target: 'project:new', label: 'Started the project', before: '', after: '', sessionId: null })
      if (typeof msg.characterId === 'string' && msg.characterId) {
        const { character } = await loadCharacterInto(userId, p, p.cards[0].id, msg.characterId)
        if (msg.withLore && character.world_book_ids.length) await loadWorldBookInto(userId, p, character.world_book_ids[0]).catch(() => {})
      }
      await pushLists(userId)
      await pushProject(userId, p)
      return
    }
    case 'project_duplicate': {
      const src = await needProject(userId, msg.id)
      const copy: Project = JSON.parse(JSON.stringify(src))
      copy.id = uid('p')
      copy.name = `${src.name} copy`
      copy.createdAt = Date.now()
      copy.sessionIds = []
      copy.defaultSessionId = null
      copy.proposals = []
      for (const card of copy.cards) card.lastApplied = null
      await store.saveProject(userId, copy, true)
      await store.record(userId, copy.id, { author: 'you', kind: 'add', target: 'project:new', label: `Copied from "${src.name}"`, before: '', after: '', sessionId: null })
      await pushLists(userId)
      await pushProject(userId, copy)
      return
    }
    case 'rename_project': {
      const p = await needProject(userId, msg.id)
      await ops.setText(you(userId), p, 'project:name', String(msg.name || ''))
      await store.saveProject(userId, p, true)
      await pushLists(userId)
      await pushProject(userId, p)
      return
    }
    case 'project_delete': {
      await store.deleteProject(userId, String(msg.id))
      await pushLists(userId)
      return
    }
    case 'import_card_file': {
      const into = typeof msg.intoProjectId === 'string' && msg.intoProjectId ? msg.intoProjectId : null
      const { p, doc } = await importCardFile(userId, String(msg.name || 'card'), String(msg.data || ''), into)
      await pushLists(userId)
      await pushProject(userId, p)
      send(userId, { type: 'focus_card', projectId: p.id, cardId: doc.id })
      send(userId, { type: 'toast', text: into ? `Added "${cardDisplayName(doc)}" as a new card.` : `Imported "${cardDisplayName(doc)}" as a new project.` })
      return
    }

    // edits from the user
    case 'edit_text': {
      const p = await needProject(userId, msg.projectId)
      await ops.setText(you(userId), p, String(msg.target), String(msg.value ?? ''))
      if (msg.target === 'project:name' || /^card:[^:]+:name$/.test(String(msg.target))) { await store.saveProject(userId, p, true); await pushLists(userId) }
      send(userId, { type: 'history', projectId: p.id, history: await store.loadHistory(userId, p.id) })
      return
    }
    case 'op': {
      const p = await needProject(userId, msg.projectId)
      const c = you(userId)
      const o = msg.op || {}
      switch (o.kind) {
        case 'add_section': await ops.addSection(c, p, o.cardId ?? null, String(o.title || 'New section'), '', o.afterId ?? null); break
        case 'remove_section': await ops.removeSection(c, p, String(o.id)); break
        case 'move_section': await ops.moveSection(c, p, String(o.id), Number(o.to)); break
        case 'add_greeting': await ops.addGreeting(c, p, o.cardId ?? null, ''); break
        case 'remove_greeting': await ops.removeGreeting(c, p, String(o.id)); break
        case 'add_entry': await ops.addEntry(c, p, String(o.template || 'blank'), String(o.title || ''), undefined, o.bookId ?? null); break
        case 'add_book': {
          const b = await ops.addBook(c, p, String(o.name || ''))
          send(userId, { type: 'focus_book', projectId: p.id, bookId: b.id })
          break
        }
        case 'remove_book': await ops.removeBook(c, p, String(o.bookId)); break
        case 'entry_to_book': await ops.moveEntryToBook(c, p, String(o.id), String(o.bookId)); break
        case 'remove_entry': await ops.removeEntry(c, p, String(o.id)); break
        case 'move_entry': await ops.moveEntry(c, p, String(o.id), Number(o.to)); break
        case 'entry_opt': await ops.setEntryOpt(c, p, String(o.id), String(o.key), o.value); break
        case 'lore_opt': await ops.setLoreOpt(c, p, o.key, o.value, o.bookId ?? null); break
        case 'set_format': {
          const f = (await store.loadFormats(userId)).find(x => x.id === o.formatId)
          if (!f) throw new Error('Unknown format.')
          await ops.setFormat(c, p, o.cardId ?? null, f, !!o.addMissing)
          break
        }
        case 'description_mode': await ops.setDescriptionMode(c, p, o.cardId ?? null, o.mode === 'raw' ? 'raw' : 'sections'); break
        case 'split_raw': await ops.splitRaw(c, p, o.cardId ?? null); break
        case 'set_avatar': await ops.setAvatar(c, p, o.cardId ?? null, typeof o.dataUrl === 'string' && o.dataUrl ? o.dataUrl : null); break
        case 'load_character': {
          const { cardId } = await loadCharacterInto(userId, p, o.cardId ?? null, String(o.characterId), o.asNewCard === true)
          if (o.asNewCard && cardId) send(userId, { type: 'focus_card', projectId: p.id, cardId })
          break
        }
        case 'load_world_book': {
          const b = await loadWorldBookInto(userId, p, String(o.worldBookId), o.bookId ?? null, o.asNewBook === true)
          send(userId, { type: 'focus_book', projectId: p.id, bookId: b.id })
          break
        }
        case 'unlink_character':
          await ops.replaceCard(c, p, o.cardId ?? null, 'Switched to making a new card', card => { card.mode = 'new'; card.characterId = null; card.characterName = '' })
          break
        case 'unlink_lorebook':
          {
            const book = ops.needBook(p, o.bookId ?? null)
            await ops.replaceLore(c, p, `Detached ${bookDisplayName(p, book)} (next apply makes a new one)`, () => {
              book.worldBookId = null
              for (const e of book.entries) e.remoteId = null
              if (book === p.lorebooks[0]) p.rel.loreRemoteId = null
            })
          }
          break
        case 'add_card': {
          const formats = await store.loadFormats(userId)
          const card = await ops.addCard(c, p, formats.find(f => f.id === o.formatId && f.enabled) ?? formats.find(f => f.enabled), String(o.name || ''))
          send(userId, { type: 'focus_card', projectId: p.id, cardId: card.id })
          break
        }
        case 'duplicate_card': {
          const card = await ops.duplicateCard(c, p, String(o.cardId))
          send(userId, { type: 'focus_card', projectId: p.id, cardId: card.id })
          break
        }
        case 'remove_card': await ops.removeCard(c, p, String(o.cardId)); break
        case 'move_card': await ops.moveCard(c, p, String(o.cardId), Number(o.to)); break
        case 'add_node': await ops.addNode(c, p, String(o.name || ''), String(o.note || '')); break
        case 'remove_node': await ops.removeNode(c, p, String(o.id)); break
        case 'add_link': {
          const from = await ops.resolveNode(c, p, String(o.from || ''), true)
          const to = await ops.resolveNode(c, p, String(o.to || ''), true)
          await ops.addLink(c, p, from, to, String(o.label || ''), o.reciprocal !== false)
          break
        }
        case 'remove_link': await ops.removeLink(c, p, String(o.id)); break
        case 'link_opt': await ops.setLinkOpt(c, p, String(o.id), o.key === 'reverse' ? 'reverse' : 'reciprocal', !!o.value); break
        case 'rel_output': await ops.setRelOutput(c, p, o.output === 'lore' ? 'lore' : o.output === 'none' ? 'none' : 'cards'); break
        case 'rel_positions':
          await ops.setPositions(userId, p, o.pos || {})
          return
        default: throw new Error(`Unknown edit ${o.kind}`)
      }
      await pushProject(userId, p)
      await pushLists(userId)
      return
    }
    case 'revert': {
      const p = await needProject(userId, msg.projectId)
      await ops.revertChange(you(userId), p, String(msg.changeId))
      await pushProject(userId, p)
      return
    }
    case 'proposal_keep': {
      const p = await needProject(userId, msg.projectId)
      await ops.keepProposal(userId, p, String(msg.id), typeof msg.edited === 'string' ? msg.edited : null)
      await pushProject(userId, p)
      return
    }
    case 'proposal_keep_all': {
      const p = await needProject(userId, msg.projectId)
      const scope = ['lore', 'sheet', 'rel'].includes(msg.scope) ? msg.scope : 'all'
      const kind = (t: string) => t.startsWith('lore:') ? 'lore' : t.startsWith('rel:') || t.startsWith('node:') ? 'rel' : 'sheet'
      for (const pr of [...p.proposals]) if (scope === 'all' || kind(pr.target) === scope) await ops.keepProposal(userId, p, pr.id, null)
      await pushProject(userId, p)
      return
    }
    case 'proposal_decline': {
      const p = await needProject(userId, msg.projectId)
      await ops.declineProposal(userId, p, String(msg.id))
      await pushProject(userId, p)
      return
    }

    // comments
    case 'comment_add': {
      const p = await needProject(userId, msg.projectId)
      p.comments.push({ id: uid('cm'), target: String(msg.target), quote: String(msg.quote || '').slice(0, 2000), thread: [{ author: 'you', text: String(msg.text || ''), ts: Date.now() }], resolved: false })
      await store.saveProject(userId, p, true)
      await pushProject(userId, p, false)
      return
    }
    case 'comment_reply': {
      const p = await needProject(userId, msg.projectId)
      const cm = p.comments.find(x => x.id === msg.id)
      if (cm) { cm.thread.push({ author: 'you', text: String(msg.text || ''), ts: Date.now() }); cm.resolved = false }
      await store.saveProject(userId, p, true)
      await pushProject(userId, p, false)
      return
    }
    case 'comment_resolve': {
      const p = await needProject(userId, msg.projectId)
      const cm = p.comments.find(x => x.id === msg.id)
      if (cm) cm.resolved = msg.resolved !== false
      await store.saveProject(userId, p, true)
      await pushProject(userId, p, false)
      return
    }
    case 'comment_delete': {
      const p = await needProject(userId, msg.projectId)
      p.comments = p.comments.filter(x => x.id !== msg.id)
      await store.saveProject(userId, p, true)
      await pushProject(userId, p, false)
      return
    }

    // library
    case 'list_characters': {
      const res = await spindle.characters.list({ limit: 80, ...(msg.search ? { search: String(msg.search).slice(0, 200) } : {}), userId })
      send(userId, { type: 'characters', requestId: msg.requestId, total: res.total, data: res.data.map(c => ({ id: c.id, name: c.name, image_id: c.image_id, avatar_url: c.avatar_url ?? null, tags: c.tags.slice(0, 6), updated_at: c.updated_at, books: c.world_book_ids.length })) })
      return
    }
    case 'list_world_books': {
      const res = await spindle.world_books.list({ limit: 200, userId })
      send(userId, { type: 'world_books', requestId: msg.requestId, data: res.data.map(b => ({ id: b.id, name: b.name, updated_at: b.updated_at })) })
      return
    }
    case 'list_chats': {
      const res = await spindle.chats.list({ limit: 60, ...(msg.characterId ? { characterId: String(msg.characterId) } : {}), userId })
      const names = new Map<string, string>()
      for (const ch of res.data) {
        if (!names.has(ch.character_id)) names.set(ch.character_id, (await spindle.characters.get(ch.character_id, userId).catch(() => null))?.name ?? 'Unknown')
      }
      send(userId, { type: 'chats', requestId: msg.requestId, data: res.data.map(ch => ({ id: ch.id, name: ch.name, character_id: ch.character_id, characterName: names.get(ch.character_id), updated_at: ch.updated_at })) })
      return
    }
    case 'chat_length': {
      let n = 0
      try { n = (await spindle.chat.getMessages(String(msg.chatId), { light: true, includeExtra: false } as any)).length } catch { n = (await spindle.chat.getMessages(String(msg.chatId))).length }
      send(userId, { type: 'chat_length', requestId: msg.requestId, chatId: msg.chatId, length: n })
      return
    }

    // apply / export
    case 'apply_preview': {
      const p = await needProject(userId, msg.projectId)
      send(userId, { type: 'apply_preview', preview: await applyPreview(userId, p) })
      return
    }
    case 'apply_commit': {
      const p = await needProject(userId, msg.projectId)
      const summary = await applyCommit(userId, p, {
        cards: Array.isArray(msg.cards) ? msg.cards.map((x: any) => ({ cardId: String(x.cardId), fields: Array.isArray(x.fields) ? x.fields.map(String) : [], avatar: x.avatar === true })) : [],
        books: Array.isArray(msg.books) ? msg.books.map(String) : [],
        deleteRemote: Array.isArray(msg.deleteRemote) ? msg.deleteRemote.map(String) : [],
      })
      send(userId, { type: 'applied', projectId: p.id, summary })
      await pushProject(userId, p)
      await pushLists(userId)
      return
    }
    case 'export': {
      const p = await needProject(userId, msg.projectId)
      const formats = await store.loadFormats(userId)
      const card = cardById(p, msg.cardId) ?? p.cards[0]
      const slug = (t: string) => t.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'card'
      const base = slug(cardDisplayName(card))
      if (msg.kind === 'md') send(userId, { type: 'download', name: `${slug(p.name)}.md`, mime: 'text/markdown', text: compileMarkdown(p, formats) })
      else if (msg.kind === 'card_json') send(userId, { type: 'download', name: `${base}.json`, mime: 'application/json', text: JSON.stringify(cardJson(p, card, formats), null, 2) })
      else if (msg.kind === 'lore_json') {
        const book = bookById(p, msg.bookId) ?? p.lorebooks[0]
        send(userId, { type: 'download', name: `${slug(bookDisplayName(p, book))}-lorebook.json`, mime: 'application/json', text: JSON.stringify(loreBookJson(p, book), null, 2) })
      }
      else if (msg.kind === 'card_png') {
        if (!card.avatar) throw new Error('Add an avatar image first. The PNG card is the avatar with the card data inside.')
        const { bytes, mime } = dataUrlBytes(card.avatar)
        if (mime !== 'image/png' || !isPng(bytes)) throw new Error('PNG cards need a PNG avatar. Pick a PNG image as the avatar.')
        send(userId, { type: 'download', name: `${base}.png`, mime: 'image/png', base64: bytesToBase64(embedCardInPng(bytes, cardJson(p, card, formats))) })
      } else throw new Error('Unknown export type.')
      return
    }

    // settings / formats
    case 'save_settings': {
      const settings = await store.saveSettings(userId, msg.settings)
      send(userId, { type: 'settings', settings })
      if (!msg.quiet) send(userId, { type: 'toast', text: 'Saved.' })
      return
    }
    case 'save_formats': {
      const formats = await store.saveFormats(userId, msg.formats)
      send(userId, { type: 'formats', formats })
      return
    }
    case 'storage_usage': {
      send(userId, { type: 'storage_usage', attachments: await store.attachmentBytesUsed(userId) })
      return
    }

    // doodle sessions
    case 'session_new': {
      const s = store.newSession('New chat', msg.projectId ? [String(msg.projectId)] : [])
      await store.saveSession(userId, s)
      if (msg.projectId) {
        const p = await store.loadProject(userId, String(msg.projectId))
        if (p) {
          if (!p.sessionIds.includes(s.id)) p.sessionIds.push(s.id)
          if (!p.defaultSessionId) p.defaultSessionId = s.id
          await store.saveProject(userId, p, true)
        }
      }
      await pushLists(userId)
      send(userId, { type: 'session', session: s, running: false })
      return
    }
    case 'session_open': {
      const s = await store.loadSession(userId, String(msg.id))
      if (!s) throw new Error('That chat is gone.')
      send(userId, { type: 'session', session: s, running: doodle.isRunning(s.id) })
      return
    }
    case 'session_rename': {
      const s = await store.loadSession(userId, String(msg.id))
      if (!s) return
      s.title = String(msg.title || '').trim() || 'Untitled chat'
      await store.saveSession(userId, s)
      await pushLists(userId)
      send(userId, { type: 'session', session: s, running: doodle.isRunning(s.id) })
      return
    }
    case 'session_link': {
      const s = await store.loadSession(userId, String(msg.id))
      const p = await store.loadProject(userId, String(msg.projectId))
      if (!s || !p) return
      if (msg.linked) {
        if (!s.projectIds.includes(p.id)) s.projectIds.push(p.id)
        if (!p.sessionIds.includes(s.id)) p.sessionIds.push(s.id)
        if (!p.defaultSessionId) p.defaultSessionId = s.id
      } else {
        s.projectIds = s.projectIds.filter(x => x !== p.id)
        p.sessionIds = p.sessionIds.filter(x => x !== s.id)
        if (p.defaultSessionId === s.id) p.defaultSessionId = p.sessionIds[0] ?? null
      }
      await store.saveSession(userId, s)
      await store.saveProject(userId, p, true)
      await pushLists(userId)
      await pushProject(userId, p, false)
      send(userId, { type: 'session', session: s, running: doodle.isRunning(s.id) })
      return
    }
    case 'session_default': {
      const p = await needProject(userId, msg.projectId)
      p.defaultSessionId = String(msg.id)
      if (!p.sessionIds.includes(p.defaultSessionId)) p.sessionIds.push(p.defaultSessionId)
      await store.saveProject(userId, p, true)
      await pushProject(userId, p, false)
      return
    }
    case 'session_delete': {
      doodle.stop(String(msg.id))
      const s = await store.loadSession(userId, String(msg.id))
      if (s) {
        for (const pid of s.projectIds) {
          const p = await store.loadProject(userId, pid)
          if (!p) continue
          p.sessionIds = p.sessionIds.filter(x => x !== s.id)
          if (p.defaultSessionId === s.id) p.defaultSessionId = p.sessionIds[0] ?? null
          await store.saveProject(userId, p, true)
        }
      }
      await store.deleteSession(userId, String(msg.id))
      await pushLists(userId)
      return
    }
    case 'session_pin_chat': {
      const s = await store.loadSession(userId, String(msg.id))
      if (!s) return
      s.pinnedChat = msg.chatId ? {
        chatId: String(msg.chatId), chatName: String(msg.chatName || 'Chat'), characterName: String(msg.characterName || ''),
        from: Math.max(0, Number(msg.from) || 0), to: Math.max(0, Number(msg.to) || 0),
      } : null
      await store.saveSession(userId, s)
      send(userId, { type: 'session', session: s, running: doodle.isRunning(s.id) })
      return
    }
    case 'session_clear_summary': {
      const s = await store.loadSession(userId, String(msg.id))
      if (!s) return
      s.summary = ''
      s.summarizedCount = 0
      await store.saveSession(userId, s)
      send(userId, { type: 'session', session: s, running: doodle.isRunning(s.id) })
      return
    }
    case 'session_mode': {
      const s = await store.loadSession(userId, String(msg.id))
      if (!s) return
      s.mode = msg.mode === 'plan' ? 'plan' : 'build'
      await store.saveSession(userId, s)
      send(userId, { type: 'session', session: s, running: doodle.isRunning(s.id) })
      return
    }
    case 'compact_now': {
      const s = await store.loadSession(userId, String(msg.id))
      if (!s) return
      if (doodle.isRunning(s.id)) throw new Error('Wait for Doodle to finish first.')
      const ok = await doodle.compact(userId, s, await store.loadSettings(userId), true, new AbortController().signal)
        .catch(err => { send(userId, { type: 'session', session: s, running: false }); throw err })
      await store.saveSession(userId, s)
      send(userId, { type: 'session', session: s, running: doodle.isRunning(s.id) })
      send(userId, { type: 'toast', text: ok ? 'Older messages summarized.' : 'Nothing old enough to summarize yet.' })
      return
    }
    case 'message_delete': {
      const s = await store.loadSession(userId, String(msg.sessionId))
      if (!s || doodle.isRunning(s.id)) return
      const i = s.messages.findIndex(m => m.id === msg.messageId)
      if (i >= 0) {
        s.messages.splice(i, 1)
        if (i < s.summarizedCount) s.summarizedCount--
      }
      await store.saveSession(userId, s)
      send(userId, { type: 'session', session: s, running: false })
      return
    }
    case 'doodle_send': {
      const p = await needProject(userId, msg.projectId)
      const settings = await store.loadSettings(userId)
      let s = msg.sessionId ? await store.loadSession(userId, String(msg.sessionId)) : null
      if (!s) {
        s = store.newSession('New chat', [p.id])
        if (!p.sessionIds.includes(s.id)) p.sessionIds.push(s.id)
        if (!p.defaultSessionId) p.defaultSessionId = s.id
      }
      if (doodle.isRunning(s.id)) throw new Error('Doodle is still working. Wait or press stop.')
      if (msg.mode === 'plan' || msg.mode === 'build') s.mode = msg.mode
      if (!s.projectIds.includes(p.id)) s.projectIds.push(p.id)
      if (!p.sessionIds.includes(s.id)) p.sessionIds.push(s.id)
      const atts: Attachment[] = []
      let used = settings.attachmentCapBytes ? await store.attachmentBytesUsed(userId) : 0
      for (const a of Array.isArray(msg.attachments) ? msg.attachments : []) {
        const name = String(a.name || 'file')
        const mime = String(a.mime || 'application/octet-stream')
        const b64 = String(a.data || '')
        const size = Math.floor(b64.length * 0.75)
        const isImage = /^image\/(png|jpe?g|webp|gif)$/.test(mime) && !(mime === 'image/png' && (() => { try { return !!cardFromPng(base64ToBytes(b64)) } catch { return false } })())
        const att: Attachment = { id: uid('att'), name, mime, size, kind: isImage ? 'image' : 'text' }
        if (isImage) {
          if (settings.attachmentCapBytes && used + size > settings.attachmentCapBytes) throw new Error(`Attachments would go over your ${Math.round(settings.attachmentCapBytes / 1048576)} MB cap. Delete old chats or raise the cap.`)
          await store.writeAttachment(userId, att.id, `data:${mime};base64,${b64}`)
          used += size
        } else att.text = attachmentText(name, mime, b64)
        atts.push(att)
      }
      const userMsg: DoodleMessage = { id: uid('m'), role: 'user', text: String(msg.text || ''), attachments: atts, tools: [], ts: Date.now() }
      s.messages.push(userMsg)
      await startTurn(userId, p, s, userMsg)
      return
    }
    case 'message_edit': {
      const s = await store.loadSession(userId, String(msg.sessionId))
      if (!s) throw new Error('That chat is gone.')
      if (doodle.isRunning(s.id)) throw new Error('Doodle is still working. Wait or press stop.')
      const i = s.messages.findIndex(m => m.id === msg.messageId && m.role === 'user')
      if (i < 0) throw new Error('That message is gone.')
      const text = String(msg.text || '').trim()
      if (!text) throw new Error('The message is empty.')
      const p = await needProject(userId, msg.projectId)
      const m = s.messages[i]
      m.text = text
      m.ts = Date.now()
      // everything after the edited message is replaced by Doodle's new reply
      s.messages.splice(i + 1)
      if (s.summarizedCount > i) { s.summarizedCount = i; s.summary = '' }
      await startTurn(userId, p, s, m)
      return
    }
    case 'doodle_stop':
      doodle.stop(String(msg.sessionId))
      return
    case 'doodle_answer':
      doodle.settleWaiter(String(msg.id), Array.isArray(msg.answers) ? msg.answers.map((a: unknown) => (Array.isArray(a) ? a.map(String) : [])) : [])
      return
    case 'doodle_approve':
      doodle.settleWaiter(String(msg.id), msg.approved === true)
      return
    case 'attachment_get': {
      const data = await store.readAttachment(userId, String(msg.id))
      send(userId, { type: 'attachment', id: msg.id, data })
      return
    }
    case 'prompt_preview': {
      const p = await needProject(userId, msg.projectId)
      const s = msg.sessionId ? await store.loadSession(userId, String(msg.sessionId)) : null
      const settings = await store.loadSettings(userId)
      const text = doodle.systemPrompt(settings, p, await store.loadFormats(userId), await store.loadHistory(userId, p.id), s ?? store.newSession('', [p.id]), s?.pinnedChat ? '(pinned chat messages go here)' : '')
      send(userId, { type: 'prompt_preview', text })
      return
    }
  }
}

spindle.onFrontendMessage((payload: any, userId: string) => {
  // An unhandled rejection kills the extension worker, so always catch.
  handle(payload, userId).catch((err: any) => {
    const message = err?.message || String(err)
    spindle.log.error(`LumiSheet: ${message}`)
    send(userId, { type: 'error', message, requestType: payload?.type })
  })
})

spindle.log.info(`LumiSheet ${VERSION} backend loaded.`)

