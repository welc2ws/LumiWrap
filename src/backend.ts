declare const spindle: import('lumiverse-spindle-types').SpindleAPI

import {
  COMPILED_LABELS,
  DEFAULT_PERSONA,
  SAMPLER_DEFS,
  VERSION,
  blankEntry,
  blankProject,
  compileCard,
  compileMarkdown,
  compiledValue,
  splitKeys,
  summarizeProject,
  uid,
  type Attachment,
  type CompiledCard,
  type DoodleMessage,
  type LoreEntry,
  type Project,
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

function fillFromCard(p: Project, c: CompiledCard & { character_book?: any }, newId: () => string) {
  p.card.name = c.name
  p.card.personality = c.personality
  p.card.scenario = c.scenario
  p.card.first_mes = c.first_mes
  p.card.greetings = c.alternate_greetings.map(text => ({ id: newId(), text }))
  p.card.mes_example = c.mes_example
  p.card.creator_notes = c.creator_notes
  p.card.system_prompt = c.system_prompt
  p.card.post_history_instructions = c.post_history_instructions
  p.card.tags = c.tags.join(', ')
  p.card.creator = c.creator
  p.card.character_version = c.character_version
  p.rawDescription = c.description
  p.descriptionMode = 'raw'
  p.sections = []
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

async function loadCharacterInto(userId: string, p: Project, characterId: string) {
  const c = await spindle.characters.get(characterId, userId)
  if (!c) throw new Error('That character is no longer in your library.')
  await ops.replaceWhole(you(userId), p, 'card', `Loaded "${c.name}" from the library`, () => {
    fillFromCard(p, normalizeCardPayload(c), () => uid('g'))
    p.mode = 'edit'
    p.characterId = c.id
    p.characterName = c.name
  })
  if (p.name === 'Untitled project') { p.name = c.name; await store.saveProject(userId, p, true) }
  return c
}

async function loadWorldBookInto(userId: string, p: Project, worldBookId: string) {
  const b = await spindle.world_books.get(worldBookId, userId)
  if (!b) throw new Error('That lorebook is gone.')
  const all: any[] = []
  for (let offset = 0; ; offset += 200) {
    const page = await spindle.world_books.entries.list(b.id, { limit: 200, offset, userId })
    all.push(...page.data)
    if (all.length >= page.total || !page.data.length) break
  }
  await ops.replaceWhole(you(userId), p, 'lore', `Loaded lorebook "${b.name}" (${all.length} entries)`, () => {
    p.lore = { name: b.name, worldBookId: b.id, linkToCharacter: p.lore.linkToCharacter, entries: all.map(entryFromRemote) }
  })
}

// ---------- apply ----------

interface ApplyField { key: keyof CompiledCard; label: string; before: string; after: string; changed: boolean; clears: boolean }
interface ApplyEntry { id: string; title: string; action: 'create' | 'update' | 'same' }
interface RemoteOnly { id: string; title: string }

async function applyPreview(userId: string, p: Project) {
  const formats = await store.loadFormats(userId)
  const fmt = formats.find(f => f.id === p.formatId)
  const compiled = compileCard(p, fmt)
  const lib = p.mode === 'edit' && p.characterId ? await spindle.characters.get(p.characterId, userId) : null
  const libCard = lib ? normalizeCardPayload(lib) : null
  const fields: ApplyField[] = []
  for (const [key, label] of COMPILED_LABELS) {
    const after = compiledValue(compiled, key)
    const before = libCard ? compiledValue(libCard, key) : ''
    if (!libCard && !after.trim()) continue
    fields.push({ key, label, before, after, changed: before !== after, clears: !!before.trim() && !after.trim() })
  }
  const entries: ApplyEntry[] = []
  const remoteOnly: RemoteOnly[] = []
  let book: { id: string; name: string } | null = null
  if (p.lore.worldBookId) {
    const b = await spindle.world_books.get(p.lore.worldBookId, userId).catch(() => null)
    if (b) book = { id: b.id, name: b.name }
  }
  const remote = new Map<string, any>()
  if (book) {
    const page = await spindle.world_books.entries.list(book.id, { limit: 1000, userId })
    for (const e of page.data) remote.set(e.id, e)
  }
  for (const e of p.lore.entries) {
    const r = e.remoteId ? remote.get(e.remoteId) : null
    if (!r) { entries.push({ id: e.id, title: e.title || 'Untitled entry', action: 'create' }); continue }
    const same = r.content === e.content.trim() && r.comment === e.title && r.key.join(',') === splitKeys(e.keys).join(',') &&
      r.keysecondary.join(',') === splitKeys(e.secondary).join(',') && r.constant === e.constant && r.disabled === e.disabled &&
      r.position === e.position && r.depth === e.depth && r.order_value === e.order && r.probability === e.probability
    entries.push({ id: e.id, title: e.title || 'Untitled entry', action: same ? 'same' : 'update' })
  }
  const localRemote = new Set(p.lore.entries.map(e => e.remoteId).filter(Boolean))
  for (const [id, e] of remote) if (!localRemote.has(id)) remoteOnly.push({ id, title: e.comment || 'Untitled entry' })
  return {
    projectId: p.id,
    target: libCard ? { kind: 'update', name: lib!.name, id: lib!.id } : { kind: 'create', name: compiled.name || p.name },
    fields,
    lore: { book, bookName: p.lore.name || `${compiled.name || p.name} lore`, entries, remoteOnly, link: p.lore.linkToCharacter },
    avatar: !!p.avatar,
    missingCharacter: p.mode === 'edit' && !!p.characterId && !lib,
  }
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

async function applyCommit(userId: string, p: Project, choice: { fields: string[]; lore: boolean; deleteRemote: string[]; avatar: boolean }) {
  const formats = await store.loadFormats(userId)
  const fmt = formats.find(f => f.id === p.formatId)
  const compiled = compileCard(p, fmt)
  const picked = new Set(choice.fields)
  const dto: Record<string, unknown> = {}
  for (const [key] of COMPILED_LABELS) if (picked.has(key)) dto[key] = compiled[key]
  let character = p.mode === 'edit' && p.characterId ? await spindle.characters.get(p.characterId, userId) : null
  const done: string[] = []
  if (character) {
    if (Object.keys(dto).length) {
      character = await spindle.characters.update(character.id, dto as any, userId)
      done.push(`updated ${Object.keys(dto).length} field${Object.keys(dto).length === 1 ? '' : 's'}`)
    }
  } else if (picked.size || choice.avatar || choice.lore) {
    const name = (dto.name as string) || compiled.name || p.name
    character = await spindle.characters.create({ ...(dto as any), name }, userId)
    done.push(`created "${character.name}"`)
    p.mode = 'edit'
    p.characterId = character.id
    p.characterName = character.name
  }
  if (character && choice.avatar && p.avatar) {
    const { bytes, mime } = dataUrlBytes(p.avatar)
    await spindle.characters.setAvatar(character.id, { data: bytes, mime_type: mime, filename: `avatar.${mime.split('/')[1] || 'png'}` }, userId)
    done.push('set the avatar')
  }
  if (choice.lore && p.lore.entries.length) {
    let bookId = p.lore.worldBookId
    if (bookId && !(await spindle.world_books.get(bookId, userId).catch(() => null))) bookId = null
    if (!bookId) {
      const b = await spindle.world_books.create({ name: p.lore.name || `${compiled.name || p.name} lore`, description: '' }, userId)
      bookId = b.id
      p.lore.worldBookId = b.id
      if (!p.lore.name) p.lore.name = b.name
      done.push(`created lorebook "${b.name}"`)
    } else if (p.lore.name) {
      await spindle.world_books.update(bookId, { name: p.lore.name } as any, userId).catch(() => {})
    }
    let made = 0, updated = 0
    for (const e of p.lore.entries) {
      if (e.remoteId) {
        const ok = await spindle.world_books.entries.update(e.remoteId, entryDto(e) as any, userId).then(() => true).catch(() => false)
        if (ok) { updated++; continue }
      }
      const created = await spindle.world_books.entries.create(bookId, entryDto(e) as any, userId)
      e.remoteId = created.id
      made++
    }
    for (const id of choice.deleteRemote) await spindle.world_books.entries.delete(id, userId).catch(() => {})
    if (made || updated) done.push(`${made ? `added ${made} ` : ''}${made && updated ? 'and ' : ''}${updated ? `synced ${updated} ` : ''}lore entr${made + updated === 1 ? 'y' : 'ies'}`)
    if (choice.deleteRemote.length) done.push(`deleted ${choice.deleteRemote.length} old entr${choice.deleteRemote.length === 1 ? 'y' : 'ies'}`)
    if (character && p.lore.linkToCharacter && !character.world_book_ids.includes(bookId)) {
      character = await spindle.characters.update(character.id, { world_book_ids: [...character.world_book_ids, bookId] }, userId)
      done.push('linked the lorebook to the character')
    }
  }
  p.lastApplied = { at: Date.now(), characterId: p.characterId, worldBookId: p.lore.worldBookId }
  await store.saveProject(userId, p, true)
  const summary = done.length ? done.join(', ') : 'nothing to change'
  await store.record(userId, p.id, { author: 'you', kind: 'apply', target: 'project:apply', label: `Applied to library: ${summary}`, before: '', after: '', sessionId: null })
  return summary
}

// ---------- import files ----------

async function projectFromCardFile(userId: string, name: string, b64: string) {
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
  const card = normalizeCardPayload(payload)
  const formats = await store.loadFormats(userId)
  const p = blankProject(uid('p'), card.name, formats.find(f => f.enabled), () => uid('sec'))
  fillFromCard(p, card, () => uid('g'))
  p.avatar = avatar
  const book = card.character_book
  if (book && Array.isArray(book.entries)) {
    p.lore.name = book.name || ''
    p.lore.entries = book.entries.map(entryFromCardBook)
  }
  await store.saveProject(userId, p, true)
  await store.record(userId, p.id, { author: 'you', kind: 'import', target: 'project:file', label: `Imported ${name}`, before: '', after: '', sessionId: null })
  return p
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
        const c = await loadCharacterInto(userId, p, msg.characterId)
        if (msg.withLore && c.world_book_ids.length) await loadWorldBookInto(userId, p, c.world_book_ids[0]).catch(() => {})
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
      copy.lastApplied = null
      await store.saveProject(userId, copy, true)
      await store.record(userId, copy.id, { author: 'you', kind: 'add', target: 'project:new', label: `Copied from "${src.name}"`, before: '', after: '', sessionId: null })
      await pushLists(userId)
      await pushProject(userId, copy)
      return
    }
    case 'rename_project': {
      const p = await needProject(userId, msg.id)
      await ops.setText(you(userId), p, 'project:name', String(msg.name || ''))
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
      const p = await projectFromCardFile(userId, String(msg.name || 'card'), String(msg.data || ''))
      await pushLists(userId)
      await pushProject(userId, p)
      send(userId, { type: 'toast', text: `Imported "${p.card.name}" as a new project.` })
      return
    }

    // edits from the user
    case 'edit_text': {
      const p = await needProject(userId, msg.projectId)
      await ops.setText(you(userId), p, String(msg.target), String(msg.value ?? ''))
      if (msg.target === 'project:name' || msg.target === 'card:name') await pushLists(userId)
      send(userId, { type: 'history', projectId: p.id, history: await store.loadHistory(userId, p.id) })
      return
    }
    case 'op': {
      const p = await needProject(userId, msg.projectId)
      const c = you(userId)
      const o = msg.op || {}
      switch (o.kind) {
        case 'add_section': await ops.addSection(c, p, String(o.title || 'New section'), '', o.afterId ?? null); break
        case 'remove_section': await ops.removeSection(c, p, String(o.id)); break
        case 'move_section': await ops.moveSection(c, p, String(o.id), Number(o.to)); break
        case 'add_greeting': await ops.addGreeting(c, p, ''); break
        case 'remove_greeting': await ops.removeGreeting(c, p, String(o.id)); break
        case 'add_entry': await ops.addEntry(c, p, String(o.template || 'blank'), String(o.title || '')); break
        case 'remove_entry': await ops.removeEntry(c, p, String(o.id)); break
        case 'move_entry': await ops.moveEntry(c, p, String(o.id), Number(o.to)); break
        case 'entry_opt': await ops.setEntryOpt(c, p, String(o.id), String(o.key), o.value); break
        case 'lore_opt': await ops.setLoreOpt(c, p, o.key, o.value); break
        case 'set_format': {
          const f = (await store.loadFormats(userId)).find(x => x.id === o.formatId)
          if (!f) throw new Error('Unknown format.')
          await ops.setFormat(c, p, f, !!o.addMissing)
          break
        }
        case 'description_mode': await ops.setDescriptionMode(c, p, o.mode === 'raw' ? 'raw' : 'sections'); break
        case 'split_raw': await ops.splitRaw(c, p); break
        case 'set_avatar': await ops.setAvatar(c, p, typeof o.dataUrl === 'string' && o.dataUrl ? o.dataUrl : null); break
        case 'load_character': await loadCharacterInto(userId, p, String(o.characterId)); break
        case 'load_world_book': await loadWorldBookInto(userId, p, String(o.worldBookId)); break
        case 'unlink_character':
          await ops.replaceWhole(c, p, 'card', 'Switched to making a new card', () => { p.mode = 'new'; p.characterId = null; p.characterName = '' })
          break
        case 'unlink_lorebook':
          await ops.replaceWhole(c, p, 'lore', 'Detached the lorebook (next apply makes a new one)', () => {
            p.lore.worldBookId = null
            for (const e of p.lore.entries) e.remoteId = null
          })
          break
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
      const scope = msg.scope === 'lore' ? 'lore' : msg.scope === 'sheet' ? 'sheet' : 'all'
      for (const pr of [...p.proposals]) {
        const isLore = pr.target.startsWith('lore:')
        if (scope === 'all' || (scope === 'lore') === isLore) await ops.keepProposal(userId, p, pr.id, null)
      }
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
        fields: Array.isArray(msg.fields) ? msg.fields.map(String) : [],
        lore: msg.lore === true,
        deleteRemote: Array.isArray(msg.deleteRemote) ? msg.deleteRemote.map(String) : [],
        avatar: msg.avatar === true,
      })
      send(userId, { type: 'applied', projectId: p.id, summary })
      await pushProject(userId, p)
      await pushLists(userId)
      return
    }
    case 'export': {
      const p = await needProject(userId, msg.projectId)
      const fmt = (await store.loadFormats(userId)).find(f => f.id === p.formatId)
      const base = (p.card.name || p.name).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'card'
      if (msg.kind === 'md') send(userId, { type: 'download', name: `${base}.md`, mime: 'text/markdown', text: compileMarkdown(p, fmt) })
      else if (msg.kind === 'card_json') send(userId, { type: 'download', name: `${base}.json`, mime: 'application/json', text: JSON.stringify(cardJson(p, fmt), null, 2) })
      else if (msg.kind === 'lore_json') send(userId, { type: 'download', name: `${base}-lorebook.json`, mime: 'application/json', text: JSON.stringify(loreBookJson(p), null, 2) })
      else if (msg.kind === 'card_png') {
        if (!p.avatar) throw new Error('Add an avatar image first. The PNG card is the avatar with the card data inside.')
        const { bytes, mime } = dataUrlBytes(p.avatar)
        if (mime !== 'image/png' || !isPng(bytes)) throw new Error('PNG cards need a PNG avatar. Pick a PNG image as the avatar.')
        send(userId, { type: 'download', name: `${base}.png`, mime: 'image/png', base64: bytesToBase64(embedCardInPng(bytes, cardJson(p, fmt))) })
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
    case 'compact_now': {
      const s = await store.loadSession(userId, String(msg.id))
      if (!s) return
      const ok = await doodle.compact(userId, s, await store.loadSettings(userId), true, new AbortController().signal)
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

