// Per-user storage: settings, formats, projects, change history, Doodle sessions, attachments.
import type { SpindleAPI } from 'lumiverse-spindle-types'
import {
  blankCard,
  mergeFormats,
  normalizeSettings,
  summarizeProject,
  uid,
  type Change,
  type Format,
  type Project,
  type ProjectSummary,
  type Session,
  type SessionSummary,
  type Settings,
} from './shared'

declare const spindle: SpindleAPI

const P = {
  settings: 'settings.json',
  formats: 'formats.json',
  ui: 'ui.json',
  projectIndex: 'projects/index.json',
  project: (id: string) => `projects/${id}.json`,
  history: (id: string) => `history/${id}.json`,
  sessionIndex: 'sessions/index.json',
  session: (id: string) => `sessions/${id}.json`,
  attachment: (id: string) => `attachments/${id}.txt`,
}

export const HISTORY_CAP = 3000

interface UserCache {
  settings?: Settings
  formats?: Format[]
  projects: Map<string, Project>
  histories: Map<string, Change[]>
  sessions: Map<string, Session>
  saveTimers: Map<string, ReturnType<typeof setTimeout>>
}

const caches = new Map<string, UserCache>()

function cache(userId: string): UserCache {
  let c = caches.get(userId)
  if (!c) {
    c = { projects: new Map(), histories: new Map(), sessions: new Map(), saveTimers: new Map() }
    caches.set(userId, c)
  }
  return c
}

const get = <T>(path: string, fallback: T, userId: string) =>
  spindle.userStorage.getJson<T>(path, { fallback, userId }).catch(() => fallback)
const set = (path: string, value: unknown, userId: string) => spindle.userStorage.setJson(path, value, { userId })

function debounce(userId: string, key: string, ms: number, fn: () => Promise<void>) {
  const c = cache(userId)
  const t = c.saveTimers.get(key)
  if (t) clearTimeout(t)
  c.saveTimers.set(key, setTimeout(() => {
    c.saveTimers.delete(key)
    fn().catch(err => spindle.log.error(`LumiSheet save failed (${key}): ${err?.message || err}`))
  }, ms))
}

// ---------- settings / formats / ui ----------

export async function loadSettings(userId: string): Promise<Settings> {
  const c = cache(userId)
  if (!c.settings) c.settings = normalizeSettings(await get(P.settings, {}, userId))
  return c.settings
}

export async function saveSettings(userId: string, raw: unknown): Promise<Settings> {
  const s = normalizeSettings(raw)
  cache(userId).settings = s
  await set(P.settings, s, userId)
  return s
}

export async function loadFormats(userId: string): Promise<Format[]> {
  const c = cache(userId)
  if (!c.formats) c.formats = mergeFormats(await get(P.formats, [], userId))
  return c.formats
}

export async function saveFormats(userId: string, raw: unknown): Promise<Format[]> {
  const f = mergeFormats(raw)
  cache(userId).formats = f
  await set(P.formats, f.map(x => (x.builtin ? { id: x.id, enabled: x.enabled } : x)), userId)
  return f
}

export interface UiState {
  lastProjectId: string | null
  lastSessionId: string | null
}

export const loadUi = (userId: string) => get<UiState>(P.ui, { lastProjectId: null, lastSessionId: null }, userId)
export const saveUi = (userId: string, ui: UiState) => set(P.ui, ui, userId)

// ---------- projects ----------

export async function listProjects(userId: string): Promise<ProjectSummary[]> {
  const list = await get<ProjectSummary[]>(P.projectIndex, [], userId)
  return (Array.isArray(list) ? list : []).sort((a, b) => b.updatedAt - a.updatedAt)
}

async function writeIndex(userId: string, update: (list: ProjectSummary[]) => ProjectSummary[]) {
  const list = await listProjects(userId)
  await set(P.projectIndex, update(list), userId)
}

function repairProject(p: Project): Project {
  p.card = { ...blankCard(), ...(p.card || {}) }
  if (!Array.isArray(p.card.greetings)) p.card.greetings = []
  if (!Array.isArray(p.sections)) p.sections = []
  if (!p.lore) p.lore = { name: '', worldBookId: null, linkToCharacter: true, entries: [] }
  if (!Array.isArray(p.lore.entries)) p.lore.entries = []
  if (!Array.isArray(p.comments)) p.comments = []
  if (!Array.isArray(p.proposals)) p.proposals = []
  if (!Array.isArray(p.feedback)) p.feedback = []
  if (!Array.isArray(p.sessionIds)) p.sessionIds = []
  if (typeof p.rawDescription !== 'string') p.rawDescription = ''
  if (p.descriptionMode !== 'raw') p.descriptionMode = 'sections'
  if (typeof p.instructions !== 'string') p.instructions = ''
  return p
}

export async function loadProject(userId: string, id: string): Promise<Project | null> {
  const c = cache(userId)
  const hit = c.projects.get(id)
  if (hit) return hit
  const p = await get<Project | null>(P.project(id), null, userId)
  if (!p || !p.id) return null
  repairProject(p)
  c.projects.set(id, p)
  return p
}

/** Saves now when `immediate`, otherwise after a short pause so typing does not hammer storage. */
export function saveProject(userId: string, p: Project, immediate = false) {
  p.updatedAt = Date.now()
  cache(userId).projects.set(p.id, p)
  const write = async () => {
    await set(P.project(p.id), p, userId)
    const summary = summarizeProject(p)
    await writeIndex(userId, list => [summary, ...list.filter(x => x.id !== p.id)])
  }
  if (immediate) return write()
  debounce(userId, 'p:' + p.id, 600, write)
  return Promise.resolve()
}

export async function deleteProject(userId: string, id: string) {
  const c = cache(userId)
  c.projects.delete(id)
  c.histories.delete(id)
  await spindle.userStorage.delete(P.project(id), userId).catch(() => {})
  await spindle.userStorage.delete(P.history(id), userId).catch(() => {})
  await writeIndex(userId, list => list.filter(x => x.id !== id))
}

// ---------- history ----------

export async function loadHistory(userId: string, projectId: string): Promise<Change[]> {
  const c = cache(userId)
  const hit = c.histories.get(projectId)
  if (hit) return hit
  const h = await get<Change[]>(P.history(projectId), [], userId)
  const list = Array.isArray(h) ? h : []
  c.histories.set(projectId, list)
  return list
}

export function saveHistory(userId: string, projectId: string, list: Change[], immediate = false) {
  if (list.length > HISTORY_CAP) list.splice(0, list.length - HISTORY_CAP)
  cache(userId).histories.set(projectId, list)
  const write = () => set(P.history(projectId), list, userId)
  if (immediate) return write()
  debounce(userId, 'h:' + projectId, 800, write)
  return Promise.resolve()
}

const COALESCE_MS = 20_000

/** Records a change. Consecutive typing in one field by the user folds into one entry. */
export async function record(userId: string, projectId: string, ch: Omit<Change, 'id' | 'ts' | 'reverted'>): Promise<Change> {
  const list = await loadHistory(userId, projectId)
  const last = list[list.length - 1]
  const now = Date.now()
  if (
    ch.kind === 'text' && ch.author === 'you' && last && last.kind === 'text' && last.author === 'you' &&
    last.target === ch.target && !last.reverted && now - last.ts < COALESCE_MS &&
    !ch.label.startsWith('Undid') && !last.label.startsWith('Undid')
  ) {
    last.after = ch.after
    last.ts = now
    if (last.before === last.after) list.pop()
    saveHistory(userId, projectId, list)
    return last
  }
  const full: Change = { ...ch, id: uid('c'), ts: now, reverted: false }
  list.push(full)
  saveHistory(userId, projectId, list, ch.author !== 'you')
  return full
}

// ---------- sessions ----------

export async function listSessions(userId: string): Promise<SessionSummary[]> {
  const list = await get<SessionSummary[]>(P.sessionIndex, [], userId)
  return (Array.isArray(list) ? list : []).sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function loadSession(userId: string, id: string): Promise<Session | null> {
  const c = cache(userId)
  const hit = c.sessions.get(id)
  if (hit) return hit
  const s = await get<Session | null>(P.session(id), null, userId)
  if (!s || !s.id) return null
  if (!Array.isArray(s.projectIds)) s.projectIds = []
  if (!Array.isArray(s.messages)) s.messages = []
  if (!s.lastSeenChange || typeof s.lastSeenChange !== 'object') s.lastSeenChange = {}
  c.sessions.set(id, s)
  return s
}

export function summarizeSession(s: Session): SessionSummary {
  return { id: s.id, title: s.title, projectIds: s.projectIds, updatedAt: s.updatedAt, messageCount: s.messages.length }
}

export async function saveSession(userId: string, s: Session, immediate = true) {
  s.updatedAt = Date.now()
  cache(userId).sessions.set(s.id, s)
  const write = async () => {
    await set(P.session(s.id), s, userId)
    const list = await listSessions(userId)
    await set(P.sessionIndex, [summarizeSession(s), ...list.filter(x => x.id !== s.id)], userId)
  }
  if (immediate) return write()
  debounce(userId, 's:' + s.id, 500, write)
}

export async function deleteSession(userId: string, id: string) {
  const s = await loadSession(userId, id)
  cache(userId).sessions.delete(id)
  if (s) for (const m of s.messages) for (const a of m.attachments) await spindle.userStorage.delete(P.attachment(a.id), userId).catch(() => {})
  await spindle.userStorage.delete(P.session(id), userId).catch(() => {})
  const list = await listSessions(userId)
  await set(P.sessionIndex, list.filter(x => x.id !== id), userId)
}

export function newSession(title: string, projectIds: string[]): Session {
  const now = Date.now()
  return {
    id: uid('s'), title: title || 'New chat', projectIds, messages: [], summary: '', summarizedCount: 0,
    pinnedChat: null, lastSeenChange: {}, tokensSpent: 0, createdAt: now, updatedAt: now,
  }
}

// ---------- attachments ----------

export const writeAttachment = (userId: string, id: string, dataUrl: string) => spindle.userStorage.write(P.attachment(id), dataUrl, userId)
export const readAttachment = (userId: string, id: string) => spindle.userStorage.read(P.attachment(id), userId).catch(() => '')

export async function attachmentBytesUsed(userId: string): Promise<number> {
  const files = await spindle.userStorage.list('attachments/', userId).catch(() => [] as string[])
  let total = 0
  for (const f of files) {
    const st = await spindle.userStorage.stat(f.startsWith('attachments/') ? f : 'attachments/' + f, userId).catch(() => null)
    if (st?.isFile) total += st.sizeBytes
  }
  return total
}
