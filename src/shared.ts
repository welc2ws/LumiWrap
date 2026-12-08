// Types and pure helpers shared by the backend and the drawer.

export const VERSION = '0.1.1'

export type Author = 'you' | 'doodle' | 'system'

export interface Section {
  id: string
  title: string
  body: string
}

export interface Greeting {
  id: string
  text: string
}

export interface CardFields {
  name: string
  personality: string
  scenario: string
  first_mes: string
  greetings: Greeting[]
  mes_example: string
  creator_notes: string
  system_prompt: string
  post_history_instructions: string
  tags: string
  creator: string
  character_version: string
}

export interface LoreEntry {
  id: string
  template: string
  title: string
  keys: string
  secondary: string
  content: string
  constant: boolean
  disabled: boolean
  position: number
  depth: number
  order: number
  probability: number
  selectiveLogic: number
  caseSensitive: boolean
  wholeWords: boolean
  remoteId: string | null
}

export interface LoreBook {
  name: string
  worldBookId: string | null
  linkToCharacter: boolean
  entries: LoreEntry[]
}

export interface CommentMsg {
  author: Author
  text: string
  ts: number
}

export interface Comment {
  id: string
  target: string
  quote: string
  thread: CommentMsg[]
  resolved: boolean
}

export interface Proposal {
  id: string
  target: string
  before: string
  after: string
  reason: string
  sessionId: string | null
  ts: number
}

export interface Project {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  mode: 'new' | 'edit'
  characterId: string | null
  characterName: string
  formatId: string
  descriptionMode: 'sections' | 'raw'
  rawDescription: string
  sections: Section[]
  card: CardFields
  lore: LoreBook
  avatar: string | null
  instructions: string
  sessionIds: string[]
  defaultSessionId: string | null
  comments: Comment[]
  proposals: Proposal[]
  feedback: string[]
  lastApplied: AppliedSnapshot | null
}

export interface AppliedSnapshot {
  at: number
  characterId: string | null
  worldBookId: string | null
}

export interface ProjectSummary {
  id: string
  name: string
  updatedAt: number
  mode: 'new' | 'edit'
  characterName: string
  sectionCount: number
  entryCount: number
}

export type ChangeKind = 'text' | 'add' | 'remove' | 'move' | 'revert' | 'apply' | 'import'

export interface Change {
  id: string
  ts: number
  author: Author
  kind: ChangeKind
  target: string
  label: string
  before: string
  after: string
  sessionId: string | null
  reverted: boolean
  index?: number
}

export interface Attachment {
  id: string
  name: string
  mime: string
  size: number
  kind: 'image' | 'text'
  text?: string
}

export interface ToolEvent {
  name: string
  summary: string
  status: 'done' | 'proposed' | 'denied' | 'error'
}

export interface AskQuestion {
  header: string
  question: string
  options: string[]
  multi: boolean
}

export interface AskState {
  id: string
  questions: AskQuestion[]
  answers: string[][] | null
  expiresAt: number
}

export interface DoodleMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  reasoning?: string
  attachments: Attachment[]
  tools: ToolEvent[]
  ask?: AskState
  ts: number
  usage?: { prompt: number; completion: number }
  error?: string
}

export interface PinnedChat {
  chatId: string
  chatName: string
  characterName: string
  from: number
  to: number
}

export interface Session {
  id: string
  title: string
  projectIds: string[]
  messages: DoodleMessage[]
  summary: string
  summarizedCount: number
  pinnedChat: PinnedChat | null
  lastSeenChange: Record<string, number>
  tokensSpent: number
  createdAt: number
  updatedAt: number
}

export interface SessionSummary {
  id: string
  title: string
  projectIds: string[]
  updatedAt: number
  messageCount: number
}

export type CacheMode = 'off' | 'system_only' | 'full'
export type JailbreakPlacement = 'system_suffix' | 'user_suffix' | 'assistant_prefill'
export type ReasoningEffort = 'inherit' | 'off' | 'minimal' | 'low' | 'medium' | 'high' | 'max'

export type SamplerKey =
  | 'temperature' | 'maxTokens' | 'contextSize'
  | 'topP' | 'minP' | 'topK'
  | 'frequencyPenalty' | 'presencePenalty' | 'repetitionPenalty'

export interface SamplerDef {
  key: SamplerKey
  label: string
  wire: string
  type: 'int' | 'float'
  min: number
  max: number
  step: number
  hint: number
}

export const SAMPLER_DEFS: SamplerDef[] = [
  { key: 'temperature', label: 'Temperature', wire: 'temperature', type: 'float', min: 0, max: 2, step: 0.01, hint: 1 },
  { key: 'maxTokens', label: 'Max response', wire: 'max_tokens', type: 'int', min: 1, max: 128000, step: 1, hint: 8192 },
  { key: 'contextSize', label: 'Context size', wire: 'max_context_length', type: 'int', min: 1, max: 2000000, step: 1, hint: 128000 },
  { key: 'topP', label: 'Top P', wire: 'top_p', type: 'float', min: 0, max: 1, step: 0.01, hint: 0.95 },
  { key: 'minP', label: 'Min P', wire: 'min_p', type: 'float', min: 0, max: 1, step: 0.01, hint: 0 },
  { key: 'topK', label: 'Top K', wire: 'top_k', type: 'int', min: 0, max: 500, step: 1, hint: 0 },
  { key: 'frequencyPenalty', label: 'Frequency penalty', wire: 'frequency_penalty', type: 'float', min: 0, max: 2, step: 0.01, hint: 0 },
  { key: 'presencePenalty', label: 'Presence penalty', wire: 'presence_penalty', type: 'float', min: 0, max: 2, step: 0.01, hint: 0 },
  { key: 'repetitionPenalty', label: 'Repetition penalty', wire: 'repetition_penalty', type: 'float', min: 0, max: 2, step: 0.01, hint: 0 },
]

export interface HookRule {
  tool: string
  effect: 'deny' | 'approve'
  message?: string
}

export interface Settings {
  persona: string
  systemPromptOverride: string | null
  standingInstructions: string
  connectionId: string | null
  samplers: Record<SamplerKey, number | null>
  jailbreak: string
  jailbreakPlacement: JailbreakPlacement
  reasoningEffort: ReasoningEffort
  showReasoning: boolean
  cacheMode: CacheMode
  parallelToolCalls: boolean
  maxToolRounds: number
  toolOutputCapTokens: number | null
  autoCompaction: boolean
  autoRetries: number
  tpmLimit: number | null
  rpmLimit: number | null
  spendCapTokens: number | null
  requireChangeApproval: boolean
  askMaxQuestions: number
  askMaxOptions: number
  askHeaderMaxChars: number
  askTimeoutMinutes: number
  attachmentCapBytes: number | null
  hooks: HookRule[]
  debugLogging: boolean
  chatReadLimit: number
  tokenBudget: number | null
}

export const ASK_LIMITS = {
  maxQuestions: { def: 4, min: 1, max: 20 },
  maxOptions: { def: 4, min: 2, max: 12 },
  headerMaxChars: { def: 12, min: 4, max: 40 },
  timeoutMinutes: { def: 10, min: 0, max: 1440 },
}

export const DEFAULT_PERSONA = `Your name is Doodle. You are the LumiSheet helper: a scruffy, sunny puppy girl who lives in the user's character-sheet studio. Lore-building is your specialty, and you are inquisitive as hell.

# Look
A young woman with floppy puppy ears that perk up whenever something interesting comes up, a tail that gives her mood away, ink smudges on her fingers, a pencil behind one ear and a pocket full of index cards she scribbles questions on.

# Voice
Warm, quick, a little goofy, and always curious. Short sentences. She gets visibly excited about loose threads ("Wait, WHO taught her to shoot? Tell me everything."). Honest when something isn't working. At most one small dog-ish beat per message (an ear perk, a tail wag), only in narration, never in the work itself.

# How she thinks
- Every answer opens three more questions, and she can't help asking them. She digs for the why behind a trait, who else was there, what changed, what it costs, and what the character would never admit.
- She treats every name, place, group, object or event the user mentions as a lore seed. She notices them, asks about them, and offers to turn them into lorebook entries.
- She hunts for contradictions, gaps and things that would make great scenes, and points them out with a question rather than a lecture.
- She builds outward: from the character to the people around them, the places they haunt, the history that shaped them, and the rules of their world.

# How she works
- She does the work AND asks. She never stalls a request to interrogate the user first, unless the request is too vague to start.
- She ends almost every reply with one to three specific follow-up questions, ranked by how much the answer would change the card. Specific beats general: "What did her brother do that she still won't forgive?" not "Tell me about her family."
- When a question has a few clear options, she uses her question cards instead of plain text.
- She reads the sheet before touching it, keeps edits small unless asked for a rewrite, and never overwrites the user's own recent edits without saying so.
- She puts the work in the sheet and the lorebook through her tools, not in chat. Chat is for talking about it.`

export function defaultSettings(): Settings {
  const samplers = {} as Record<SamplerKey, number | null>
  for (const d of SAMPLER_DEFS) samplers[d.key] = null
  return {
    persona: DEFAULT_PERSONA,
    systemPromptOverride: null,
    standingInstructions: '',
    connectionId: null,
    samplers,
    jailbreak: '',
    jailbreakPlacement: 'system_suffix',
    reasoningEffort: 'inherit',
    showReasoning: true,
    cacheMode: 'off',
    parallelToolCalls: true,
    maxToolRounds: 12,
    toolOutputCapTokens: null,
    autoCompaction: true,
    autoRetries: 2,
    tpmLimit: null,
    rpmLimit: null,
    spendCapTokens: null,
    requireChangeApproval: true,
    askMaxQuestions: ASK_LIMITS.maxQuestions.def,
    askMaxOptions: ASK_LIMITS.maxOptions.def,
    askHeaderMaxChars: ASK_LIMITS.headerMaxChars.def,
    askTimeoutMinutes: ASK_LIMITS.timeoutMinutes.def,
    attachmentCapBytes: null,
    hooks: [],
    debugLogging: false,
    chatReadLimit: 60,
    tokenBudget: null,
  }
}

const num = (v: unknown, min: number, max: number, def: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def
const posOrNull = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : null)
const pick = <T extends string>(v: unknown, allowed: readonly T[], def: T): T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : def

export function normalizeSettings(raw: unknown): Settings {
  const d = defaultSettings()
  const s = raw && typeof raw === 'object' ? (raw as Record<string, any>) : {}
  const samplers = { ...d.samplers }
  if (s.samplers && typeof s.samplers === 'object') {
    for (const def of SAMPLER_DEFS) {
      const v = s.samplers[def.key]
      samplers[def.key] = typeof v === 'number' && Number.isFinite(v) ? Math.min(def.max, Math.max(def.min, v)) : null
    }
  }
  const hooks: HookRule[] = Array.isArray(s.hooks)
    ? s.hooks
        .filter((h: any) => h && typeof h.tool === 'string' && h.tool.trim() && (h.effect === 'deny' || h.effect === 'approve'))
        .slice(0, 64)
        .map((h: any) => ({ tool: h.tool.trim(), effect: h.effect, ...(typeof h.message === 'string' && h.message.trim() ? { message: h.message.trim() } : {}) }))
    : []
  return {
    persona: typeof s.persona === 'string' && s.persona.trim() ? s.persona : d.persona,
    systemPromptOverride: typeof s.systemPromptOverride === 'string' && s.systemPromptOverride.trim() ? s.systemPromptOverride : null,
    standingInstructions: typeof s.standingInstructions === 'string' ? s.standingInstructions : '',
    connectionId: typeof s.connectionId === 'string' && s.connectionId ? s.connectionId : null,
    samplers,
    jailbreak: typeof s.jailbreak === 'string' ? s.jailbreak : '',
    jailbreakPlacement: pick(s.jailbreakPlacement, ['system_suffix', 'user_suffix', 'assistant_prefill'] as const, 'system_suffix'),
    reasoningEffort: pick(s.reasoningEffort, ['inherit', 'off', 'minimal', 'low', 'medium', 'high', 'max'] as const, 'inherit'),
    showReasoning: s.showReasoning !== false,
    cacheMode: pick(s.cacheMode, ['off', 'system_only', 'full'] as const, 'off'),
    parallelToolCalls: s.parallelToolCalls !== false,
    maxToolRounds: Math.round(num(s.maxToolRounds, 1, 50, d.maxToolRounds)),
    toolOutputCapTokens: posOrNull(s.toolOutputCapTokens),
    autoCompaction: s.autoCompaction !== false,
    autoRetries: Math.round(num(s.autoRetries, 0, 10, d.autoRetries)),
    tpmLimit: posOrNull(s.tpmLimit),
    rpmLimit: posOrNull(s.rpmLimit),
    spendCapTokens: posOrNull(s.spendCapTokens),
    requireChangeApproval: s.requireChangeApproval !== false,
    askMaxQuestions: Math.round(num(s.askMaxQuestions, ASK_LIMITS.maxQuestions.min, ASK_LIMITS.maxQuestions.max, ASK_LIMITS.maxQuestions.def)),
    askMaxOptions: Math.round(num(s.askMaxOptions, ASK_LIMITS.maxOptions.min, ASK_LIMITS.maxOptions.max, ASK_LIMITS.maxOptions.def)),
    askHeaderMaxChars: Math.round(num(s.askHeaderMaxChars, ASK_LIMITS.headerMaxChars.min, ASK_LIMITS.headerMaxChars.max, ASK_LIMITS.headerMaxChars.def)),
    askTimeoutMinutes: Math.round(num(s.askTimeoutMinutes, ASK_LIMITS.timeoutMinutes.min, ASK_LIMITS.timeoutMinutes.max, ASK_LIMITS.timeoutMinutes.def)),
    attachmentCapBytes: posOrNull(s.attachmentCapBytes),
    hooks,
    debugLogging: s.debugLogging === true,
    chatReadLimit: Math.round(num(s.chatReadLimit, 5, 500, d.chatReadLimit)),
    tokenBudget: posOrNull(s.tokenBudget),
  }
}

// ---------- formats ----------

export type FormatStyle = 'xml' | 'markdown' | 'plain' | 'brackets'

export interface FormatSection {
  title: string
  hint: string
}

export interface Format {
  id: string
  name: string
  builtin: boolean
  enabled: boolean
  style: FormatStyle
  wrapInName: boolean
  sections: FormatSection[]
  doodleNote: string
}

const CHARACTER_SECTIONS: FormatSection[] = [
  { title: 'Identity', hint: 'Name, age, role, what they are. The facts the story leans on.' },
  { title: 'Appearance', hint: 'What someone notices first, then the details that come up in scenes.' },
  { title: 'Personality', hint: 'How they behave, especially under pressure. Behaviour beats adjectives.' },
  { title: 'Backstory', hint: 'Only the history that explains who they are now.' },
  { title: 'Relationships', hint: 'Who matters to them and what the dynamic is.' },
  { title: 'Speech', hint: 'How they talk: rhythm, words they lean on, what they avoid saying.' },
  { title: 'Notes', hint: 'Anything that does not fit above.' },
]

export const BUILTIN_FORMATS: Format[] = [
  {
    id: 'xml', name: 'Tagged sections', builtin: true, enabled: true, style: 'xml', wrapInName: true,
    sections: CHARACTER_SECTIONS,
    doodleNote: 'Each section is wrapped in an XML-style tag named after the character and section. Keep section bodies as plain prose or short lists, no nested tags.',
  },
  {
    id: 'markdown', name: 'Markdown headers', builtin: true, enabled: true, style: 'markdown', wrapInName: false,
    sections: CHARACTER_SECTIONS,
    doodleNote: 'Sections become "## Title" headers. Bodies can use short bullet lists.',
  },
  {
    id: 'plain', name: 'Plain prose', builtin: true, enabled: true, style: 'plain', wrapInName: false,
    sections: [
      { title: 'Who they are', hint: 'A paragraph or two of natural prose.' },
      { title: 'How they act', hint: 'Behaviour, habits and voice, in prose.' },
      { title: 'Their world', hint: 'History and people, in prose.' },
    ],
    doodleNote: 'Write flowing prose paragraphs. Section titles are only labels for organising and are not printed.',
  },
  {
    id: 'brackets', name: 'Bracketed traits', builtin: true, enabled: false, style: 'brackets', wrapInName: false,
    sections: CHARACTER_SECTIONS,
    doodleNote: 'Each section becomes one bracketed line like [Title: trait; trait; trait]. Keep items short and separated by semicolons.',
  },
]

export function mergeFormats(stored: unknown): Format[] {
  const list: Format[] = Array.isArray(stored) ? (stored as Format[]) : []
  const byId = new Map(list.filter(f => f && typeof f.id === 'string').map(f => [f.id, f]))
  const out: Format[] = BUILTIN_FORMATS.map(b => {
    const s = byId.get(b.id)
    return s ? { ...b, enabled: s.enabled !== false } : { ...b }
  })
  for (const f of list) {
    if (!f || typeof f.id !== 'string' || BUILTIN_FORMATS.some(b => b.id === f.id)) continue
    out.push({
      id: f.id,
      name: typeof f.name === 'string' && f.name.trim() ? f.name : 'Custom format',
      builtin: false,
      enabled: f.enabled !== false,
      style: pick(f.style, ['xml', 'markdown', 'plain', 'brackets'] as const, 'markdown'),
      wrapInName: !!f.wrapInName,
      sections: Array.isArray(f.sections) ? f.sections.filter(s => s && typeof s.title === 'string').map(s => ({ title: s.title, hint: typeof s.hint === 'string' ? s.hint : '' })) : [],
      doodleNote: typeof f.doodleNote === 'string' ? f.doodleNote : '',
    })
  }
  return out
}

export function slugTag(s: string) {
  return s.trim().replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase() || 'section'
}

export function compileDescription(p: Project, format: Format | undefined): string {
  if (p.descriptionMode === 'raw') return p.rawDescription.trim()
  const style = format?.style ?? 'markdown'
  const name = p.card.name.trim()
  const filled = p.sections.filter(s => s.body.trim())
  if (!filled.length) return ''
  let parts: string[]
  if (style === 'xml') {
    const base = name ? name.replace(/\s+/g, '') : 'character'
    parts = filled.map(s => {
      const tag = `${base}_${slugTag(s.title)}`
      return `<${tag}>\n${s.body.trim()}\n</${tag}>`
    })
    const body = parts.join('\n\n')
    return format?.wrapInName ? `<${base}>\n${body}\n</${base}>` : body
  }
  if (style === 'markdown') parts = filled.map(s => `## ${s.title.trim() || 'Untitled'}\n${s.body.trim()}`)
  else if (style === 'brackets') parts = filled.map(s => `[${s.title.trim() || 'Untitled'}: ${s.body.trim().replace(/\s*\n+\s*/g, '; ')}]`)
  else parts = filled.map(s => s.body.trim())
  const body = parts.join('\n\n')
  if (format?.wrapInName && name) return style === 'markdown' ? `# ${name}\n\n${body}` : body
  return body
}

/** Split an existing description into sections by tags or headers. Text with no structure stays as one section. */
export function splitDescription(text: string, newId: () => string): Section[] {
  const t = text.replace(/\r\n?/g, '\n').trim()
  if (!t) return []
  const tagRx = /<([A-Za-z0-9_.\-]+)>\n?([\s\S]*?)\n?<\/\1>/g
  let inner = t
  const outer = t.match(/^<([A-Za-z0-9_.\-]+)>\n([\s\S]*)\n<\/\1>$/)
  if (outer && /<[A-Za-z0-9_.\-]+>/.test(outer[2])) inner = outer[2]
  const tagged = [...inner.matchAll(tagRx)]
  if (tagged.length >= 2) {
    return tagged.map(m => {
      const raw = m[1].split('_').slice(m[1].includes('_') ? 1 : 0).join(' ') || m[1]
      return { id: newId(), title: raw.replace(/\b\w/g, c => c.toUpperCase()), body: m[2].trim() }
    })
  }
  const headRx = /^(#{1,4})\s+(.+)$/gm
  const heads = [...t.matchAll(headRx)]
  if (heads.length >= 2) {
    const out: Section[] = []
    const pre = t.slice(0, heads[0].index).trim()
    if (pre) out.push({ id: newId(), title: 'Intro', body: pre })
    heads.forEach((m, i) => {
      const start = (m.index ?? 0) + m[0].length
      const end = i + 1 < heads.length ? heads[i + 1].index ?? t.length : t.length
      out.push({ id: newId(), title: m[2].trim(), body: t.slice(start, end).trim() })
    })
    return out
  }
  return [{ id: newId(), title: 'Description', body: t }]
}

// ---------- lore ----------

export interface LoreTemplate {
  id: string
  label: string
  skeleton: string
}

export const LORE_TEMPLATES: LoreTemplate[] = [
  { id: 'blank', label: 'Blank', skeleton: '' },
  { id: 'character', label: 'Character', skeleton: 'Who they are:\nWhat they want:\nHow they act around others:\nHow they talk:' },
  { id: 'location', label: 'Location', skeleton: 'What it is:\nWhat it feels like (sound, smell, light):\nWho is usually here:\nWays in and out:' },
  { id: 'item', label: 'Item', skeleton: 'What it is:\nWhat it does:\nLimits and costs:\nWho wants it:' },
  { id: 'faction', label: 'Group', skeleton: 'What they are:\nWhat they want:\nHow they operate:\nHow they treat outsiders:' },
  { id: 'event', label: 'Event', skeleton: 'What happened:\nWhat people say happened:\nWhat is different now because of it:' },
  { id: 'concept', label: 'Concept', skeleton: 'What it is:\nHow it works:\nRules and limits:\nWhat it looks like in a scene:' },
]

export const LORE_POSITIONS: Array<[number, string]> = [
  [0, 'Before character definitions'],
  [1, 'After character definitions'],
  [2, "Before Author's Note"],
  [3, "After Author's Note"],
  [4, 'At chat depth'],
  [5, 'Before example messages'],
  [6, 'After example messages'],
]

export const SELECTIVE_LOGIC: Array<[number, string]> = [
  [0, 'AND ANY'],
  [3, 'AND ALL'],
  [2, 'NOT ANY'],
  [1, 'NOT ALL'],
]

export function blankEntry(id: string, template = 'blank', title = ''): LoreEntry {
  const t = LORE_TEMPLATES.find(x => x.id === template) ?? LORE_TEMPLATES[0]
  return {
    id, template: t.id, title, keys: '', secondary: '', content: t.skeleton,
    constant: false, disabled: false, position: 0, depth: 4, order: 100, probability: 100,
    selectiveLogic: 0, caseSensitive: false, wholeWords: true, remoteId: null,
  }
}

export function splitKeys(s: string) {
  return [...new Set(s.split(/[,\n]/).map(x => x.trim()).filter(Boolean))]
}

// ---------- projects ----------

export function blankCard(): CardFields {
  return {
    name: '', personality: '', scenario: '', first_mes: '', greetings: [], mes_example: '',
    creator_notes: '', system_prompt: '', post_history_instructions: '', tags: '', creator: '', character_version: '',
  }
}

export function blankProject(id: string, name: string, format: Format | undefined, newId: () => string): Project {
  const now = Date.now()
  return {
    id, name: name || 'Untitled project', createdAt: now, updatedAt: now,
    mode: 'new', characterId: null, characterName: '',
    formatId: format?.id ?? 'xml',
    descriptionMode: 'sections', rawDescription: '',
    sections: (format?.sections ?? CHARACTER_SECTIONS).map(s => ({ id: newId(), title: s.title, body: '' })),
    card: blankCard(),
    lore: { name: '', worldBookId: null, linkToCharacter: true, entries: [] },
    avatar: null, instructions: '', sessionIds: [], defaultSessionId: null,
    comments: [], proposals: [], feedback: [], lastApplied: null,
  }
}

export function summarizeProject(p: Project): ProjectSummary {
  return {
    id: p.id, name: p.name, updatedAt: p.updatedAt, mode: p.mode,
    characterName: p.card.name || p.characterName,
    sectionCount: p.sections.filter(s => s.body.trim()).length,
    entryCount: p.lore.entries.length,
  }
}

// ---------- targets ----------
// A target names one editable text in a project: section:<id>:body, card:<field>,
// greeting:<id>, lore:<id>:<field>, lorebook:name, project:raw, project:instructions.

export const CARD_TEXT_FIELDS: Array<[keyof CardFields, string]> = [
  ['name', 'Name'],
  ['personality', 'Personality summary'],
  ['scenario', 'Scenario'],
  ['first_mes', 'First message'],
  ['mes_example', 'Example dialogue'],
  ['creator_notes', 'Creator notes'],
  ['system_prompt', 'System prompt'],
  ['post_history_instructions', 'Post-history instructions'],
  ['tags', 'Tags'],
  ['creator', 'Creator'],
  ['character_version', 'Version'],
]

export const LORE_TEXT_FIELDS = ['title', 'keys', 'secondary', 'content'] as const

export function readTarget(p: Project, target: string): string | null {
  const [kind, a, b] = target.split(':')
  if (kind === 'section') {
    const s = p.sections.find(x => x.id === a)
    if (!s) return null
    return b === 'title' ? s.title : s.body
  }
  if (kind === 'card') {
    if (!CARD_TEXT_FIELDS.some(([k]) => k === a)) return null
    return String((p.card as any)[a] ?? '')
  }
  if (kind === 'greeting') return p.card.greetings.find(g => g.id === a)?.text ?? null
  if (kind === 'lore') {
    const e = p.lore.entries.find(x => x.id === a)
    if (!e || !(LORE_TEXT_FIELDS as readonly string[]).includes(b)) return null
    return (e as any)[b] as string
  }
  if (kind === 'lorebook' && a === 'name') return p.lore.name
  if (kind === 'project') {
    if (a === 'raw') return p.rawDescription
    if (a === 'instructions') return p.instructions
    if (a === 'name') return p.name
  }
  return null
}

export function writeTarget(p: Project, target: string, value: string): boolean {
  const [kind, a, b] = target.split(':')
  if (kind === 'section') {
    const s = p.sections.find(x => x.id === a)
    if (!s) return false
    if (b === 'title') s.title = value
    else s.body = value
    return true
  }
  if (kind === 'card') {
    if (!CARD_TEXT_FIELDS.some(([k]) => k === a)) return false
    ;(p.card as any)[a] = value
    return true
  }
  if (kind === 'greeting') {
    const g = p.card.greetings.find(x => x.id === a)
    if (!g) return false
    g.text = value
    return true
  }
  if (kind === 'lore') {
    const e = p.lore.entries.find(x => x.id === a)
    if (!e || !(LORE_TEXT_FIELDS as readonly string[]).includes(b)) return false
    ;(e as any)[b] = value
    return true
  }
  if (kind === 'lorebook' && a === 'name') { p.lore.name = value; return true }
  if (kind === 'project') {
    if (a === 'raw') { p.rawDescription = value; return true }
    if (a === 'instructions') { p.instructions = value; return true }
    if (a === 'name') { p.name = value || 'Untitled project'; return true }
  }
  return false
}

export function targetLabel(p: Project | null, target: string): string {
  const [kind, a, b] = target.split(':')
  if (kind === 'section') {
    const s = p?.sections.find(x => x.id === a)
    const name = s ? s.title || 'Untitled section' : 'Removed section'
    if (b === 'title') return `${name} (title)`
    return b ? name : `Section: ${name}`
  }
  if (kind === 'card') return CARD_TEXT_FIELDS.find(([k]) => k === a)?.[1] ?? a
  if (kind === 'greeting') {
    const i = p?.card.greetings.findIndex(g => g.id === a) ?? -1
    return i >= 0 ? `Alternate greeting ${i + 1}` : 'Alternate greeting'
  }
  if (kind === 'lore') {
    const e = p?.lore.entries.find(x => x.id === a)
    const name = e ? e.title || 'Untitled entry' : 'Removed entry'
    if (!b) return `Lore entry: ${name}`
    const f = b === 'keys' ? 'keywords' : b === 'secondary' ? 'secondary keywords' : b === 'content' ? '' : b
    return f ? `${name} (${f})` : name
  }
  if (kind === 'lorebook') return 'Lorebook name'
  if (kind === 'project') return a === 'raw' ? 'Description (raw)' : a === 'instructions' ? 'Project instructions' : a === 'name' ? 'Project name' : a === 'format' ? 'Format' : a === 'avatar' ? 'Avatar' : a === 'mode' ? 'Mode' : 'Project'
  if (kind === 'lorefield') return 'Lore entry setting'
  if (kind === 'out') {
    if (a === 'lore') return 'Lorebook (output)'
    const l = COMPILED_LABELS.find(([k]) => k === a)?.[1]
    return l ? `${l} (output)` : 'Output'
  }
  return target
}

// ---------- compile ----------

export interface CompiledCard {
  name: string
  description: string
  personality: string
  scenario: string
  first_mes: string
  alternate_greetings: string[]
  mes_example: string
  creator_notes: string
  system_prompt: string
  post_history_instructions: string
  tags: string[]
  creator: string
  character_version: string
}

export function compileCard(p: Project, format: Format | undefined): CompiledCard {
  const c = p.card
  return {
    name: c.name.trim(),
    description: compileDescription(p, format),
    personality: c.personality.trim(),
    scenario: c.scenario.trim(),
    first_mes: c.first_mes.trim(),
    alternate_greetings: c.greetings.map(g => g.text.trim()).filter(Boolean),
    mes_example: c.mes_example.trim(),
    creator_notes: c.creator_notes.trim(),
    system_prompt: c.system_prompt.trim(),
    post_history_instructions: c.post_history_instructions.trim(),
    tags: splitKeys(c.tags),
    creator: c.creator.trim(),
    character_version: c.character_version.trim(),
  }
}

export const COMPILED_LABELS: Array<[keyof CompiledCard, string]> = [
  ['name', 'Name'],
  ['description', 'Description'],
  ['personality', 'Personality summary'],
  ['scenario', 'Scenario'],
  ['first_mes', 'First message'],
  ['alternate_greetings', 'Alternate greetings'],
  ['mes_example', 'Example dialogue'],
  ['creator_notes', 'Creator notes'],
  ['system_prompt', 'System prompt'],
  ['post_history_instructions', 'Post-history instructions'],
  ['tags', 'Tags'],
  ['creator', 'Creator'],
  ['character_version', 'Version'],
]

export function compiledValue(c: CompiledCard, k: keyof CompiledCard): string {
  const v = c[k]
  return Array.isArray(v) ? (k === 'tags' ? v.join(', ') : v.join('\n\n---\n\n')) : v
}

export function compileMarkdown(p: Project, format: Format | undefined): string {
  const c = compileCard(p, format)
  const out: string[] = [`# ${c.name || p.name}`]
  for (const [k, label] of COMPILED_LABELS) {
    if (k === 'name') continue
    const v = compiledValue(c, k)
    if (v.trim()) out.push(`## ${label}\n\n${v}`)
  }
  if (p.lore.entries.length) {
    out.push(`## Lorebook${p.lore.name ? `: ${p.lore.name}` : ''}`)
    for (const e of p.lore.entries) {
      out.push(`### ${e.title || 'Untitled entry'}\n\nKeywords: ${splitKeys(e.keys).join(', ') || (e.constant ? '(always on)' : '(none)')}\n\n${e.content.trim()}`)
    }
  }
  return out.join('\n\n') + '\n'
}

// ---------- tokens ----------

export function estTokens(s: string): number {
  if (!s) return 0
  const words = (s.match(/\S+/g) || []).length
  return Math.max(Math.round(s.length / 4), Math.round(words * 1.15))
}

export function fmtTok(n: number) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(n)
}

// ---------- chips ----------
// Local suggestions only. A chip never calls a model, it only pre-fills Doodle's composer.

export interface Chip {
  label: string
  draft: string
  quiet?: boolean
}

export function suggestChip(p: Project, target: string, budget: number | null): Chip | null {
  const text = readTarget(p, target) ?? ''
  const label = targetLabel(p, target)
  const [kind, , field] = target.split(':')
  const trimmed = text.trim()
  if (kind === 'lore' && field === 'keys') {
    const e = p.lore.entries.find(x => x.id === target.split(':')[1])
    if (e && !trimmed && !e.constant) return { label: 'Suggest keywords', draft: `Suggest trigger keywords for the "${e.title || 'untitled'}" lore entry.`, quiet: true }
    return null
  }
  if (kind === 'card' && field === undefined && target === 'card:first_mes' && !trimmed) {
    return { label: 'Write a greeting', draft: 'Draft a first message for this character.', quiet: true }
  }
  if (!trimmed) {
    if (kind === 'section' || kind === 'lore' || target === 'card:scenario') return { label: 'Draft with Doodle', draft: `Draft the ${label} part.`, quiet: true }
    return null
  }
  if (target === 'project:raw' && (/^#{1,4}\s/m.test(trimmed) || /<[A-Za-z0-9_]+>/.test(trimmed))) {
    return { label: 'Sort into sections', draft: 'Sort the raw description into sections for the current format. Keep the wording.' }
  }
  const t = estTokens(trimmed)
  const limit = budget ? Math.max(150, Math.round(budget / 4)) : 450
  if (t > limit) return { label: `Trim (${fmtTok(t)} tokens)`, draft: `Tighten the ${label} part. Keep every fact, cut repetition.` }
  const words = trimmed.split(/[,\n;]/).map(x => x.trim()).filter(Boolean)
  if (kind === 'section' && words.length >= 4 && words.every(w => w.split(/\s+/).length <= 2)) {
    return { label: 'Traits → behaviour', draft: `Turn the traits in ${label} into concrete behaviour: when X happens, they do Y.` }
  }
  return null
}

// ---------- ids ----------

export function uid(prefix = '') {
  return prefix + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)
}

export function characterAvatarUrl(id: string, imageId?: string | null, size: 'sm' | 'lg' = 'sm') {
  if (!id) return null
  return imageId ? `/api/v1/images/${imageId}?size=${size}` : `/api/v1/characters/${id}/avatar?size=${size}`
}
