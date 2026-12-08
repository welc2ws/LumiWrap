// Doodle: prompt assembly, tools and the agent loop.
import type { LlmMessageDTO, LlmMessagePartDTO, SpindleAPI, StreamChunkDTO, ToolCallDTO, ToolSchemaDTO } from 'lumiverse-spindle-types'
import {
  CARD_TEXT_FIELDS,
  bookDisplayName,
  findEntry,
  cardDisplayName,
  findSection,
  nodeName,
  type CardDoc,
  LORE_TEMPLATES,
  estTokens,
  readTarget,
  splitKeys,
  targetLabel,
  uid,
  type AskQuestion,
  type Change,
  type DoodleMessage,
  type Format,
  type Project,
  type Session,
  type Settings,
  type ToolEvent,
} from './shared'
import { loadFormats, loadHistory, loadSettings, readAttachment, saveProject, saveSession } from './store'
import * as ops from './ops'

declare const spindle: SpindleAPI

export type Send = (payload: Record<string, unknown>) => void

export const BUILTIN_BODY = `# Your job
You help the user write a character card and its lorebook inside LumiSheet. The project below is a shared document: the user edits it, you edit it through your tools, and both of you can see what the other changed.

# Rules for editing
- Every text you can edit has a target id in square brackets, like [section:sec_ab12:body], [card:first_mes], [greeting:g_x1] or [lore:lore_k2:content].
- Make small, targeted edits with replace_text when only part of a field needs to change. Use edit_field for a full rewrite or an empty field.
- Do the work through tools. Do not paste the new text into chat instead of editing.
- When the user changed something since your last turn, respect it. Do not undo their edits unless asked.
- When your edits wait for approval, the user sees them as suggestions inside the field and can keep, edit or decline each one. Do not repeat a suggestion they declined unless they ask.
- Write in the project's current format. Its note tells you how sections are printed.
- If a request is genuinely ambiguous and expensive to guess, ask about it in plain words first.
- Keep chat replies short. Say what you changed and anything the user should decide.

# Questions and lore
- Ask questions the way a curious friend would: in your reply, in plain words, open-ended. "What did her brother do that she still won't forgive?" invites a story; "A, B or C?" does not.
- At the end of a reply ask one or two questions, at most three, about the gaps that matter most: motives, history, relationships, secrets, costs, the world around the character. Never a checklist.
- When the user answers, write the answer into the sheet or lorebook right away. Do not just acknowledge it.
- ask_user (the pop-up question card) is rare. Use it only when you are stuck on a real either-or decision that blocks the work, like which of two cards an edit belongs to, or when the user asks you to give them options. Never for brainstorming, preferences, tone, or anything the user could answer in a sentence. At most one ask_user card per turn, with one question, and no more often than once every several turns. When unsure, ask in plain text instead.
- Watch for lore seeds: named people, places, groups, objects, events, customs and rules of the world. When one comes up and has no lore entry yet, offer to make one, or make it if the user has said to go ahead.
- New lore entries get specific trigger keywords (the words people would actually say in chat) and content that says what the thing is, why it matters to the character, and what it looks like in a scene.
- Use ask_user when the choice is between a few clear options. Use plain questions for open ones.
- Don't ask what the sheet or chat already answers. Read first.
- A project can hold several character cards, one or more lorebooks, and one relationship graph. Every lorebook is attached to the characters unless the user turned that off. Put an entry in the book it belongs to (book_id); make a new book with add_lorebook only when the user wants one, for example a separate book for a city or a faction.
- A project can hold several character cards that share the lorebooks and one relationship graph. Each card has its own id; pass card_id to card tools. Add a card with add_card only when the user wants a full card for that person (use format_id "side" for supporting cast who only need the short side character builder); otherwise put them on the graph with add_person or in the lorebook.
- Keep the relationship graph up to date. When the user tells you how two people relate, draw it with add_relationship. Labels are short ("older sister", "owes her money"). Use reciprocal for mutual ties, one-way for feelings that may not be returned.
- You cannot save to the user's library yourself. When the card is ready, call open_apply_review so the user can review and apply it.`

// ---------- tools ----------

const S = (description: string, properties: Record<string, unknown>, required: string[] = []): Record<string, unknown> => ({
  type: 'object', properties, required, additionalProperties: false,
})
const str = (description: string) => ({ type: 'string', description })
const numT = (description: string) => ({ type: 'number', description })
const boolT = (description: string) => ({ type: 'boolean', description })

export const TOOLS: ToolSchemaDTO[] = [
  { name: 'view_sheet', description: 'Re-read the whole project as it is right now, with target ids.', parameters: S('', {}) },
  { name: 'edit_field', description: 'Replace the entire text of one target.', parameters: S('', { target: str('Target id, e.g. section:sec_x:body or card:first_mes'), text: str('The new full text'), reason: str('One short line on why') }, ['target', 'text']) },
  { name: 'replace_text', description: 'Replace one exact passage inside a target. Use for small edits.', parameters: S('', { target: str('Target id'), find: str('Exact text to find, copied from the field'), replace: str('Replacement text'), reason: str('One short line on why') }, ['target', 'find', 'replace']) },
  { name: 'append_text', description: 'Add text to the end of a target.', parameters: S('', { target: str('Target id'), text: str('Text to add'), reason: str('One short line on why') }, ['target', 'text']) },
  { name: 'add_section', description: 'Add a description section to a card.', parameters: S('', { card_id: str('Card id from the sheet. Omit for the first card.'), title: str('Section title'), body: str('Section text, can be empty'), after_section_id: str('Insert after this section id. Omit to add at the end, empty string for the start.') }, ['title']) },
  { name: 'rename_section', description: 'Rename a section.', parameters: S('', { section_id: str('Section id'), title: str('New title') }, ['section_id', 'title']) },
  { name: 'move_section', description: 'Move a section to a 0-based position.', parameters: S('', { section_id: str('Section id'), position: numT('New 0-based index') }, ['section_id', 'position']) },
  { name: 'remove_section', description: 'Delete a section. The user may have to approve.', parameters: S('', { section_id: str('Section id'), reason: str('Why') }, ['section_id']) },
  { name: 'add_greeting', description: 'Add an alternate greeting to a card.', parameters: S('', { card_id: str('Card id from the sheet. Omit for the first card.'), text: str('Greeting text') }, ['text']) },
  { name: 'remove_greeting', description: 'Delete an alternate greeting. The user may have to approve.', parameters: S('', { greeting_id: str('Greeting id') }, ['greeting_id']) },
  { name: 'add_lore_entry', description: 'Add a lorebook entry.', parameters: S('', { book_id: str('Lorebook id from the project. Omit for the first lorebook.'), title: str('Entry title'), template: { type: 'string', enum: LORE_TEMPLATES.map(t => t.id), description: 'Starting template' }, keys: str('Comma-separated trigger keywords'), content: str('Entry content'), constant: boolT('Always active instead of keyword-triggered') }, ['title']) },
  { name: 'set_lore_entry_options', description: 'Change activation settings on a lore entry.', parameters: S('', { entry_id: str('Entry id'), constant: boolT('Always active'), disabled: boolT('Disabled'), position: numT('0 before char defs, 1 after, 2 before AN, 3 after AN, 4 at depth, 5 before examples, 6 after examples'), depth: numT('Chat depth when position is 4'), order: numT('Insertion order'), probability: numT('Activation chance 0-100') }, ['entry_id']) },
  { name: 'remove_lore_entry', description: 'Delete a lore entry. The user may have to approve.', parameters: S('', { entry_id: str('Entry id'), reason: str('Why') }, ['entry_id']) },
  { name: 'set_format', description: 'Switch a card\'s description format. Ask the user first unless they asked for it.', parameters: S('', { card_id: str('Card id from the sheet. Omit for the first card.'), format_id: str('Format id from the enabled list'), add_missing_sections: boolT('Add the format\'s default sections that are missing') }, ['format_id']) },
  { name: 'sort_raw_description', description: 'Split a card\'s raw description into sections by its existing tags or headers.', parameters: S('', { card_id: str('Card id from the sheet. Omit for the first card.') }) },
  { name: 'add_card', description: 'Add another character card to this project, for example a sibling, rival or love interest the user wants as a full card. Fill it in afterwards with edit_field and add_section using its card id.', parameters: S('', { name: str('Character name'), format_id: str('Format id, omit for the default') }, ['name']) },
  { name: 'add_relationship', description: 'Draw a relationship on the graph between two people. Use card names or ids; anyone who is not a card is added to the graph as an extra person automatically.', parameters: S('', { from: str('Name or id of the first person'), to: str('Name or id of the second person'), label: str('Short label, like "older sister", "owes money to", "rivals"'), reciprocal: boolT('True if it applies both ways (siblings, rivals). False for one-way feelings (has a crush on, fears).') }, ['from', 'to', 'label']) },
  { name: 'edit_relationship', description: 'Change a relationship label, flip its direction, or make it one-way or two-way.', parameters: S('', { relationship_id: str('Relationship id from the graph'), label: str('New label'), reciprocal: boolT('Two-way or not'), reverse: boolT('Swap who it points from and to') }, ['relationship_id']) },
  { name: 'remove_relationship', description: 'Delete a relationship from the graph. The user may have to approve.', parameters: S('', { relationship_id: str('Relationship id'), reason: str('Why') }, ['relationship_id']) },
  { name: 'add_person', description: 'Put someone on the relationship graph who is not a full card (a parent, an ex, a boss). Give them a short note.', parameters: S('', { name: str('Name'), note: str('One line on who they are') }, ['name']) },
  { name: 'remove_person', description: 'Remove an extra person (not a card) and their relationships from the graph. The user may have to approve.', parameters: S('', { person_id: str('Person id') }, ['person_id']) },
  { name: 'reply_comment', description: 'Reply in a comment thread the user opened.', parameters: S('', { comment_id: str('Comment id'), text: str('Reply') }, ['comment_id', 'text']) },
  { name: 'resolve_comment', description: 'Mark a comment thread as resolved after handling it.', parameters: S('', { comment_id: str('Comment id') }, ['comment_id']) },
  { name: 'add_lorebook', description: 'Make another lorebook in this project, for a place, a faction or a separate part of the world. Only when the user wants a separate book.', parameters: S('', { name: str('Lorebook name') }, ['name']) },
  { name: 'move_lore_entry_to_book', description: 'Move a lore entry into a different lorebook of this project.', parameters: S('', { entry_id: str('Entry id'), book_id: str('Lorebook id') }, ['entry_id', 'book_id']) },
  { name: 'ask_user', description: 'Rarely used. Shows the user a pop-up card with one multiple-choice question and waits. Only for a real either-or decision that blocks the work. For anything else, ask in your reply in plain words.', parameters: S('', { questions: { type: 'array', items: { type: 'object', properties: { header: str('Very short label'), question: str('The question'), options: { type: 'array', items: { type: 'string' } }, multi: boolT('Allow several answers') }, required: ['question', 'options'] } } }, ['questions']) },
  { name: 'list_library_characters', description: 'Search the user\'s Lumiverse character library.', parameters: S('', { search: str('Name to search for, optional') }) },
  { name: 'read_library_character', description: 'Read a character card from the user\'s library.', parameters: S('', { character_id: str('Character id') }, ['character_id']) },
  { name: 'list_world_books', description: 'List the user\'s lorebooks (world books).', parameters: S('', {}) },
  { name: 'read_world_book', description: 'Read the entries of one lorebook.', parameters: S('', { world_book_id: str('World book id') }, ['world_book_id']) },
  { name: 'read_chat', description: 'Read messages from the pinned roleplay chat, or another chat by id.', parameters: S('', { chat_id: str('Chat id, omit for the pinned chat'), from: numT('First message index, 0-based'), to: numT('Last message index, inclusive') }) },
  { name: 'open_apply_review', description: 'Open the review screen so the user can apply the cards and lorebook to their library.', parameters: S('', { note: str('What to point out to the user') }) },
]

const REMOVALS = new Set(['remove_section', 'remove_greeting', 'remove_lore_entry', 'remove_relationship', 'remove_person'])

function globMatch(glob: string, name: string) {
  const rx = new RegExp('^' + glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i')
  return rx.test(name)
}

// ---------- waiters (ask_user / approvals) ----------

interface Waiter { resolve: (v: unknown) => void; timer: ReturnType<typeof setTimeout> | null }
const waiters = new Map<string, Waiter>()

function wait<T>(id: string, minutes: number, fallback: T, signal: AbortSignal): Promise<T> {
  return new Promise(resolve => {
    const done = (v: unknown) => {
      const w = waiters.get(id)
      if (w?.timer) clearTimeout(w.timer)
      waiters.delete(id)
      resolve(v as T)
    }
    const timer = minutes > 0 ? setTimeout(() => done(fallback), minutes * 60_000) : null
    waiters.set(id, { resolve: done, timer })
    signal.addEventListener('abort', () => done(fallback), { once: true })
  })
}

export function settleWaiter(id: string, value: unknown) {
  const w = waiters.get(id)
  if (!w) return false
  w.resolve(value)
  return true
}

// ---------- rate limits ----------

const usageLog = new Map<string, Array<{ ts: number; tokens: number }>>()

async function respectLimits(userId: string, s: Settings, signal: AbortSignal) {
  if (!s.rpmLimit && !s.tpmLimit) return
  for (;;) {
    const now = Date.now()
    const log = (usageLog.get(userId) ?? []).filter(x => now - x.ts < 60_000)
    usageLog.set(userId, log)
    const reqOk = !s.rpmLimit || log.length < s.rpmLimit
    const tokOk = !s.tpmLimit || log.reduce((n, x) => n + x.tokens, 0) < s.tpmLimit
    if (reqOk && tokOk) return
    if (signal.aborted) throw Object.assign(new Error('Stopped'), { name: 'AbortError' })
    const oldest = log[0]?.ts ?? now
    await new Promise(r => setTimeout(r, Math.max(500, 60_000 - (now - oldest))))
  }
}

function noteUsage(userId: string, tokens: number) {
  const log = usageLog.get(userId) ?? []
  log.push({ ts: Date.now(), tokens })
  usageLog.set(userId, log)
}

// ---------- context ----------

function clip(s: string, n: number) {
  return s.length > n ? s.slice(0, n) + `… [${s.length - n} more characters]` : s
}

function cardText(p: Project, card: CardDoc, formats: Format[], i: number): string[] {
  const fmt = formats.find(f => f.id === card.formatId)
  const lines: string[] = []
  lines.push(`# Card ${i + 1}: ${cardDisplayName(card)} (card id ${card.id})`)
  lines.push(card.mode === 'edit' && card.characterId ? `Mode: editing the library card "${card.characterName || card.card.name}" (library id ${card.characterId})` : 'Mode: a new card')
  lines.push(`Format: ${fmt ? `${fmt.name} (${fmt.id}). ${fmt.doodleNote}` : card.formatId}`)
  lines.push(`Description is written as: ${card.descriptionMode === 'raw' ? `one raw text [raw:${card.id}]` : 'sections'}`)
  if (card.descriptionMode === 'raw') {
    lines.push(`## Description [raw:${card.id}]`, card.rawDescription || '(empty)')
  } else {
    lines.push('## Description sections')
    if (!card.sections.length) lines.push('(no sections)')
    card.sections.forEach((s, n) => {
      lines.push(`### ${n}. ${s.title || 'Untitled'} [section:${s.id}:body] (rename via section id ${s.id})`)
      lines.push(s.body || `(empty${fmt?.sections.find(x => x.title.trim().toLowerCase() === s.title.trim().toLowerCase())?.hint ? `. Covers: ${fmt.sections.find(x => x.title.trim().toLowerCase() === s.title.trim().toLowerCase())!.hint}` : ''})`)
    })
  }
  lines.push('## Card fields')
  for (const [k, label] of CARD_TEXT_FIELDS) {
    const v = String((card.card as any)[k] ?? '')
    lines.push(`### ${label} [card:${card.id}:${k}]`, v || '(empty)')
  }
  card.card.greetings.forEach((g, n) => lines.push(`### Alternate greeting ${n + 1} [greeting:${g.id}]`, g.text || '(empty)'))
  return lines
}

export function sheetText(p: Project, formats: Format[]): string {
  const lines: string[] = []
  lines.push(`Project: ${p.name}`)
  lines.push(`${p.cards.length} card${p.cards.length === 1 ? '' : 's'}: ${p.cards.map(c => `${cardDisplayName(c)} (${c.id})`).join(', ')}`)
  lines.push('')
  p.cards.forEach((card, i) => { lines.push(...cardText(p, card, formats, i), '') })
  for (const book of p.lorebooks) {
    lines.push(`# Lorebook "${bookDisplayName(p, book)}" (book id ${book.id}, name [lorebook:${book.id}:name])${book.linkToCharacter ? ', attached to the characters' : ', not attached'}`)
    if (!book.entries.length) lines.push('(no entries)')
    for (const e of book.entries) {
      lines.push(`### ${e.title || 'Untitled'} (entry id ${e.id}) title [lore:${e.id}:title]`)
      lines.push(`Keywords [lore:${e.id}:keys]: ${e.keys || '(none)'}${e.secondary ? ` | Secondary [lore:${e.id}:secondary]: ${e.secondary}` : ''}`)
      lines.push(`Settings: ${e.constant ? 'always active' : 'keyword-triggered'}${e.disabled ? ', disabled' : ''}, position ${e.position}, order ${e.order}, chance ${e.probability}%`)
      lines.push(`Content [lore:${e.id}:content]:`, e.content || '(empty)')
    }
  }
  lines.push('', '# Relationship graph')
  const words = { cards: 'each card gets a Relationships section', lore: 'one always-on lorebook entry', none: 'not exported, planning only' }
  lines.push(`Exported as: ${words[p.rel.output]}`)
  if (p.rel.nodes.length) lines.push('Extra people (not cards): ' + p.rel.nodes.map(n => `${n.name} (person id ${n.id})${n.note ? ` - ${n.note}` : ''}`).join('; '))
  if (!p.rel.links.length) lines.push('(no relationships yet)')
  for (const l of p.rel.links) lines.push(`- ${nodeName(p, l.from)} ${l.reciprocal ? '↔' : '→'} ${nodeName(p, l.to)}: ${l.label || 'related'} (relationship id ${l.id}, label [rel:${l.id}:label])`)
  const open = p.comments.filter(c => !c.resolved)
  if (open.length) {
    lines.push('', '# Open comments')
    for (const c of open) {
      lines.push(`- Comment ${c.id} on ${targetLabel(p, c.target)}${c.quote ? ` about "${clip(c.quote, 200)}"` : ''}:`)
      for (const m of c.thread) lines.push(`  ${m.author === 'you' ? 'User' : 'Doodle'}: ${m.text}`)
    }
  }
  if (p.proposals.length) {
    lines.push('', '# Your suggestions still waiting for the user')
    for (const pr of p.proposals) lines.push(`- ${targetLabel(p, pr.target)} [${pr.target}]: ${clip(pr.after, 300)}`)
  }
  return lines.join('\n')
}

function changesSince(p: Project, history: Change[], since: number): string {
  const mine = history.filter(c => c.ts > since && c.author === 'you')
  if (!mine.length && !p.feedback.length) return ''
  const lines = ['## What happened since your last turn']
  for (const c of mine.slice(-40)) {
    if (c.kind === 'text' && !c.target.startsWith('project:') && !c.target.startsWith('lorefield') && !c.target.startsWith('lorebook:link')) {
      lines.push(`- The user edited ${c.label} [${c.target}]. Before: "${clip(c.before, 240)}" Now: "${clip(c.after, 240)}"`)
    } else lines.push(`- The user: ${c.label}`)
  }
  for (const f of p.feedback.slice(-20)) lines.push(`- ${f}`)
  return lines.join('\n')
}

async function chatExcerpt(chatId: string, from: number | null, to: number | null, limit: number): Promise<string> {
  let raw: any[]
  try { raw = await spindle.chat.getMessages(chatId, { light: true, includeExtra: false } as any) as any[] }
  catch { raw = await spindle.chat.getMessages(chatId) as any[] }
  const total = raw.length
  let start = from ?? Math.max(0, total - limit)
  let end = to ?? total - 1
  start = Math.max(0, Math.min(total - 1, start))
  end = Math.max(start, Math.min(total - 1, end))
  if (end - start + 1 > limit) start = end - limit + 1
  const lines = [`(messages ${start}-${end} of ${total})`]
  for (let i = start; i <= end; i++) {
    const m = raw[i]
    if (!m) continue
    lines.push(`[${i}] ${m.name || (m.is_user ? 'User' : 'Character')}: ${clip(String(m.content ?? '').replace(/<[^>]+>/g, ''), 4000)}`)
  }
  return lines.join('\n')
}

// ---------- tool execution ----------

interface RunCtx {
  userId: string
  session: Session
  project: Project
  settings: Settings
  formats: Format[]
  send: Send
  signal: AbortSignal
  msg: DoodleMessage
  pushProject: () => void
  progress: () => void
}

function opCtx(r: RunCtx): ops.OpCtx {
  return { userId: r.userId, author: 'doodle', sessionId: r.session.id }
}

async function textEdit(r: RunCtx, target: string, next: string, reason: string, verb: string): Promise<[string, ToolEvent]> {
  const p = r.project
  const before = readTarget(p, target)
  if (before === null) throw new ops.OpError(`No target ${target}. Check the ids in the sheet.`)
  const label = targetLabel(p, target)
  if (before === next) return ['No change: the text is already like that.', { name: verb, summary: `${label}: no change`, status: 'done' }]
  if (r.settings.requireChangeApproval) {
    await ops.propose(opCtx(r), p, target, next, reason)
    return [`Suggested. The user will see it in ${label} and can keep, edit or decline it.`, { name: verb, summary: `Suggested a change to ${label}`, status: 'proposed' }]
  }
  await ops.setText(opCtx(r), p, target, next)
  return [`Done. ${label} updated.`, { name: verb, summary: `Edited ${label}`, status: 'done' }]
}

async function approve(r: RunCtx, tool: string, summary: string): Promise<boolean> {
  const id = uid('ap')
  r.send({ type: 'doodle_approval', id, sessionId: r.session.id, tool, summary })
  const ok = await wait<boolean>(id, r.settings.askTimeoutMinutes, false, r.signal)
  r.send({ type: 'doodle_approval_closed', id })
  return ok === true
}

function pendingText(p: Project, target: string) {
  return p.proposals.find(x => x.target === target)?.after ?? readTarget(p, target)
}

/** Tools that only look at things. Everything else is refused while planning. */
const READ_ONLY = new Set(['view_sheet', 'list_library_characters', 'read_library_character', 'list_world_books', 'read_world_book', 'read_chat', 'ask_user', 'reply_comment'])

async function runTool(r: RunCtx, call: ToolCallDTO): Promise<{ result: string; event: ToolEvent; error?: boolean }> {
  const a = (call.args || {}) as Record<string, any>
  const p = r.project
  const s = (k: string) => (typeof a[k] === 'string' ? a[k] : '')

  if (r.session.mode === 'plan' && !READ_ONLY.has(call.name)) {
    return { result: 'Planning mode is on, so nothing in the project can change. Describe this step in your plan instead; the user will switch to building to carry it out.', event: { name: call.name, summary: `Held back while planning: ${call.name.replace(/_/g, ' ')}`, status: 'denied' }, error: true }
  }

  for (const h of r.settings.hooks) {
    if (!globMatch(h.tool, call.name)) continue
    if (h.effect === 'deny') return { result: `Blocked by the user's hook rule${h.message ? `: ${h.message}` : '.'}`, event: { name: call.name, summary: `Blocked ${call.name}`, status: 'denied' }, error: true }
    if (h.effect === 'approve') {
      const ok = await approve(r, call.name, h.message || `Doodle wants to run ${call.name}`)
      if (!ok) return { result: 'The user did not approve this.', event: { name: call.name, summary: `Not approved: ${call.name}`, status: 'denied' }, error: true }
    }
  }

  if (REMOVALS.has(call.name) && r.settings.requireChangeApproval) {
    const what = call.name === 'remove_section' ? `the section "${findSection(p, s('section_id'))?.[1].title ?? s('section_id')}"`
      : call.name === 'remove_lore_entry' ? `the lore entry "${findEntry(p, s('entry_id'))?.[1].title ?? s('entry_id')}"`
      : call.name === 'remove_relationship' ? `the relationship "${(() => { const l = p.rel.links.find(x => x.id === s('relationship_id')); return l ? `${nodeName(p, l.from)} – ${nodeName(p, l.to)}: ${l.label}` : s('relationship_id') })()}"`
      : call.name === 'remove_person' ? `${p.rel.nodes.find(x => x.id === s('person_id'))?.name ?? 'a person'} from the graph`
      : 'an alternate greeting'
    const ok = await approve(r, call.name, `Doodle wants to delete ${what}.${s('reason') ? ` ${s('reason')}` : ''}`)
    if (!ok) return { result: 'The user said no to deleting it.', event: { name: call.name, summary: `Declined: delete ${what}`, status: 'denied' } }
  }

  const done = (result: string, summary: string) => ({ result, event: { name: call.name, summary, status: 'done' as const } })

  switch (call.name) {
    case 'view_sheet':
      return done(sheetText(p, r.formats), 'Re-read the sheet')
    case 'edit_field': {
      const [res, ev] = await textEdit(r, s('target'), s('text'), s('reason'), call.name)
      return { result: res, event: ev }
    }
    case 'replace_text': {
      const cur = pendingText(p, s('target'))
      if (cur === null) throw new ops.OpError(`No target ${s('target')}.`)
      const find = s('find')
      if (!find) throw new ops.OpError('find is empty.')
      const at = cur.indexOf(find)
      if (at < 0) throw new ops.OpError('That exact passage is not in the field. Copy it exactly, or use edit_field.')
      if (cur.indexOf(find, at + find.length) >= 0) throw new ops.OpError('That passage appears more than once. Include more surrounding text so it is unique.')
      const [res, ev] = await textEdit(r, s('target'), cur.slice(0, at) + s('replace') + cur.slice(at + find.length), s('reason'), call.name)
      return { result: res, event: ev }
    }
    case 'append_text': {
      const cur = pendingText(p, s('target'))
      if (cur === null) throw new ops.OpError(`No target ${s('target')}.`)
      const add = s('text')
      const [res, ev] = await textEdit(r, s('target'), cur ? cur.replace(/\s+$/, '') + '\n' + add : add, s('reason'), call.name)
      return { result: res, event: ev }
    }
    case 'add_section': {
      const after = typeof a.after_section_id === 'string' ? a.after_section_id : null
      const sec = await ops.addSection(opCtx(r), p, s('card_id') || null, s('title'), r.settings.requireChangeApproval ? '' : s('body'), after)
      if (r.settings.requireChangeApproval && s('body')) await ops.propose(opCtx(r), p, `section:${sec.id}:body`, s('body'), 'New section')
      return done(`Added section ${sec.id}.`, `Added section "${sec.title}"`)
    }
    case 'rename_section': {
      const sec = findSection(p, s('section_id'))?.[1]
      if (!sec) throw new ops.OpError('No section with that id.')
      await ops.setText(opCtx(r), p, `section:${sec.id}:title`, s('title'))
      return done('Renamed.', `Renamed a section to "${s('title')}"`)
    }
    case 'move_section':
      await ops.moveSection(opCtx(r), p, s('section_id'), Number(a.position))
      return done('Moved.', 'Moved a section')
    case 'remove_section': {
      const sec = await ops.removeSection(opCtx(r), p, s('section_id'))
      return done('Removed.', `Removed section "${sec.title}"`)
    }
    case 'add_greeting': {
      const g = await ops.addGreeting(opCtx(r), p, s('card_id') || null, r.settings.requireChangeApproval ? '' : s('text'))
      if (r.settings.requireChangeApproval) await ops.propose(opCtx(r), p, `greeting:${g.id}`, s('text'), 'New greeting')
      return done(`Added greeting ${g.id}.`, 'Added an alternate greeting')
    }
    case 'remove_greeting':
      await ops.removeGreeting(opCtx(r), p, s('greeting_id'))
      return done('Removed.', 'Removed an alternate greeting')
    case 'add_lore_entry': {
      const tpl = LORE_TEMPLATES.some(t => t.id === a.template) ? a.template : 'blank'
      const e = await ops.addEntry(opCtx(r), p, tpl, s('title'), {
        keys: s('keys'), constant: a.constant === true,
        ...(s('content') ? { content: r.settings.requireChangeApproval ? '' : s('content') } : {}),
      }, s('book_id') || null)
      if (r.settings.requireChangeApproval && s('content')) await ops.propose(opCtx(r), p, `lore:${e.id}:content`, s('content'), 'New entry')
      return done(`Added entry ${e.id}.`, `Added lore entry "${e.title || 'Untitled'}"`)
    }
    case 'set_lore_entry_options': {
      const id = s('entry_id')
      for (const k of ['constant', 'disabled', 'position', 'depth', 'order', 'probability']) if (a[k] !== undefined) await ops.setEntryOpt(opCtx(r), p, id, k, a[k])
      return done('Updated.', `Changed settings on "${findEntry(p, id)?.[1].title || 'an entry'}"`)
    }
    case 'add_lorebook': {
      const b = await ops.addBook(opCtx(r), p, s('name'))
      return done(`Made lorebook ${b.id}. Pass book_id "${b.id}" to add_lore_entry to fill it.`, `Made the lorebook "${bookDisplayName(p, b)}"`)
    }
    case 'move_lore_entry_to_book': {
      await ops.moveEntryToBook(opCtx(r), p, s('entry_id'), s('book_id'))
      return done('Moved.', `Moved "${findEntry(p, s('entry_id'))?.[1].title || 'an entry'}" to ${bookDisplayName(p, ops.needBook(p, s('book_id')))}`)
    }
    case 'remove_lore_entry':
      await ops.removeEntry(opCtx(r), p, s('entry_id'))
      return done('Removed.', 'Removed a lore entry')
    case 'set_format': {
      const f = r.formats.find(x => x.id === s('format_id') && x.enabled)
      if (!f) throw new ops.OpError('That format is not enabled. Use an id from the enabled list.')
      await ops.setFormat(opCtx(r), p, s('card_id') || null, f, a.add_missing_sections === true)
      return done(`Format is now ${f.name}.`, `Switched format to ${f.name}`)
    }
    case 'sort_raw_description': {
      const card = ops.needCard(p, s('card_id') || null)
      await ops.splitRaw(opCtx(r), p, card.id)
      return done(`Sorted into ${card.sections.length} sections. ${card.sections.map(x => `${x.title} (${x.id})`).join(', ')}`, 'Sorted a raw description into sections')
    }
    case 'add_card': {
      const f = r.formats.find(x => x.id === s('format_id') && x.enabled) ?? r.formats.find(x => x.enabled)
      const card = await ops.addCard(opCtx(r), p, f, s('name'))
      r.send({ type: 'focus_card', projectId: p.id, cardId: card.id })
      return done(`Added card ${card.id} for ${s('name')}. Its sections: ${card.sections.map(x => `${x.title} (${x.id})`).join(', ')}. Name field is [card:${card.id}:name].`, `Added a card for ${s('name')}`)
    }
    case 'add_relationship': {
      const from = await ops.resolveNode(opCtx(r), p, s('from'), true)
      const to = await ops.resolveNode(opCtx(r), p, s('to'), true)
      const l = await ops.addLink(opCtx(r), p, from, to, s('label'), a.reciprocal !== false)
      return done(`Linked (relationship id ${l.id}).`, `Linked ${nodeName(p, from)} ${l.reciprocal ? '↔' : '→'} ${nodeName(p, to)}: ${l.label}`)
    }
    case 'edit_relationship': {
      const id = s('relationship_id')
      const l = p.rel.links.find(x => x.id === id)
      if (!l) throw new ops.OpError('No relationship with that id.')
      if (typeof a.label === 'string') await ops.setText(opCtx(r), p, `rel:${id}:label`, a.label)
      if (typeof a.reciprocal === 'boolean') await ops.setLinkOpt(opCtx(r), p, id, 'reciprocal', a.reciprocal)
      if (a.reverse === true) await ops.setLinkOpt(opCtx(r), p, id, 'reverse', true)
      return done('Updated.', `Updated ${nodeName(p, l.from)} ${l.reciprocal ? '↔' : '→'} ${nodeName(p, l.to)}`)
    }
    case 'remove_relationship':
      await ops.removeLink(opCtx(r), p, s('relationship_id'))
      return done('Removed.', 'Removed a relationship')
    case 'add_person': {
      const id = await ops.resolveNode(opCtx(r), p, s('name'), false).catch(() => '')
      if (id) return done(`${s('name')} is already on the graph (id ${id}).`, `${s('name')} is already on the graph`)
      const n = await ops.addNode(opCtx(r), p, s('name'), s('note'))
      return done(`Added person ${n.id}.`, `Added ${n.name} to the graph`)
    }
    case 'remove_person':
      await ops.removeNode(opCtx(r), p, s('person_id'))
      return done('Removed.', 'Removed a person from the graph')
    case 'reply_comment': {
      const c = p.comments.find(x => x.id === s('comment_id'))
      if (!c) throw new ops.OpError('No comment with that id.')
      c.thread.push({ author: 'doodle', text: s('text'), ts: Date.now() })
      await saveProject(r.userId, p, true)
      return done('Replied.', `Replied to a comment on ${targetLabel(p, c.target)}`)
    }
    case 'resolve_comment': {
      const c = p.comments.find(x => x.id === s('comment_id'))
      if (!c) throw new ops.OpError('No comment with that id.')
      c.resolved = true
      await saveProject(r.userId, p, true)
      return done('Resolved.', `Resolved a comment on ${targetLabel(p, c.target)}`)
    }
    case 'ask_user': {
      const st = r.settings
      const recent = r.session.messages.slice(-8).filter(m => m.ask && m !== r.msg).length
      if (recent >= 1 || r.msg.ask) throw new ops.OpError('You asked a pop-up question recently. Ask this one in your reply in plain words instead.')
      const qs: AskQuestion[] = (Array.isArray(a.questions) ? a.questions : []).slice(0, Math.min(st.askMaxQuestions, 2)).map((q: any) => ({
        header: String(q?.header ?? '').slice(0, st.askHeaderMaxChars),
        question: String(q?.question ?? ''),
        options: (Array.isArray(q?.options) ? q.options : []).map(String).filter(Boolean).slice(0, st.askMaxOptions),
        multi: q?.multi === true,
      })).filter((q: AskQuestion) => q.question)
      if (!qs.length) throw new ops.OpError('ask_user needs at least one question.')
      const id = uid('ask')
      r.msg.ask = { id, questions: qs, answers: null, expiresAt: st.askTimeoutMinutes ? Date.now() + st.askTimeoutMinutes * 60_000 : 0 }
      r.progress()
      const answers = await wait<string[][] | null>(id, st.askTimeoutMinutes, null, r.signal)
      r.msg.ask.answers = answers ?? []
      r.progress()
      if (!answers) return done('The user did not answer in time. Carry on with your best guess and say what you assumed.', 'Asked a question (no answer)')
      return done(qs.map((q, i) => `${q.question}\nAnswer: ${(answers[i] ?? []).join(', ') || '(skipped)'}`).join('\n\n'), 'Asked the user')
    }
    case 'list_library_characters': {
      const res = await spindle.characters.list({ limit: 50, ...(s('search') ? { search: s('search').slice(0, 200) } : {}), userId: r.userId })
      return done(res.data.map(c => `${c.id}: ${c.name}${c.tags?.length ? ` [${c.tags.slice(0, 5).join(', ')}]` : ''}`).join('\n') || 'No characters found.', `Searched the library${s('search') ? ` for "${s('search')}"` : ''}`)
    }
    case 'read_library_character': {
      const c = await spindle.characters.get(s('character_id'), r.userId)
      if (!c) throw new ops.OpError('No character with that id.')
      const parts = [`Name: ${c.name}`, `Description:\n${clip(c.description, 12000)}`, `Personality: ${clip(c.personality, 3000)}`, `Scenario: ${clip(c.scenario, 3000)}`, `First message:\n${clip(c.first_mes, 4000)}`, `Example dialogue:\n${clip(c.mes_example, 4000)}`, `Tags: ${c.tags.join(', ')}`]
      return done(parts.join('\n\n'), `Read "${c.name}" from the library`)
    }
    case 'list_world_books': {
      const res = await spindle.world_books.list({ limit: 100, userId: r.userId })
      return done(res.data.map(b => `${b.id}: ${b.name}`).join('\n') || 'No lorebooks.', 'Listed lorebooks')
    }
    case 'read_world_book': {
      const b = await spindle.world_books.get(s('world_book_id'), r.userId)
      if (!b) throw new ops.OpError('No lorebook with that id.')
      const es = await spindle.world_books.entries.list(b.id, { limit: 500, userId: r.userId })
      return done(`Lorebook "${b.name}"\n\n` + es.data.map(e => `### ${e.comment || 'Untitled'} (keys: ${e.key.join(', ') || 'none'}${e.constant ? ', always on' : ''})\n${clip(e.content, 2500)}`).join('\n\n'), `Read lorebook "${b.name}"`)
    }
    case 'read_chat': {
      const chatId = s('chat_id') || r.session.pinnedChat?.chatId
      if (!chatId) throw new ops.OpError('No chat is pinned. Ask the user to pin one, or pass chat_id.')
      const text = await chatExcerpt(chatId, typeof a.from === 'number' ? a.from : null, typeof a.to === 'number' ? a.to : null, r.settings.chatReadLimit)
      return done(text, 'Read the roleplay chat')
    }
    case 'open_apply_review':
      r.send({ type: 'open_apply', projectId: p.id, note: s('note') })
      return done('Opened the review screen for the user.', 'Opened the apply review')
  }
  throw new ops.OpError(`Unknown tool ${call.name}.`)
}

// ---------- messages ----------

async function userParts(userId: string, m: DoodleMessage, withImages: boolean): Promise<string | LlmMessagePartDTO[]> {
  const texts: string[] = [m.text]
  const images: LlmMessagePartDTO[] = []
  for (const a of m.attachments) {
    if (a.kind === 'text') texts.push(`\n[Attached file: ${a.name}]\n${a.text ?? ''}`)
    else if (withImages) {
      const url = await readAttachment(userId, a.id)
      const mm = url.match(/^data:([^;]+);base64,(.*)$/s)
      if (mm) images.push({ type: 'image', data: mm[2], mime_type: mm[1] })
      else texts.push(`[Image ${a.name} could not be loaded]`)
    } else texts.push(`[Image attached earlier: ${a.name}]`)
  }
  const text = texts.join('\n').trim()
  return images.length ? [{ type: 'text', text }, ...images] : text
}

function assistantText(m: DoodleMessage) {
  const acts = m.tools.filter(t => t.status !== 'error').map(t => t.summary)
  return [m.text, acts.length ? `[My actions: ${acts.join('; ')}]` : ''].filter(Boolean).join('\n\n')
}

function reasoningFor(e: Settings['reasoningEffort']) {
  if (e === 'inherit') return undefined
  if (e === 'off') return { source: 'off' as const }
  return { source: 'custom' as const, effort: e }
}

function parameters(s: Settings) {
  const out: Record<string, number> = {}
  const wire: Record<string, string> = { temperature: 'temperature', maxTokens: 'max_tokens', contextSize: 'max_context_length', topP: 'top_p', minP: 'min_p', topK: 'top_k', frequencyPenalty: 'frequency_penalty', presencePenalty: 'presence_penalty', repetitionPenalty: 'repetition_penalty' }
  for (const [k, v] of Object.entries(s.samplers)) if (v !== null) out[wire[k]] = v
  return Object.keys(out).length ? out : undefined
}

export function systemPrompt(s: Settings, p: Project, formats: Format[], history: Change[], session: Session, chatText: string) {
  const parts = [s.persona.trim(), (s.systemPromptOverride ?? BUILTIN_BODY).trim()]
  const enabled = formats.filter(f => f.enabled)
  parts.push('# Enabled formats\n' + enabled.map(f => `- ${f.id}: ${f.name}. ${f.doodleNote}`).join('\n'))
  parts.push('# The project\n' + sheetText(p, formats))
  const since = changesSince(p, history, session.lastSeenChange[p.id] ?? 0)
  if (since) parts.push(since)
  if (p.instructions.trim()) parts.push('# Project instructions from the user\n' + p.instructions.trim())
  if (s.standingInstructions.trim()) parts.push('# Standing instructions from the user\n' + s.standingInstructions.trim())
  if (session.pinnedChat) parts.push(`# Pinned roleplay chat: "${session.pinnedChat.chatName}" with ${session.pinnedChat.characterName}\n${chatText}`)
  if (session.summary) parts.push('# Earlier in this conversation (summary)\n' + session.summary)
  if (session.mode === 'plan') parts.push(`# Planning mode is ON
The user wants to plan before anything is written. You can read the sheet, the library and chats, but tools that change the project are switched off.
- Talk the ideas through with the user and ask your questions.
- When there is enough to go on, write a clear plan in your reply: which cards, sections, lore entries, lorebooks and relationships you would add or change, and what each would say in a line or two. Use a short numbered list.
- Say the plan is ready and that the user can press "Build it" to switch to building. Do not pretend to have made changes.`)
  else if (session.messages.slice(session.summarizedCount).some(m => m.planned)) parts.push('# Building\nPlanning mode was switched off. If the user agreed to a plan above, carry it out now with your tools, step by step, then say what you did.')
  return parts.filter(Boolean).join('\n\n')
}

async function buildMessages(userId: string, s: Settings, session: Session, system: string): Promise<LlmMessageDTO[]> {
  const sys = s.jailbreak.trim() && s.jailbreakPlacement === 'system_suffix' ? `${system}\n\n${s.jailbreak.trim()}` : system
  const out: LlmMessageDTO[] = [{
    role: 'system',
    content: s.cacheMode === 'off' ? sys : [{ type: 'text', text: sys, cache_control: { type: 'ephemeral' } }],
  }]
  const msgs = session.messages.slice(session.summarizedCount).filter(m => !(m.role === 'assistant' && !m.text && !m.tools.length))
  const imageUsers = msgs.filter(m => m.role === 'user' && m.attachments.some(a => a.kind === 'image')).slice(-3)
  for (const m of msgs) {
    if (m.role === 'user') out.push({ role: 'user', content: await userParts(userId, m, imageUsers.includes(m)) })
    else out.push({ role: 'assistant', content: assistantText(m) })
  }
  const last = [...out].reverse().find(m => m.role === 'user')
  if (last && s.jailbreak.trim() && s.jailbreakPlacement === 'user_suffix') {
    if (typeof last.content === 'string') last.content += `\n\n${s.jailbreak.trim()}`
    else last.content = [...last.content, { type: 'text', text: s.jailbreak.trim() }]
  }
  if (last && s.cacheMode === 'full') {
    const parts: LlmMessagePartDTO[] = typeof last.content === 'string' ? [{ type: 'text', text: last.content }] : [...last.content]
    const end = parts[parts.length - 1]
    if (end.type === 'text') parts[parts.length - 1] = { ...end, cache_control: { type: 'ephemeral' } }
    last.content = parts
  }
  return out
}

function estimate(messages: LlmMessageDTO[]) {
  let n = 0
  for (const m of messages) {
    if (typeof m.content === 'string') n += estTokens(m.content)
    else for (const p of m.content) n += p.type === 'text' ? estTokens(p.text) : p.type === 'tool_result' ? estTokens(p.content) : p.type === 'image' ? 1200 : 50
  }
  return n
}

// ---------- compaction ----------

/** Share of the context window the chat is using, from the last real prompt size when there is one. */
export function contextUse(session: Session, s: Settings): number {
  const ctxSize = s.samplers.contextSize ?? 128000
  const live = session.messages.slice(session.summarizedCount)
  const last = [...live].reverse().find(m => m.role === 'assistant' && m.usage?.prompt)
  const est = estTokens(session.summary || '') + live.reduce((n, m) => n + estTokens(m.text) + m.attachments.reduce((k, a) => k + (a.kind === 'text' ? estTokens(a.text ?? '') : 1200), 0), 0)
  return Math.max(last?.usage?.prompt ?? 0, est) / ctxSize
}

export async function compact(userId: string, session: Session, s: Settings, force: boolean, signal: AbortSignal): Promise<boolean> {
  // a manual summary keeps only the latest exchange; the automatic one keeps a little more
  const keep = force ? 2 : 6
  const end = session.messages.length - keep
  if (end <= session.summarizedCount) return false
  if (!force && contextUse(session, s) < 0.84) return false
  const chunk = session.messages.slice(session.summarizedCount, end)
  const transcript = chunk.map(m => `${m.role === 'user' ? 'User' : 'Doodle'}: ${m.role === 'assistant' ? assistantText(m) : m.text}${m.attachments.length ? ` [attached: ${m.attachments.map(a => a.name).join(', ')}]` : ''}`).join('\n\n')
  const res: any = await spindle.generate.quiet({
    type: 'quiet',
    messages: [
      { role: 'system', content: 'Summarize this conversation between a user and Doodle, their character-card writing helper. Keep every decision, preference, open question and instruction the user gave. Plain prose, under 400 words.' },
      { role: 'user', content: (session.summary ? `Earlier summary:\n${session.summary}\n\n` : '') + transcript },
    ],
    ...(s.connectionId ? { connection_id: s.connectionId } : {}),
    signal,
    userId,
  } as any)
  const text = typeof res === 'string' ? res : String(res?.content ?? '')
  if (!text.trim()) return false
  session.summary = text.trim()
  session.summarizedCount = end
  return true
}

// ---------- the loop ----------

const running = new Map<string, AbortController>()

export function isRunning(sessionId: string) {
  return running.has(sessionId)
}

export function stop(sessionId: string) {
  running.get(sessionId)?.abort()
}

export interface TurnInput {
  userId: string
  session: Session
  project: Project
  userMessage: DoodleMessage
  send: Send
  pushProject: (p: Project) => void
}

async function streamOnce(r: RunCtx, messages: LlmMessageDTO[], onText: (t: string) => void, onReason: (t: string) => void) {
  const st = r.settings
  const req: any = {
    type: 'quiet', messages, tools: TOOLS, signal: r.signal, userId: r.userId,
    ...(st.connectionId ? { connection_id: st.connectionId } : {}),
  }
  const params = parameters(st)
  if (params) req.parameters = params
  if (!st.parallelToolCalls) req.parameters = { ...(req.parameters || {}), parallel_tool_calls: false }
  const reasoning = reasoningFor(st.reasoningEffort)
  if (reasoning) req.reasoning = reasoning

  let attempt = 0
  for (;;) {
    let got = false
    try {
      await respectLimits(r.userId, st, r.signal)
      let final: Extract<StreamChunkDTO, { type: 'done' }> | null = null
      for await (const chunk of spindle.generate.quietStream(req)) {
        if (chunk.type === 'token') { got = true; onText(chunk.token) }
        else if (chunk.type === 'reasoning') { got = true; onReason(chunk.token) }
        else if (chunk.type === 'done') final = chunk
      }
      if (!final) throw new Error('The model stream ended without a final response.')
      const used = final.usage?.total_tokens ?? estimate(messages)
      noteUsage(r.userId, used)
      if (st.debugLogging) spindle.log.info(`LumiSheet: turn used ${used} tokens, ${final.tool_calls?.length ?? 0} tool calls, finish ${final.finish_reason}`)
      return final
    } catch (err: any) {
      if (err?.name === 'AbortError' || r.signal.aborted) throw err
      if (got || attempt >= st.autoRetries) throw err
      attempt++
      if (st.debugLogging) spindle.log.warn(`LumiSheet: retry ${attempt} after ${err?.message || err}`)
      await new Promise(res => setTimeout(res, 1500 * attempt))
    }
  }
}

export async function runTurn(t: TurnInput): Promise<void> {
  const { userId, session, project } = t
  if (running.has(session.id)) throw new Error('Doodle is already working in this chat.')
  const ctrl = new AbortController()
  running.set(session.id, ctrl)
  const settings = await loadSettings(userId)
  const formats = await loadFormats(userId)

  const reply: DoodleMessage = { id: uid('m'), role: 'assistant', text: '', attachments: [], tools: [], ts: Date.now(), ...(session.mode === 'plan' ? { planned: true } : {}) }
  session.messages.push(reply)
  let lastSent = 0
  const progress = (force = false) => {
    const now = Date.now()
    if (!force && now - lastSent < 80) return
    lastSent = now
    t.send({ type: 'doodle_progress', sessionId: session.id, message: reply, running: true })
  }
  const r: RunCtx = {
    userId, session, project, settings, formats, send: t.send, signal: ctrl.signal, msg: reply,
    pushProject: () => t.pushProject(project), progress: () => progress(true),
  }

  try {
    if (settings.spendCapTokens && session.tokensSpent >= settings.spendCapTokens) {
      throw new Error(`This chat hit your spend cap of ${settings.spendCapTokens} tokens. Raise it in Doodle's settings or start a new chat.`)
    }
    if (settings.autoCompaction) {
      const did = await compact(userId, session, settings, false, ctrl.signal).catch(() => false)
      if (did) t.send({ type: 'toast', text: 'Doodle summarized older messages to save space.' })
    }
    const history = await loadHistory(userId, project.id)
    let chatText = ''
    if (session.pinnedChat) {
      chatText = await chatExcerpt(session.pinnedChat.chatId, session.pinnedChat.from, session.pinnedChat.to, settings.chatReadLimit)
        .catch(e => `(Could not read the pinned chat: ${e?.message || e})`)
    }
    const system = systemPrompt(settings, project, formats, history, session, chatText)
    session.lastSeenChange[project.id] = Date.now()
    project.feedback = []
    await saveProject(userId, project, true)

    const convo = await buildMessages(userId, settings, session, system)
    const tail: LlmMessageDTO[] = []
    if (settings.jailbreak.trim() && settings.jailbreakPlacement === 'assistant_prefill') tail.push({ role: 'assistant', content: settings.jailbreak.trim() })

    let textSoFar = ''
    for (let round = 0; round < settings.maxToolRounds; round++) {
      let roundText = ''
      const final = await streamOnce(r, [...convo, ...tail], tok => {
        roundText += tok
        reply.text = (textSoFar ? textSoFar + '\n\n' : '') + roundText
        progress()
      }, tok => {
        if (!settings.showReasoning) return
        reply.reasoning = (reply.reasoning ?? '') + tok
        progress()
      })
      const content = (final.content || roundText).trim()
      textSoFar = [textSoFar, content].filter(Boolean).join('\n\n')
      reply.text = textSoFar
      if (final.reasoning && settings.showReasoning && !reply.reasoning) reply.reasoning = final.reasoning
      const used = final.usage?.total_tokens ?? 0
      session.tokensSpent += used
      reply.usage = { prompt: (reply.usage?.prompt ?? 0) + (final.usage?.prompt_tokens ?? 0), completion: (reply.usage?.completion ?? 0) + (final.usage?.completion_tokens ?? 0) }
      progress(true)

      let calls = final.tool_calls ?? []
      if (!calls.length) break
      const skipped = settings.parallelToolCalls ? [] : calls.slice(1)
      if (!settings.parallelToolCalls) calls = calls.slice(0, 1)

      const assistantParts: LlmMessagePartDTO[] = []
      if (content) assistantParts.push({ type: 'text', text: content })
      for (const c of [...calls, ...skipped]) assistantParts.push({ type: 'tool_use', id: c.call_id, name: c.name, input: c.args || {}, ...(c.thought_signature ? { thought_signature: c.thought_signature } : {}) })
      convo.push({ role: 'assistant', content: assistantParts })

      const results: LlmMessagePartDTO[] = []
      for (const c of calls) {
        let out: { result: string; event: ToolEvent; error?: boolean }
        try { out = await runTool(r, c) }
        catch (err: any) {
          if (err?.name === 'AbortError' || ctrl.signal.aborted) throw err
          out = { result: `Error: ${err?.message || err}`, event: { name: c.name, summary: `${c.name} failed: ${err?.message || err}`, status: 'error' }, error: true }
        }
        reply.tools.push(out.event)
        let result = out.result
        if (settings.toolOutputCapTokens && estTokens(result) > settings.toolOutputCapTokens) {
          result = result.slice(0, settings.toolOutputCapTokens * 4) + '\n[Output cut to fit the tool output cap.]'
        }
        results.push({ type: 'tool_result', tool_use_id: c.call_id, content: result, ...(out.error ? { is_error: true } : {}) })
        t.pushProject(project)
        progress(true)
      }
      for (const c of skipped) results.push({ type: 'tool_result', tool_use_id: c.call_id, content: 'Skipped: one tool call per round is allowed. Call it again if still needed.', is_error: true })
      convo.push({ role: 'user', content: results })

      if (settings.spendCapTokens && session.tokensSpent >= settings.spendCapTokens) {
        reply.error = `Stopped at your spend cap of ${settings.spendCapTokens} tokens.`
        break
      }
      if (round === settings.maxToolRounds - 1) reply.error = `Stopped after ${settings.maxToolRounds} tool rounds (your limit).`
    }
    if (!reply.text && !reply.tools.length) reply.error = reply.error ?? 'Doodle returned an empty reply.'
  } catch (err: any) {
    if (err?.name === 'AbortError' || ctrl.signal.aborted) reply.error = 'Stopped.'
    else reply.error = err?.message || String(err)
  } finally {
    running.delete(session.id)
    session.lastSeenChange[project.id] = Date.now()
    if (session.title === 'New chat' && t.userMessage.text.trim()) session.title = t.userMessage.text.trim().slice(0, 48)
    await saveSession(userId, session)
    t.pushProject(project)
    t.send({ type: 'doodle_done', session })
  }
}
