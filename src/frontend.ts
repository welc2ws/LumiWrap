import type { SpindleFrontendContext } from 'lumiverse-spindle-types'
import {
  CARD_TEXT_FIELDS,
  cardById,
  allEntries,
  bookById,
  bookDisplayName,
  findEntry,
  type LoreBook,
  type LoreEntry,
  cardDisplayName,
  cardOfTarget,
  compileProjectCard,
  findSection,
  relLinesFor,
  nodeName,
  relText,
  type CardDoc,
  COMPILED_LABELS,
  LORE_POSITIONS,
  LORE_TEMPLATES,
  SAMPLER_DEFS,
  SELECTIVE_LOGIC,
  characterAvatarUrl,
  compileCard,
  compiledValue,
  estTokens,
  fmtTok,
  readTarget,
  splitKeys,
  suggestChip,
  targetLabel,
  uid,
  writeTarget,
  type Change,
  type Comment,
  type DoodleMessage,
  type Format,
  type Project,
  type ProjectSummary,
  type Proposal,
  type Session,
  type SessionSummary,
  type Settings,
} from './shared'
import { STYLES } from './ui/styles'
import { I, bytesToBase64, clockTime, dayLabel, diffHtml, esc, fmtBytes, md, timeAgo } from './ui/util'

type Tab = 'sheet' | 'lore' | 'rel' | 'output' | 'doodle' | 'history'
type Overlay =
  | { kind: 'projects' }
  | { kind: 'picker'; mode: 'edit' | 'new' | 'add'; search: string; results: any[] | null; withLore: boolean; total: number }
  | { kind: 'books'; results: any[] | null; asNew: boolean }
  | { kind: 'pin'; results: any[] | null; chat: any | null; length: number | null; from: number; to: number; onlyCard: boolean }
  | { kind: 'apply'; preview: any | null; busy: boolean; cards: Map<string, { on: boolean; fields: Set<string>; avatar: boolean }>; books: Set<string>; deleteRemote: Set<string>; note: string }
  | { kind: 'settings'; section: string }
  | { kind: 'format'; draft: Format }
  | { kind: 'prompt'; text: string | null }
  | { kind: 'instructions' }
  | { kind: 'export' }

interface Approval { id: string; sessionId: string; tool: string; summary: string }

export function setup(ctx: SpindleFrontendContext) {
  const removeStyle = ctx.dom.addStyle(STYLES)
  const tab = ctx.ui.registerDrawerTab({
    id: 'lumisheet',
    title: 'LumiSheet',
    shortName: 'Sheet',
    iconSvg: I.logo,
  })
  const host = tab.root as HTMLElement
  host.style.height = '100%'
  host.classList.add('ls-host')
  const root = document.createElement('div')
  root.className = 'ls'
  host.appendChild(root)
  const toastEl = document.createElement('div')
  toastEl.className = 'ls-toast'
  toastEl.setAttribute('role', 'status')
  toastEl.setAttribute('aria-live', 'polite')

  const S = {
    ready: false,
    version: '',
    settings: null as Settings | null,
    defaults: null as { persona: string; body: string } | null,
    formats: [] as Format[],
    projects: [] as ProjectSummary[],
    sessions: [] as SessionSummary[],
    connections: [] as Array<{ id: string; name: string; model: string; provider: string; isDefault: boolean }>,
    missing: [] as string[],
    project: null as Project | null,
    history: [] as Change[],
    session: null as Session | null,
    running: false,
    tab: 'sheet' as Tab,
    expanded: false,
    overlay: null as Overlay | null,
    approvals: [] as Approval[],
    composer: { text: '', files: [] as Array<{ name: string; mime: string; data: string; preview?: string }> },
    openEntries: new Set<string>(),
    openChanges: new Set<string>(),
    editingProposal: new Map<string, string>(),
    commentDraft: null as { target: string; quote: string } | null,
    showResolved: false,
    hFilter: 'all' as 'all' | 'you' | 'doodle' | 'apply',
    hSearch: '',
    sessionScope: 'project' as 'project' | 'all',
    armed: null as string | null,
    menu: null as string | null,
    storageUsed: null as number | null,
    askPicks: new Map<string, Set<string>[]>(),
    openTools: new Set<string>(),
    openReasoning: new Set<string>(),
    error: '' as string,
    activeCardId: null as string | null,
    relSel: null as string | null,
    relDraft: { from: '', to: '', label: '', reciprocal: true },
    outCardId: null as string | null,
    renaming: null as { kind: 'project' | 'session'; id: string } | null,
    editingMsg: null as { id: string; text: string } | null,
    activeBookId: null as string | null,
    relView: { z: 1, cx: 320, cy: 205, tall: false },
    closedReasoning: new Set<string>(),
    planNext: false,
    compacting: false,
  }

  const send = (m: Record<string, unknown>) => ctx.sendToBackend(m)
  let reqN = 0
  const waiting = new Map<string, (m: any) => void>()
  function request<T = any>(type: string, payload: Record<string, unknown> = {}): Promise<T> {
    const requestId = 'r' + ++reqN
    return new Promise(res => { waiting.set(requestId, res); send({ type, requestId, ...payload }) })
  }

  // ---------- pending text edits ----------
  const pend = new Map<string, { value: string; projectId: string; timer: ReturnType<typeof setTimeout> }>()
  function sendEdit(target: string) {
    const e = pend.get(target)
    if (!e) return
    clearTimeout(e.timer)
    pend.delete(target)
    send({ type: 'edit_text', projectId: e.projectId, target, value: e.value })
  }
  function editText(target: string, value: string) {
    const p = S.project
    if (!p) return
    const nm = /^card:([^:]+):name$/.exec(target)
    if (nm && p.cards[0]?.id === nm[1]) {
      const before = p.cards[0].card.name
      if (p.name === 'Untitled project' || p.name === before) p.name = value.trim() || 'Untitled project'
    }
    writeTarget(p, target, value)
    const old = pend.get(target)
    if (old) clearTimeout(old.timer)
    pend.set(target, { value, projectId: p.id, timer: setTimeout(() => sendEdit(target), 450) })
  }
  function flushEdits() { for (const t of [...pend.keys()]) sendEdit(t) }

  // ---------- toast ----------
  let toastTimer: ReturnType<typeof setTimeout> | undefined
  function toast(text: string, bad = false) {
    toastEl.textContent = text
    toastEl.classList.toggle('bad', bad)
    toastEl.classList.add('show')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), bad ? 4200 : 2200)
  }

  // ---------- helpers ----------
  const fmtOf = (c: CardDoc) => S.formats.find(f => f.id === c.formatId)
  /** The card the Sheet is showing. */
  const ac = (p: Project): CardDoc => cardById(p, S.activeCardId) ?? p.cards[0]
  /** The lorebook the Lore tab is showing. */
  const ab = (p: Project): LoreBook => bookById(p, S.activeBookId) ?? p.lorebooks[0]
  const wide = () => S.expanded && window.innerWidth >= 1050
  const proposalFor = (p: Project, target: string) => p.proposals.find(x => x.target === target)

  function lastAuthors(): Map<string, string> {
    const m = new Map<string, string>()
    for (const c of S.history) if (c.kind === 'text' && !c.reverted) m.set(c.target, c.author)
    return m
  }

  function armBtn(key: string, label: string, act: string, extra = '', cls = 'ls-btn small danger') {
    const on = S.armed === key
    return `<button class="${cls}${on ? ' armed' : ''}" data-act="${on ? act : 'arm'}" data-arm="${esc(key)}" ${extra}>${on ? 'Sure?' : label}</button>`
  }

  function autosize(el: HTMLTextAreaElement) {
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight + 2, 4000) + 'px'
  }

  function download(name: string, mime: string, text?: string, base64?: string) {
    let blob: Blob
    if (base64) {
      const bin = atob(base64)
      const bytes = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
      blob = new Blob([bytes], { type: mime })
    } else blob = new Blob([text ?? ''], { type: mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
    toast(`Downloaded ${name}`)
  }

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); toast('Copied') }
    catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      try { document.execCommand('copy'); toast('Copied') } catch { toast('Copy was blocked by the browser', true) }
      ta.remove()
    }
  }

  async function pick(accept: string[], multiple: boolean) {
    const up = (ctx as any).uploads
    if (up?.pickFile) return up.pickFile({ accept, multiple, maxSizeBytes: 40 * 1024 * 1024 }) as Promise<Array<{ name: string; mimeType: string; sizeBytes: number; bytes: Uint8Array }>>
    return new Promise<Array<{ name: string; mimeType: string; sizeBytes: number; bytes: Uint8Array }>>(resolve => {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = accept.join(',')
      input.multiple = multiple
      input.onchange = async () => {
        const out = []
        for (const f of Array.from(input.files ?? [])) out.push({ name: f.name, mimeType: f.type, sizeBytes: f.size, bytes: new Uint8Array(await f.arrayBuffer()) })
        resolve(out)
      }
      input.click()
    })
  }

  function guessMime(name: string, mime: string) {
    if (mime) return mime
    if (/\.png$/i.test(name)) return 'image/png'
    if (/\.jpe?g$/i.test(name)) return 'image/jpeg'
    if (/\.webp$/i.test(name)) return 'image/webp'
    if (/\.gif$/i.test(name)) return 'image/gif'
    if (/\.json$/i.test(name)) return 'application/json'
    if (/\.md$/i.test(name)) return 'text/markdown'
    return 'text/plain'
  }

  // ---------- focus-preserving render ----------
  interface FocusSnap { key: string; start: number | null; end: number | null; scroll: number }
  function snapFocus(): FocusSnap | null {
    const el = document.activeElement as HTMLInputElement | HTMLTextAreaElement | null
    if (!el || !root.contains(el)) return null
    const key = el.getAttribute('data-fkey')
    if (!key) return null
    let start: number | null = null, end: number | null = null
    try { start = el.selectionStart; end = el.selectionEnd } catch { /* not a text input */ }
    return { key, start, end, scroll: el.scrollTop }
  }
  function restoreFocus(f: FocusSnap | null) {
    if (!f) return
    const el = root.querySelector(`[data-fkey="${CSS.escape(f.key)}"]`) as HTMLInputElement | HTMLTextAreaElement | null
    if (!el) return
    el.focus({ preventScroll: true })
    try { if (f.start !== null) el.setSelectionRange(f.start, f.end ?? f.start) } catch { /* ignore */ }
    el.scrollTop = f.scroll
  }

  function render() {
    const f = snapFocus()
    const mainScroll = (root.querySelector('[data-pane="main"]') as HTMLElement | null)?.scrollTop ?? 0
    const thread = root.querySelector('.ls-thread-list') as HTMLElement | null
    const threadAtBottom = !thread || stick
    const threadScroll = thread?.scrollTop ?? 0
    const overlayScroll = (root.querySelector('.ls-obody') as HTMLElement | null)?.scrollTop ?? 0

    root.classList.toggle('expanded', S.expanded)
    root.classList.toggle('wide', wide())
    if (S.tab === 'doodle' && wide()) S.tab = 'sheet'
    root.innerHTML = head() + banners() +
      `<div class="ls-main"><div class="ls-pane" data-pane="main">${S.tab === 'doodle' ? doodlePane() : body()}</div>${wide() ? `<div class="ls-side">${doodlePane()}</div>` : ''}</div>` +
      overlayHtml()
    root.appendChild(toastEl)

    const main = root.querySelector('[data-pane="main"]') as HTMLElement | null
    if (main) main.scrollTop = mainScroll
    const t2 = root.querySelector('.ls-thread-list') as HTMLElement | null
    if (t2) t2.scrollTop = threadAtBottom ? t2.scrollHeight : threadScroll
    const ob = root.querySelector('.ls-obody') as HTMLElement | null
    if (ob) ob.scrollTop = overlayScroll
    root.querySelectorAll<HTMLTextAreaElement>('textarea.ls-text, .ls-cbox textarea, .ls-review textarea, textarea.ls-msg-edit').forEach(autosize)
    restoreFocus(f)
    const badge = badgeCount() ? String(badgeCount()) : null
    if (badge !== lastBadge) { lastBadge = badge; tab.setBadge(badge) }
  }

  let lastBadge: string | null = null

  // On phones the on-screen keyboard covers the bottom of the drawer without resizing it,
  // so lift the layout by however much of LumiSheet the keyboard hides.
  const vv = window.visualViewport
  function fitKeyboard() {
    if (!vv) return
    const r = root.getBoundingClientRect()
    const visibleBottom = vv.offsetTop + vv.height
    const hidden = Math.max(0, Math.round(r.bottom - visibleBottom))
    const kb = hidden > 60 ? hidden : 0
    if (root.style.getPropertyValue('--ls-kb') !== kb + 'px') root.style.setProperty('--ls-kb', kb + 'px')
    if (kb) {
      const el = document.activeElement as HTMLElement | null
      if (el && root.contains(el) && el.closest('.ls-composer')) requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest' }))
    }
  }
  vv?.addEventListener('resize', fitKeyboard)
  vv?.addEventListener('scroll', fitKeyboard)
  root.addEventListener('focusin', () => setTimeout(fitKeyboard, 300))
  root.addEventListener('focusout', () => setTimeout(fitKeyboard, 300))
  let pendingFocus: string | null = null

  // Follow new text only while the reader is at the bottom; scrolling up stops the follow until they come back down.
  let stick = true
  root.addEventListener('scroll', e => {
    const el = e.target as HTMLElement
    if (el?.classList?.contains('ls-thread-list')) stick = el.scrollHeight - el.scrollTop - el.clientHeight < 40
  }, true)

  function renderThreadOnly() {
    const lists = root.querySelectorAll<HTMLElement>('.ls-thread-list')
    if (!lists.length) { render(); return }
    const sess = S.session
    const last = sess?.messages[sess.messages.length - 1]
    lists.forEach(el => {
      const keep = el.scrollTop
      const reason = last ? (el.querySelector(`[data-rb="${CSS.escape(last.id)}"]`) as HTMLElement | null) : null
      const reasonAtEnd = !reason || reason.scrollHeight - reason.scrollTop - reason.clientHeight < 30
      const node = last ? el.querySelector(`[data-mid="${CSS.escape(last.id)}"]`) : null
      // only the message that is changing is redrawn, so nothing above it moves
      if (node && last && last.role === 'assistant' && !S.approvals.length) node.outerHTML = doodleMsg(last, true)
      else el.innerHTML = threadHtml()
      if (stick) el.scrollTop = el.scrollHeight
      else el.scrollTop = keep
      const rb = last ? (el.querySelector(`[data-rb="${CSS.escape(last.id)}"]`) as HTMLElement | null) : null
      if (rb && reasonAtEnd) rb.scrollTop = rb.scrollHeight
    })
    const btn = root.querySelector('[data-act="send"],[data-act="stop"]') as HTMLButtonElement | null
    if (btn) {
      btn.outerHTML = sendBtn()
    }
  }

  function badgeCount() {
    return (S.project?.proposals.length ?? 0) + S.approvals.length + (pendingAsk() ? 1 : 0)
  }

  function pendingAsk() {
    const m = S.session?.messages[S.session.messages.length - 1]
    return m?.ask && !m.ask.answers ? m.ask : null
  }

  // ---------- header ----------
  function head() {
    const p = S.project
    const sub = !p ? '' : p.cards.length > 1 ? `${p.cards.length} cards` : p.cards[0]?.mode === 'edit' && p.cards[0].characterName ? `editing ${p.cards[0].characterName}` : 'new card'
    const props = p?.proposals.length ?? 0
    const loreProps = p ? p.proposals.filter(x => x.target.startsWith('lore:')).length : 0
    const relProps = p ? p.proposals.filter(x => x.target.startsWith('rel:') || x.target.startsWith('node:')).length : 0
    const sheetProps = props - loreProps - relProps
    const openComments = p ? p.comments.filter(c => !c.resolved).length : 0
    const tabs: Array<[Tab, string, string, string]> = [
      ['sheet', 'Sheet', I.sheet, sheetProps ? `<span class="ls-badge">${sheetProps}</span>` : ''],
      ['lore', 'Lore', I.book, loreProps ? `<span class="ls-badge">${loreProps}</span>` : ''],
      ['rel', 'Links', I.graph, relProps ? `<span class="ls-badge">${relProps}</span>` : ''],
      ['output', 'Output', I.eye, openComments ? `<span class="ls-badge blue">${openComments}</span>` : ''],
      ['doodle', 'Doodle', I.paw, S.approvals.length || pendingAsk() ? `<span class="ls-badge">!</span>` : S.running ? '<span class="ls-dot" style="color:var(--ls-doodle)"></span>' : ''],
      ['history', 'History', I.clock, ''],
    ]
    return `<div class="ls-head"><div class="ls-headrow">
      <span class="ls-logo">${I.logo}</span>
      <button class="ls-projbtn" data-act="open-projects" title="Switch project">
        <span class="ls-projname">${esc(p ? p.name : 'LumiSheet')}</span><span class="ls-projsub">${esc(sub)}</span>${I.down}
      </button>
      <button class="ls-icon" data-act="toggle-expand" title="${S.expanded ? 'Back to the sidebar (Esc)' : 'Fullscreen'}">${S.expanded ? I.collapse : I.expand}</button>
      <button class="ls-icon" data-act="open-settings" title="Settings">${I.gear}</button>
    </div>
    <div class="ls-tabs" role="tablist">${tabs.filter(t => !(t[0] === 'doodle' && wide())).map(([id, label, icon, badge]) =>
      `<button class="ls-tab${S.tab === id ? ' on' : ''}" data-act="tab" data-tab="${id}" role="tab" aria-selected="${S.tab === id}">${icon}<span class="ls-tablabel">${label}</span>${badge}</button>`).join('')}</div>
    </div>`
  }

  function banners() {
    const out: string[] = []
    if (S.missing.length) out.push(`<div class="ls-banner">LumiSheet is missing permissions: <b>${esc(S.missing.join(', '))}</b>. Grant them in the Extensions panel, then reload.</div>`)
    if (S.error) out.push(`<div class="ls-banner"><span>${esc(S.error)}</span><button class="ls-btn small ghost" data-act="dismiss-error">${I.x}</button></div>`)
    return out.join('')
  }

  // ---------- body ----------
  function body() {
    if (!S.ready) return `<div class="ls-doc"><p class="ls-empty">Loading…</p></div>`
    if (!S.project) return noProject()
    if (S.tab === 'lore') return loreTab(S.project)
    if (S.tab === 'output') return outputTab(S.project)
    if (S.tab === 'rel') return relTab(S.project)
    if (S.tab === 'history') return historyTab(S.project)
    return sheetTab(S.project)
  }

  function noProject() {
    return `<div class="ls-doc" style="text-align:center;padding-top:50px">
      <div class="ls-logo" style="width:52px;height:52px;margin:0 auto 12px">${I.logo}</div>
      <h2 style="margin:0 0 6px">No project open</h2>
      <p class="ls-sub" style="margin:0 0 18px">A project holds one or more cards, a shared lorebook, a relationship map, and its change history.</p>
      <div class="ls-row" style="justify-content:center">
        <button class="ls-btn primary" data-act="new-blank">${I.plus} New card</button>
        <button class="ls-btn" data-act="open-picker" data-mode="new">${I.user} Edit a library card</button>
        <button class="ls-btn" data-act="import-card">${I.upload} Import a card file</button>
      </div>
      ${S.projects.length ? `<p style="margin-top:22px"><button class="ls-btn ghost" data-act="open-projects">Open an existing project (${S.projects.length})</button></p>` : ''}
    </div>`
  }

  // ---------- shared blocks ----------
  function commentsFor(p: Project, target: string) {
    const list = p.comments.filter(c => c.target === target && (S.showResolved || !c.resolved))
    let out = list.map(c => threadHtml1(c)).join('')
    if (S.commentDraft?.target === target) {
      out += `<div class="ls-thread">${S.commentDraft.quote ? `<div class="ls-quote">${esc(S.commentDraft.quote)}</div>` : ''}
        <div class="ls-cform"><input class="ls-input" data-fkey="cdraft" data-role="comment-draft" placeholder="Comment for you and Doodle…"><button class="ls-btn small primary" data-act="comment-save">Comment</button><button class="ls-btn small ghost" data-act="comment-cancel">Cancel</button></div></div>`
    }
    return out
  }

  function threadHtml1(c: Comment) {
    return `<div class="ls-thread${c.resolved ? ' resolved' : ''}">
      ${c.quote ? `<div class="ls-quote">${esc(c.quote)}</div>` : ''}
      ${c.thread.map(m => `<div class="ls-cmsg ${m.author}"><b>${m.author === 'doodle' ? 'Doodle' : 'You'}</b> <span class="ls-sub">${timeAgo(m.ts)}</span><div>${esc(m.text)}</div></div>`).join('')}
      <div class="ls-cform"><input class="ls-input" data-fkey="creply-${c.id}" data-role="comment-reply" data-id="${c.id}" placeholder="Reply…">
        <button class="ls-btn small ghost" data-act="comment-resolve" data-id="${c.id}" data-resolved="${!c.resolved}">${c.resolved ? 'Reopen' : I.check + ' Resolve'}</button>
        ${armBtn('cdel:' + c.id, I.trash, 'comment-delete', `data-id="${c.id}"`, 'ls-btn small ghost')}</div>
    </div>`
  }

  function reviewBox(pr: Proposal) {
    const editing = S.editingProposal.get(pr.id)
    if (editing !== undefined) {
      return `<div class="ls-review"><div class="ls-review-strip">${I.paw} Editing Doodle's suggestion</div>
        <textarea data-fkey="pe-${pr.id}" data-role="proposal-edit" data-id="${pr.id}">${esc(editing)}</textarea>
        <div class="ls-review-actions"><button class="ls-btn small primary" data-act="proposal-keep-edited" data-id="${pr.id}">${I.check} Keep my version</button><button class="ls-btn small ghost" data-act="proposal-edit-cancel" data-id="${pr.id}">Back</button></div></div>`
    }
    return `<div class="ls-review">
      <div class="ls-review-strip">${I.paw} Doodle suggests${pr.reason ? `: ${esc(pr.reason)}` : ''} <span class="ls-grow"></span><span class="ls-sub">${timeAgo(pr.ts)}</span></div>
      <div class="ls-review-body">${diffHtml(pr.before, pr.after)}</div>
      <div class="ls-review-actions">
        <button class="ls-btn small primary" data-act="proposal-keep" data-id="${pr.id}">${I.check} Keep</button>
        <button class="ls-btn small" data-act="proposal-decline" data-id="${pr.id}">Not this one</button>
        <button class="ls-btn small ghost" data-act="proposal-edit" data-id="${pr.id}">${I.edit} Edit</button>
      </div></div>`
  }

  interface BlockOpts {
    label?: string
    titleTarget?: string
    placeholder?: string
    hint?: string
    tools?: string
    minRows?: number
    blockId?: string
  }

  function textBlock(p: Project, target: string, o: BlockOpts, authors: Map<string, string>) {
    const value = readTarget(p, target) ?? ''
    const pr = proposalFor(p, target)
    const who = authors.get(target)
    const chip = !pr ? suggestChip(p, target, S.settings?.tokenBudget ?? null) : null
    const tok = estTokens(value)
    const title = o.titleTarget
      ? `<input class="ls-btitle" data-fkey="${o.titleTarget}" data-target="${o.titleTarget}" value="${esc(readTarget(p, o.titleTarget) ?? '')}" placeholder="Section title">`
      : `<span class="ls-blabel">${esc(o.label ?? targetLabel(p, target))}</span>`
    return `<div class="ls-block${who ? ' by-' + who : ''}" ${o.blockId ? `id="${o.blockId}"` : ''} data-block="${esc(target)}">
      <div class="ls-bhead">${title}
        <span class="ls-tok" data-tok-for="${esc(target)}">${tok ? `~${fmtTok(tok)}` : ''}</span>
        <span class="ls-btools">
          <button class="ls-icon" data-act="ask-doodle" data-for="${esc(target)}" title="Ask Doodle about this">${I.sparkle}</button>
          <button class="ls-icon" data-act="comment" data-for="${esc(target)}" title="Comment (select text first to quote it)">${I.comment}</button>
          ${o.tools ?? ''}
        </span>
      </div>
      ${o.hint ? `<p class="ls-hint">${esc(o.hint)}</p>` : ''}
      ${pr ? reviewBox(pr) : `<textarea class="ls-text" rows="${o.minRows ?? 2}" data-fkey="${esc(target)}" data-target="${esc(target)}" placeholder="${esc(o.placeholder ?? '')}">${esc(value)}</textarea>`}
      ${chip ? `<button class="ls-chip${chip.quiet ? ' quiet' : ''}" data-act="chip" data-draft="${esc(chip.draft)}">${I.sparkle} ${esc(chip.label)}</button>` : ''}
      ${commentsFor(p, target)}
    </div>`
  }

  function group(title: string, right = '') {
    return `<div class="ls-group"><h3>${esc(title)}</h3><span class="ls-line"></span>${right}</div>`
  }

  // ---------- sheet ----------
  function avatarBg(c: CardDoc) {
    return c.avatar ? `style="background-image:url('${c.avatar.replace(/'/g, '%27')}')"` : ''
  }

  /** The row of cards at the top of the Sheet and Output tabs. */
  function cardStrip(p: Project, active: CardDoc, act = 'card-pick') {
    const props = (c: CardDoc) => p.proposals.filter(x => cardOfTarget(p, x.target)?.id === c.id).length
    const pills = p.cards.map(c => `<button class="ls-cpill${c.id === active.id ? ' on' : ''}" data-act="${act}" data-id="${c.id}" title="${esc(cardDisplayName(c))}">
        <span class="ls-cpill-av${c.avatar ? ' has' : ''}" ${avatarBg(c)}>${c.avatar ? '' : esc(cardDisplayName(c).slice(0, 1).toUpperCase())}</span>
        <span class="ls-cpill-name">${esc(cardDisplayName(c))}</span>${props(c) ? `<span class="ls-badge">${props(c)}</span>` : ''}</button>`).join('')
    const add = act === 'card-pick' ? `<span style="position:relative;flex:none"><button class="ls-cpill add" data-act="menu" data-menu="add-card" title="Add a card to this project">${I.plus}<span class="ls-cpill-name">Card</span></button>
      ${S.menu === 'add-card' ? `<div class="ls-menu right">
        <button data-act="card-add">${I.plus} Blank card</button>
        ${S.formats.some(f => f.id === 'side' && f.enabled) ? `<button data-act="card-add" data-format="side">${I.user} Side character</button>` : ''}
        <button data-act="open-picker" data-mode="add">${I.user} From your library</button>
        <button data-act="import-card" data-into="1">${I.upload} From a card file</button>
        <button data-act="card-duplicate" data-id="${active.id}">${I.copy} Copy of ${esc(cardDisplayName(active))}</button>
      </div>` : ''}</span>` : ''
    return `<div class="ls-cstripwrap"><div class="ls-cstrip" role="tablist" aria-label="Cards in this project">${pills}</div>${add}</div>`
  }

  function sheetTab(p: Project) {
    const card = ac(p)
    const fmt = fmtOf(card)
    const authors = lastAuthors()
    const compiled = compileProjectCard(p, card, S.formats)
    const total = COMPILED_LABELS.reduce((n, [k]) => n + estTokens(compiledValue(compiled, k)), 0)
    const last = [...S.history].reverse().find(c => c.kind !== 'apply')
    const budget = S.settings?.tokenBudget
    const hints = new Map((fmt?.sections ?? []).map(s => [s.title.trim().toLowerCase(), s.hint]))
    const props = p.proposals.filter(x => !x.target.startsWith('lore:') && !x.target.startsWith('rel:') && !x.target.startsWith('node:'))
    const ci = p.cards.indexOf(card)
    const multi = p.cards.length > 1
    const cid = card.id
    const relLines = p.rel.output === 'cards' ? relLinesFor(p, cid) : []

    let html = `<div class="ls-toolbar">
        <select class="ls-select" data-change="format" data-card="${cid}" title="Card format">${S.formats.filter(f => f.enabled || f.id === card.formatId).map(f => `<option value="${esc(f.id)}"${f.id === card.formatId ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select>
        <span class="ls-meta" title="Estimated tokens in the finished card" data-role="total-tok">~${fmtTok(total)} tokens${budget ? ` / ${fmtTok(budget)}` : ''}</span>
        <span class="ls-grow"></span>
        <button class="ls-btn small primary" data-act="open-apply" title="Save to your Lumiverse library">${I.apply}<span class="ls-lbl">Apply</span></button>
      </div>
      ${cardStrip(p, card)}
      <div class="ls-doc">
      <div class="ls-cardhead">
        <button class="ls-avatar${card.avatar ? ' has' : ''}" data-act="pick-avatar" data-card="${cid}" title="${card.avatar ? 'Change avatar' : 'Add an avatar image'}" ${avatarBg(card)}>${card.avatar ? '' : I.image}</button>
        <div class="ls-cardhead-main">
          <input class="ls-title" data-fkey="card:${cid}:name" data-target="card:${cid}:name" value="${esc(card.card.name)}" placeholder="Character name">
          <div class="ls-byline">
            ${card.mode === 'edit' && card.characterId
              ? `<span class="ls-meta">${I.link} Editing <b>${esc(card.characterName || card.card.name)}</b></span>
                 <button class="ls-link" data-act="open-picker" data-mode="edit">Change</button>
                 ${S.armed === 'unlink:' + cid ? `<button class="ls-link danger" data-act="unlink-character" data-card="${cid}">Sure? Make it a new card</button>` : `<button class="ls-link" data-act="arm" data-arm="unlink:${cid}">Make it new</button>`}`
              : `<span class="ls-meta">${I.plus} New card</span>
                 <button class="ls-link" data-act="open-picker" data-mode="edit">Load from library</button>`}
            ${card.avatar ? `<button class="ls-link" data-act="remove-avatar" data-card="${cid}">Remove avatar</button>` : ''}
            ${last ? `<span class="ls-meta ${last.author}"><span class="ls-dot"></span>${last.author === 'doodle' ? 'Doodle' : last.author === 'you' ? 'You' : 'LumiSheet'} · ${timeAgo(last.ts)}</span>` : ''}
          </div>
          ${multi ? `<div class="ls-byline">
            <span class="ls-meta">Card ${ci + 1} of ${p.cards.length}</span>
            <button class="ls-icon" data-act="card-move" data-id="${cid}" data-to="${ci - 1}" title="Move left" ${ci === 0 ? 'disabled' : ''}>${I.left}</button>
            <button class="ls-icon" data-act="card-move" data-id="${cid}" data-to="${ci + 1}" title="Move right" ${ci === p.cards.length - 1 ? 'disabled' : ''}>${I.right}</button>
            ${S.armed === 'card:' + cid ? `<button class="ls-link danger" data-act="card-remove" data-id="${cid}">Sure? Remove this card</button>` : `<button class="ls-link danger" data-act="arm" data-arm="card:${cid}">${I.trash} Remove card</button>`}
          </div>` : ''}
        </div>
      </div>`
    if (props.length) {
      html += `<div class="ls-waiting"><span class="ls-doodlemark">${I.paw}</span><span class="ls-grow">Doodle has <b>${props.length}</b> suggestion${props.length === 1 ? '' : 's'} waiting${multi ? ' across your cards' : ' in the fields below'}.</span>
        <button class="ls-btn small" data-act="jump-proposal">Show</button><button class="ls-btn small primary" data-act="proposal-keep-all" data-scope="sheet">Keep all</button></div>`
    }
    html += group('Description', `${fmt ? `<span class="ls-info" title="${esc(fmt.name)}: ${esc(fmt.doodleNote)}">?</span>` : ''}<span class="ls-seg"><button class="${card.descriptionMode === 'sections' ? 'on' : ''}" data-act="desc-mode" data-mode="sections" data-card="${cid}">Sections</button><button class="${card.descriptionMode === 'raw' ? 'on' : ''}" data-act="desc-mode" data-mode="raw" data-card="${cid}">Raw text</button></span>`)
    if (card.descriptionMode === 'raw') {
      html += textBlock(p, `raw:${cid}`, { label: 'Description', placeholder: 'Paste or write the whole description here.', minRows: 6, tools: `<button class="ls-btn small ghost" data-act="split-raw" data-card="${cid}" title="Split by its tags or headers">Sort into sections</button>` }, authors)
    } else {
      card.sections.forEach((s, i) => {
        const tools = `<button class="ls-icon" data-act="sec-up" data-id="${s.id}" title="Move up" ${i === 0 ? 'disabled' : ''}>${I.up}</button>
          <button class="ls-icon" data-act="sec-down" data-id="${s.id}" title="Move down" ${i === card.sections.length - 1 ? 'disabled' : ''}>${I.down}</button>
          ${armBtn('sec:' + s.id, I.trash, 'sec-remove', `data-id="${s.id}" title="Delete section"`, 'ls-icon')}`
        html += textBlock(p, `section:${s.id}:body`, { titleTarget: `section:${s.id}:title`, placeholder: hints.get(s.title.trim().toLowerCase()) || 'Write this section…', tools, blockId: `blk-${s.id}` }, authors)
      })
      html += `<button class="ls-add" data-act="sec-add" data-card="${cid}">${I.plus} Add section</button>`
    }
    if (relLines.length) {
      html += `<div class="ls-relnote">${I.graph}<div><b>Relationships</b> <span class="ls-sub">added from the Links tab</span>
        <ul>${relLines.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>
        <button class="ls-btn small ghost" data-act="tab" data-tab="rel">Edit</button></div>`
    }
    html += group('Greetings')
    html += textBlock(p, `card:${cid}:first_mes`, { label: 'First message', placeholder: 'The opening message of the chat.', minRows: 4 }, authors)
    card.card.greetings.forEach((g, i) => {
      html += textBlock(p, `greeting:${g.id}`, { label: `Alternate greeting ${i + 1}`, minRows: 3, tools: armBtn('gr:' + g.id, I.trash, 'greeting-remove', `data-id="${g.id}" title="Delete greeting"`, 'ls-icon') }, authors)
    })
    html += `<button class="ls-add" data-act="greeting-add" data-card="${cid}">${I.plus} Add alternate greeting</button>`
    html += group('Card details')
    const f = card.card
    html += `<details class="ls-details" ${f.personality || f.scenario || f.mes_example ? 'open' : ''}><summary>Personality, scenario and example dialogue</summary>
      ${textBlock(p, `card:${cid}:personality`, { label: 'Personality summary', placeholder: 'A short summary. Many cards leave this empty and keep it in the description.' }, authors)}
      ${textBlock(p, `card:${cid}:scenario`, { label: 'Scenario', placeholder: 'The situation the chat starts in.' }, authors)}
      ${textBlock(p, `card:${cid}:mes_example`, { label: 'Example dialogue', placeholder: '<START>\n{{user}}: …\n{{char}}: …', minRows: 3 }, authors)}
    </details>
    <details class="ls-details"><summary>Tags, creator and advanced fields</summary>
      ${textBlock(p, `card:${cid}:tags`, { label: 'Tags', placeholder: 'Comma-separated', minRows: 1 }, authors)}
      ${textBlock(p, `card:${cid}:creator`, { label: 'Creator', minRows: 1 }, authors)}
      ${textBlock(p, `card:${cid}:character_version`, { label: 'Version', minRows: 1 }, authors)}
      ${textBlock(p, `card:${cid}:creator_notes`, { label: 'Creator notes', placeholder: 'Shown to people browsing the card. Not sent to the model.' }, authors)}
      ${textBlock(p, `card:${cid}:system_prompt`, { label: 'System prompt', placeholder: 'Overrides the main prompt when allowed.' }, authors)}
      ${textBlock(p, `card:${cid}:post_history_instructions`, { label: 'Post-history instructions', placeholder: 'Sent after the chat history.' }, authors)}
    </details>
    <p class="ls-sub" style="margin-top:20px"><label class="ls-check"><input type="checkbox" data-change="show-resolved" ${S.showResolved ? 'checked' : ''}> Show resolved comments</label></p>
    </div>`
    return html
  }

  // ---------- lore ----------
  function bookStrip(p: Project, active: LoreBook) {
    const pills = p.lorebooks.map(b => {
      const props = p.proposals.filter(x => x.target.startsWith('lore:') && b.entries.some(e => e.id === x.target.split(':')[1])).length
      return `<button class="ls-cpill${b.id === active.id ? ' on' : ''}" data-act="book-pick" data-id="${b.id}" title="${esc(bookDisplayName(p, b))}">
        <span class="ls-cpill-av">${I.book}</span><span class="ls-cpill-name">${esc(bookDisplayName(p, b))}</span><span class="ls-sub">${b.entries.length}</span>${props ? `<span class="ls-badge">${props}</span>` : ''}</button>`
    }).join('')
    const add = `<span style="position:relative;flex:none"><button class="ls-cpill add" data-act="menu" data-menu="add-book" title="Add a lorebook to this project">${I.plus}<span class="ls-cpill-name">Book</span></button>
      ${S.menu === 'add-book' ? `<div class="ls-menu right">
        <button data-act="book-add">${I.plus} Blank lorebook</button>
        <button data-act="open-books" data-new="1">${I.folder} From your library</button>
      </div>` : ''}</span>`
    return `<div class="ls-cstripwrap"><div class="ls-cstrip" role="tablist" aria-label="Lorebooks in this project">${pills}</div>${add}</div>`
  }

  function loreTab(p: Project) {
    const authors = lastAuthors()
    const book = ab(p)
    const bid = book.id
    const entries = book.entries
    const multi = p.lorebooks.length > 1
    let html = `<div class="ls-toolbar">
        <button class="ls-btn small" data-act="open-books" title="Replace this book's entries with a lorebook from your library">${I.folder}<span class="ls-lbl">Load</span></button>
        <label class="ls-check small" title="Attach this lorebook to every character you apply"><input type="checkbox" data-change="lore-link" data-book="${bid}" ${book.linkToCharacter ? 'checked' : ''}> Attach</label>
        <span class="ls-meta">${entries.length} entr${entries.length === 1 ? 'y' : 'ies'} · ~${fmtTok(entries.reduce((n, e) => n + estTokens(e.content), 0))}</span>
        <span class="ls-grow"></span>
        <button class="ls-btn small primary" data-act="open-apply">${I.apply}<span class="ls-lbl">Apply</span></button>
      </div>
      ${bookStrip(p, book)}
      <div class="ls-doc">
      <input class="ls-title" data-fkey="lorebook:${bid}:name" data-target="lorebook:${bid}:name" value="${esc(book.name)}" placeholder="${esc(bookDisplayName(p, { ...book, name: '' }))}">
      <div class="ls-byline">
        ${book.worldBookId
          ? `<span class="ls-meta">${I.link} Synced with a library lorebook</span>${S.armed === 'detach:' + bid ? `<button class="ls-link danger" data-act="unlink-lorebook" data-book="${bid}">Sure? Detach</button>` : `<button class="ls-link" data-act="arm" data-arm="detach:${bid}">Detach</button>`}`
          : `<span class="ls-meta">${I.plus} A new lorebook is made when you apply</span>`}
        ${multi ? (S.armed === 'book:' + bid ? `<button class="ls-link danger" data-act="book-remove" data-book="${bid}">Sure? Remove this lorebook and its ${entries.length} entr${entries.length === 1 ? 'y' : 'ies'}</button>` : `<button class="ls-link danger" data-act="arm" data-arm="book:${bid}">${I.trash} Remove lorebook</button>`) : ''}
      </div>`
    const props = p.proposals.filter(x => x.target.startsWith('lore:') && entries.some(e => e.id === x.target.split(':')[1]))
    if (props.length) html += `<div class="ls-waiting"><span class="ls-doodlemark">${I.paw}</span><span class="ls-grow">Doodle has <b>${props.length}</b> lore suggestion${props.length === 1 ? '' : 's'} waiting.</span><button class="ls-btn small primary" data-act="proposal-keep-all" data-scope="lore">Keep all</button></div>`
    if (!entries.length) html += `<div class="ls-callout">${I.book}<div>No entries yet. Entries load into the prompt when their keywords come up in chat, or always if you make them constant.</div></div>`
    entries.forEach((e, i) => {
      const open = S.openEntries.has(e.id)
      const keys = splitKeys(e.keys)
      const hasProp = p.proposals.some(x => x.target.startsWith(`lore:${e.id}:`))
      html += `<div class="ls-entry${e.disabled ? ' disabled' : ''}" id="ent-${e.id}">
        <div class="ls-ehead" data-act="entry-toggle" data-id="${e.id}">
          <span style="color:var(--ls-dim)">${open ? I.down : '<span style="display:inline-block;transform:rotate(-90deg)">' + I.down + '</span>'}</span>
          <span class="ls-etitle">${esc(e.title || 'Untitled entry')}</span>
          ${hasProp ? `<span class="ls-badge">${I.paw}</span>` : ''}
          <span class="ls-status${e.constant ? ' const' : ''}">${e.disabled ? 'Off' : e.constant ? 'Always' : 'Keywords'}</span>
          <span class="ls-tok">~${fmtTok(estTokens(e.content))}</span>
        </div>
        ${!open && keys.length ? `<div class="ls-ekeys">${keys.slice(0, 8).map(k => `<span class="ls-key">${esc(k)}</span>`).join('')}${keys.length > 8 ? `<span class="ls-sub">+${keys.length - 8}</span>` : ''}</div>` : ''}
        ${open ? `<div class="ls-ebody">
          <div class="ls-grid" style="grid-template-columns:1fr">
            <label class="ls-field">Title<input class="ls-input" data-fkey="lore:${e.id}:title" data-target="lore:${e.id}:title" value="${esc(e.title)}" placeholder="What this entry is about"></label>
          </div>
          ${textBlock(p, `lore:${e.id}:keys`, { label: 'Keywords', placeholder: 'Comma-separated words that trigger this entry', minRows: 1 }, authors)}
          ${textBlock(p, `lore:${e.id}:secondary`, { label: 'Secondary keywords (optional)', placeholder: 'Comma-separated', minRows: 1 }, authors)}
          ${textBlock(p, `lore:${e.id}:content`, { label: 'Content', placeholder: 'What the model should know when this triggers.', minRows: 4 }, authors)}
          <details class="ls-details"><summary>Activation and placement</summary><div class="ls-grid">
            <label class="ls-check"><input type="checkbox" data-change="entry-opt" data-id="${e.id}" data-key="constant" ${e.constant ? 'checked' : ''}> Always active</label>
            <label class="ls-check"><input type="checkbox" data-change="entry-opt" data-id="${e.id}" data-key="disabled" ${e.disabled ? 'checked' : ''}> Disabled</label>
            <label class="ls-check"><input type="checkbox" data-change="entry-opt" data-id="${e.id}" data-key="caseSensitive" ${e.caseSensitive ? 'checked' : ''}> Case sensitive</label>
            <label class="ls-check"><input type="checkbox" data-change="entry-opt" data-id="${e.id}" data-key="wholeWords" ${e.wholeWords ? 'checked' : ''}> Whole words only</label>
            <label class="ls-field">Insert<select class="ls-input" data-change="entry-opt" data-id="${e.id}" data-key="position">${LORE_POSITIONS.map(([v, l]) => `<option value="${v}"${e.position === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
            <label class="ls-field">Chat depth<input class="ls-input" type="number" min="0" data-change="entry-opt" data-id="${e.id}" data-key="depth" value="${e.depth}" ${e.position === 4 ? '' : 'disabled'}></label>
            <label class="ls-field">Order<input class="ls-input" type="number" data-change="entry-opt" data-id="${e.id}" data-key="order" value="${e.order}"></label>
            <label class="ls-field">Chance %<input class="ls-input" type="number" min="0" max="100" data-change="entry-opt" data-id="${e.id}" data-key="probability" value="${e.probability}"></label>
            <label class="ls-field">Secondary logic<select class="ls-input" data-change="entry-opt" data-id="${e.id}" data-key="selectiveLogic">${SELECTIVE_LOGIC.map(([v, l]) => `<option value="${v}"${e.selectiveLogic === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
          </div></details>
          <div class="ls-row" style="margin-top:8px">
            <span class="ls-sub">Template: ${esc(LORE_TEMPLATES.find(t => t.id === e.template)?.label ?? 'Blank')}${e.remoteId ? ' · synced' : ''}</span>
            <span class="ls-grow"></span>
            <button class="ls-btn small ghost" data-act="entry-up" data-id="${e.id}" ${i === 0 ? 'disabled' : ''}>${I.up}</button>
            <button class="ls-btn small ghost" data-act="entry-down" data-id="${e.id}" ${i === entries.length - 1 ? 'disabled' : ''}>${I.down}</button>
            ${multi ? `<select class="ls-select" style="max-width:130px" data-change="entry-book" data-id="${e.id}" title="Move to another lorebook"><option value="">Move to…</option>${p.lorebooks.filter(b => b.id !== bid).map(b => `<option value="${b.id}">${esc(bookDisplayName(p, b))}</option>`).join('')}</select>` : ''}
            ${armBtn('ent:' + e.id, `${I.trash} Delete`, 'entry-remove', `data-id="${e.id}"`)}
          </div>
        </div>` : ''}
      </div>`
    })
    html += `<div style="position:relative"><button class="ls-add" data-act="menu" data-menu="add-entry">${I.plus} Add entry</button>
      ${S.menu === 'add-entry' ? `<div class="ls-menu">${LORE_TEMPLATES.map(t => `<button data-act="entry-add" data-template="${t.id}">${esc(t.label)}</button>`).join('')}</div>` : ''}</div>
    </div>`
    return html
  }

  // ---------- relationships ----------
  const GW = 640, GH = 420

  function relIds(p: Project) {
    return [...p.cards.map(c => c.id), ...p.rel.nodes.map(n => n.id)]
  }

  /** Places everyone on a circle, keeping saved positions unless `force`. */
  function autoLayout(p: Project, force = false): Record<string, { x: number; y: number }> {
    const ids = relIds(p)
    const out: Record<string, { x: number; y: number }> = {}
    const n = ids.length
    const slot = (i: number, m: number) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / m + (m === 2 ? Math.PI / 2 : 0)
      return { x: Math.round(GW / 2 + Math.cos(a) * 240), y: Math.round(GH / 2 - 12 + Math.sin(a) * 150) }
    }
    const fresh: string[] = []
    ids.forEach((id, i) => {
      const keep = !force && p.rel.pos[id]
      if (keep) out[id] = keep
      else if (n === 1) out[id] = { x: GW / 2, y: GH / 2 - 10 }
      else if (force || !Object.keys(p.rel.pos).length) out[id] = slot(i, n)
      else fresh.push(id)
    })
    // newcomers go to the open spot furthest from everyone already placed
    for (const id of fresh) {
      let best = slot(0, 24), bestD = -1
      for (let k = 0; k < 24; k++) {
        const c = slot(k, 24)
        const d = Math.min(...Object.values(out).map(o => Math.hypot(o.x - c.x, o.y - c.y)), 9999)
        if (d > bestD) { bestD = d; best = c }
      }
      out[id] = best
    }
    return out
  }

  /** Bigger nodes and text when the map is squeezed into the sidebar. */
  function graphScale() {
    const w = (root.querySelector('.ls-doc') as HTMLElement | null)?.clientWidth || root.clientWidth || GW
    return Math.min(2, Math.max(1, GW / Math.max(w, 200)))
  }

  /** Pixel size of the map and the slice of the drawing it shows (zoom and pan). */
  function graphView() {
    const w = Math.max(220, ((root.querySelector('.ls-doc') as HTMLElement | null)?.clientWidth || root.clientWidth || GW) - (S.expanded ? 48 : 24))
    const h = S.relView.tall ? Math.max(320, Math.round((root.clientHeight || window.innerHeight) - 210)) : Math.round(Math.min(w * 0.72, 470))
    const v = S.relView
    const vbW = (GW + 100) / v.z * Math.max(1, (w / h) / ((GW + 100) / (GH + 40)))
    const vbH = vbW * h / w
    return { w, h, x: v.cx - vbW / 2, y: v.cy - vbH / 2, vbW, vbH }
  }

  function relSvg(p: Project) {
    const pos = autoLayout(p)
    const k = graphScale()
    const gv = graphView()
    const nodeR = Math.round(26 * k)
    const lines = p.rel.links.map(l => {
      const a = pos[l.from], b = pos[l.to]
      if (!a || !b) return ''
      const dx = b.x - a.x, dy = b.y - a.y
      const len = Math.hypot(dx, dy) || 1
      const ux = dx / len, uy = dy / len
      // pairs with links both ways get bent apart
      const twin = p.rel.links.some(o => o !== l && o.from === l.to && o.to === l.from)
      const bend = twin ? 28 : 0
      const x1 = a.x + ux * (nodeR + 2), y1 = a.y + uy * (nodeR + 2)
      const x2 = b.x - ux * (nodeR + 6), y2 = b.y - uy * (nodeR + 6)
      const cx = (x1 + x2) / 2 - uy * bend, cy = (y1 + y2) / 2 + ux * bend
      const mx = (x1 + 2 * cx + x2) / 4, my = (y1 + 2 * cy + y2) / 4
      const label = l.label.trim() || 'related'
      const short = label.length > 22 ? label.slice(0, 21) + '…' : label
      const w = (short.length * 6.4 + 14) * k
      return `<g class="ls-gl" data-act="rel-focus" data-id="${l.id}">
        <path d="M${x1},${y1} Q${cx},${cy} ${x2},${y2}" class="ls-gline${l.reciprocal ? ' two' : ''}" marker-end="url(#ls-arrow)" ${l.reciprocal ? 'marker-start="url(#ls-arrow-s)"' : ''}/>
        <rect x="${mx - w / 2}" y="${my - 10 * k}" width="${w}" height="${20 * k}" rx="${10 * k}" class="ls-glbg"/>
        <text x="${mx}" y="${my + 4 * k}" text-anchor="middle" class="ls-gltext" data-lbl="${l.id}">${esc(short)}</text>
      </g>`
    }).join('')
    const nodes = relIds(p).map(id => {
      const c = cardById(p, id)
      const q = pos[id]
      const name = nodeName(p, id)
      const short = name.length > 16 ? name.slice(0, 15) + '…' : name
      const sel = S.relSel === id || S.relDraft.from === id || S.relDraft.to === id
      const clip = `ls-clip-${id}`
      return `<g class="ls-gn${c ? ' card' : ' person'}${sel ? ' sel' : ''}" data-node="${id}" transform="translate(${q.x},${q.y})" tabindex="0" role="button" aria-label="${esc(name)}">
        <circle r="${nodeR}" class="ls-gcirc"/>
        ${c?.avatar ? `<clipPath id="${clip}"><circle r="${nodeR - 3}"/></clipPath><image href="${esc(c.avatar)}" x="${-nodeR + 3}" y="${-nodeR + 3}" width="${(nodeR - 3) * 2}" height="${(nodeR - 3) * 2}" clip-path="url(#${clip})" preserveAspectRatio="xMidYMid slice"/>`
          : `<text y="${6 * k}" text-anchor="middle" class="ls-ginit">${esc(name.slice(0, 1).toUpperCase())}</text>`}
        <text y="${nodeR + 16 * k}" text-anchor="middle" class="ls-gname" data-nm="${id}">${esc(short)}</text>
      </g>`
    }).join('')
    return `<svg class="ls-graph" viewBox="${gv.x.toFixed(1)} ${gv.y.toFixed(1)} ${gv.vbW.toFixed(1)} ${gv.vbH.toFixed(1)}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Relationship map" style="--k:${k.toFixed(2)};height:${gv.h}px">
      <defs>
        <marker id="ls-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="ls-garrow"/></marker>
        <marker id="ls-arrow-s" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="ls-garrow"/></marker>
      </defs>
      ${lines}${nodes}
    </svg>`
  }

  function relTab(p: Project) {
    const ids = relIds(p)
    const opt = (sel: string) => `<option value="">Pick someone</option>${ids.map(id => `<option value="${id}"${id === sel ? ' selected' : ''}>${esc(nodeName(p, id))}${cardById(p, id) ? '' : ' (person)'}</option>`).join('')}`
    const d = S.relDraft
    const props = p.proposals.filter(x => x.target.startsWith('rel:') || x.target.startsWith('node:'))
    const authors = lastAuthors()
    let html = `<div class="ls-toolbar">
        <label class="ls-field inline" title="How the map ends up in what you apply"><span class="ls-lbl">Export to</span>
          <select class="ls-select" data-change="rel-output">
            <option value="cards"${p.rel.output === 'cards' ? ' selected' : ''}>Each card</option>
            <option value="lore"${p.rel.output === 'lore' ? ' selected' : ''}>Lorebook entry</option>
            <option value="none"${p.rel.output === 'none' ? ' selected' : ''}>Planning only</option>
          </select></label>
        <span class="ls-grow"></span>
        <button class="ls-btn small ghost" data-act="rel-arrange" title="Lay everyone out in a circle again">${I.graph}<span class="ls-lbl">Tidy</span></button>
        <button class="ls-btn small" data-act="rel-ask" title="Have Doodle ask about missing links">${I.paw}<span class="ls-lbl">Ask Doodle</span></button>
      </div>
      <div class="ls-doc">
      <h1 class="ls-title">Relationships</h1>
      <div class="ls-byline"><span class="ls-meta">${p.cards.length} card${p.cards.length === 1 ? '' : 's'} · ${p.rel.nodes.length} other ${p.rel.nodes.length === 1 ? 'person' : 'people'} · ${p.rel.links.length} link${p.rel.links.length === 1 ? '' : 's'}</span></div>`
    if (props.length) html += `<div class="ls-waiting"><span class="ls-doodlemark">${I.paw}</span><span class="ls-grow">Doodle has <b>${props.length}</b> suggestion${props.length === 1 ? '' : 's'} on the map.</span><button class="ls-btn small primary" data-act="proposal-keep-all" data-scope="rel">Keep all</button></div>`
    html += `<div class="ls-graphwrap${S.relView.tall ? ' tall' : ''}">${relSvg(p)}
      <div class="ls-gzoom">
        <button class="ls-icon" data-act="g-zoom" data-d="1.25" title="Zoom in">${I.plus}</button>
        <button class="ls-icon" data-act="g-zoom" data-d="0.8" title="Zoom out"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 12h14"/></svg></button>
        <button class="ls-icon" data-act="g-fit" title="Fit everyone in view">${I.graph}</button>
        <button class="ls-icon" data-act="g-tall" title="${S.relView.tall ? 'Smaller map' : 'Bigger map'}">${S.relView.tall ? I.collapse : I.expand}</button>
      </div>
      <p class="ls-gnote">${S.relSel ? `<b>${esc(nodeName(p, S.relSel))}</b> picked. Tap someone else to link them.` : `Tap two people to link them. Drag people to move them, drag empty space to pan, ${window.matchMedia?.('(pointer: coarse)').matches ? 'pinch' : 'Ctrl+scroll'} or the buttons to zoom.`}</p></div>`
    html += `<div class="ls-relbuild">
        <select class="ls-select" data-change="rel-from" aria-label="From">${opt(d.from)}</select>
        <button class="ls-icon" data-act="rel-swapdraft" title="Swap">${I.swap}</button>
        <select class="ls-select" data-change="rel-to" aria-label="To">${opt(d.to)}</select>
        <input class="ls-input" data-fkey="rel-label" data-role="rel-label" placeholder="How they relate, e.g. older sister" value="${esc(d.label)}">
        <label class="ls-check small" title="Both ways, like siblings or rivals. Untick for one-sided feelings."><input type="checkbox" data-change="rel-recip-draft" ${d.reciprocal ? 'checked' : ''}> Both ways</label>
        <button class="ls-btn small primary" data-act="rel-add">${I.plus} Link</button>
        ${d.from || d.to ? `<button class="ls-btn small ghost" data-act="rel-clear">Clear</button>` : ''}
      </div>`
    html += group('Links')
    if (!p.rel.links.length) html += `<p class="ls-empty">No links yet. ${p.cards.length < 2 && !p.rel.nodes.length ? 'Add another card or a person below, then link them.' : 'Pick two people above.'}</p>`
    for (const l of p.rel.links) {
      const target = `rel:${l.id}:label`
      const pr = proposalFor(p, target)
      html += `<div class="ls-rlink${authors.get(target) ? ' by-' + authors.get(target) : ''}" id="rl-${l.id}" data-block="${target}">
        <div class="ls-rlhead"><b>${esc(nodeName(p, l.from))}</b><span class="ls-rarrow" title="${l.reciprocal ? 'Both ways' : 'One way'}">${l.reciprocal ? '↔' : '→'}</span><b>${esc(nodeName(p, l.to))}</b>
          <span class="ls-grow"></span>
          <button class="ls-icon" data-act="rel-recip" data-id="${l.id}" data-value="${!l.reciprocal}" title="${l.reciprocal ? 'Make it one-way' : 'Make it both ways'}">${l.reciprocal ? '⇄' : '→'}</button>
          <button class="ls-icon" data-act="rel-flip" data-id="${l.id}" title="Flip direction" ${l.reciprocal ? 'disabled' : ''}>${I.swap}</button>
          <button class="ls-icon" data-act="comment" data-for="${target}" title="Comment">${I.comment}</button>
          ${armBtn('rl:' + l.id, I.trash, 'rel-remove', `data-id="${l.id}" title="Delete link"`, 'ls-icon')}
        </div>
        ${pr ? reviewBox(pr) : `<input class="ls-input" data-fkey="${target}" data-target="${target}" value="${esc(l.label)}" placeholder="related">`}
        ${commentsFor(p, target)}
      </div>`
    }
    html += group('Other people', '<span class="ls-sub">not full cards</span>')
    for (const n of p.rel.nodes) {
      html += `<div class="ls-rperson">
        <input class="ls-input" style="flex:0 1 150px" data-fkey="node:${n.id}:name" data-target="node:${n.id}:name" value="${esc(n.name)}" placeholder="Name">
        <input class="ls-input" style="flex:1" data-fkey="node:${n.id}:note" data-target="node:${n.id}:note" value="${esc(n.note)}" placeholder="Who they are">
        ${armBtn('rn:' + n.id, I.trash, 'rel-person-remove', `data-id="${n.id}" title="Remove from the map"`, 'ls-icon')}
      </div>`
    }
    html += `<div class="ls-rperson"><input class="ls-input" style="flex:1" data-fkey="rel-person" data-role="rel-person" placeholder="Add someone (a parent, an ex, a boss…)"><button class="ls-btn small" data-act="rel-person-add">${I.plus} Add</button></div>`
    const preview = p.rel.output === 'lore' ? relText(p) : p.rel.output === 'cards' ? p.cards.map(c => { const ls = relLinesFor(p, c.id); return ls.length ? `${cardDisplayName(c)}\n${ls.map(x => '- ' + x).join('\n')}` : '' }).filter(Boolean).join('\n\n') : ''
    if (preview) html += group('What gets exported') + `<div class="ls-otext">${esc(preview)}</div>`
    html += `</div>`
    return html
  }

  /** Centers and zooms the map so everyone fits. */
  function fitGraph(p: Project) {
    const pos = Object.values(autoLayout(p))
    if (!pos.length) { S.relView = { ...S.relView, z: 1, cx: GW / 2, cy: GH / 2 }; return }
    const xs = pos.map(q => q.x), ys = pos.map(q => q.y)
    const minX = Math.min(...xs) - 70, maxX = Math.max(...xs) + 70, minY = Math.min(...ys) - 60, maxY = Math.max(...ys) + 80
    S.relView = { ...S.relView, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, z: 1 }
    const gv = graphView()
    S.relView.z = Math.max(0.3, Math.min(3, Math.min(gv.vbW / (maxX - minX), gv.vbH / (maxY - minY))))
  }

  function redrawGraph(p: Project) {
    const old = root.querySelector('svg.ls-graph')
    if (!old) { render(); return }
    const holder = document.createElement('div')
    holder.innerHTML = relSvg(p)
    old.replaceWith(holder.firstElementChild!)
  }

  function zoomGraph(p: Project, factor: number, clientX?: number, clientY?: number) {
    const svg = root.querySelector('svg.ls-graph') as SVGSVGElement | null
    const v = S.relView
    const nz = Math.max(0.3, Math.min(4, v.z * factor))
    if (svg && clientX !== undefined && clientY !== undefined) {
      // keep the point under the pointer still
      const r = svg.getBoundingClientRect()
      const gv = graphView()
      const ux = gv.x + (clientX - r.left) / r.width * gv.vbW
      const uy = gv.y + (clientY - r.top) / r.height * gv.vbH
      const f = v.z / nz
      v.cx = ux + (v.cx - ux) * f
      v.cy = uy + (v.cy - uy) * f
    }
    v.z = nz
    redrawGraph(p)
  }

  root.addEventListener('wheel', e => {
    const svg = (e.target as Element).closest?.('svg.ls-graph')
    if (!svg || !S.project || !(e.ctrlKey || e.metaKey)) return
    e.preventDefault()
    zoomGraph(S.project, Math.exp(-e.deltaY * 0.0025), e.clientX, e.clientY)
  }, { passive: false })

  // two-finger pinch and background panning on the map
  const touches = new Map<number, { x: number; y: number }>()
  let pan: { sx: number; sy: number; cx: number; cy: number; moved: boolean } | null = null
  let pinch: { d: number; z: number } | null = null
  root.addEventListener('pointerdown', e => {
    const svg = (e.target as Element).closest?.('svg.ls-graph')
    if (!svg || !S.project) return
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (touches.size === 2) {
      const [a, b] = [...touches.values()]
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: S.relView.z }
      drag = null
      pan = null
      return
    }
    if (!(e.target as Element).closest('[data-node]') && !(e.target as Element).closest('.ls-gl')) {
      pan = { sx: e.clientX, sy: e.clientY, cx: S.relView.cx, cy: S.relView.cy, moved: false }
      ;(svg as Element).setPointerCapture?.(e.pointerId)
    }
  })
  root.addEventListener('pointermove', e => {
    if (!S.project) return
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinch && touches.size === 2) {
      const [a, b] = [...touches.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      const target = Math.max(0.3, Math.min(4, pinch.z * d / Math.max(pinch.d, 1)))
      zoomGraph(S.project, target / S.relView.z, (a.x + b.x) / 2, (a.y + b.y) / 2)
      return
    }
    if (!pan) return
    const svg = root.querySelector('svg.ls-graph')
    if (!svg) return
    const r = svg.getBoundingClientRect()
    const gv = graphView()
    const dx = (e.clientX - pan.sx) * gv.vbW / r.width, dy = (e.clientY - pan.sy) * gv.vbH / r.height
    if (!pan.moved && Math.hypot(e.clientX - pan.sx, e.clientY - pan.sy) < 4) return
    pan.moved = true
    S.relView.cx = pan.cx - dx
    S.relView.cy = pan.cy - dy
    redrawGraph(S.project)
  })
  const endPointer = (e: PointerEvent) => {
    touches.delete(e.pointerId)
    if (touches.size < 2) pinch = null
    if (pan) {
      const tap = !pan.moved
      pan = null
      if (tap && S.relSel) { S.relSel = null; render() }
    }
  }
  root.addEventListener('pointerup', endPointer)
  root.addEventListener('pointercancel', endPointer)

  // graph dragging
  let drag: { id: string; sx: number; sy: number; ox: number; oy: number; moved: boolean; svg: SVGSVGElement; g: SVGGElement } | null = null
  root.addEventListener('pointerdown', e => {
    const g = (e.target as Element).closest?.('[data-node]') as SVGGElement | null
    const p = S.project
    if (!g || !p) return
    const svg = g.ownerSVGElement!
    const pos = autoLayout(p)[g.dataset.node!]
    drag = { id: g.dataset.node!, sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y, moved: false, svg, g }
    g.setPointerCapture?.(e.pointerId)
  })
  root.addEventListener('pointermove', e => {
    if (!drag || !S.project) return
    if (pinch) return
    const r = drag.svg.getBoundingClientRect()
    const scale = graphView().vbW / r.width
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return
    const dx = (e.clientX - drag.sx) * scale, dy = (e.clientY - drag.sy) * scale
    drag.moved = true
    const x = Math.round(Math.min(GW + 600, Math.max(-600, drag.ox + dx)))
    const y = Math.round(Math.min(GH + 500, Math.max(-500, drag.oy + dy)))
    const p = S.project
    p.rel.pos = { ...autoLayout(p), [drag.id]: { x, y } }
    const wrap = drag.svg.parentElement
    if (wrap) {
      const holder = document.createElement('div')
      holder.innerHTML = relSvg(p)
      const fresh = holder.firstElementChild as SVGSVGElement
      wrap.replaceChild(fresh, drag.svg)
      drag.svg = fresh
    }
  })
  root.addEventListener('pointerup', () => {
    if (!drag) return
    const d = drag
    drag = null
    const p = S.project
    if (!p) return
    if (d.moved) { suppressClick = true; setTimeout(() => { suppressClick = false }, 0); op({ kind: 'rel_positions', pos: p.rel.pos }); return }
    // a tap picks the node
    nodeTap(d.id)
  })
  let suppressClick = false

  function nodeTap(id: string) {
    if (!S.relSel) { S.relSel = id; render(); return }
    if (S.relSel === id) { S.relSel = null; render(); return }
    S.relDraft = { ...S.relDraft, from: S.relSel, to: id }
    S.relSel = null
    render()
    ;(root.querySelector('[data-role="rel-label"]') as HTMLInputElement | null)?.focus()
  }

  // ---------- output ----------
  function outputTab(p: Project) {
    const card = cardById(p, S.outCardId) ?? ac(p)
    const fmt = fmtOf(card)
    const c = compileProjectCard(p, card, S.formats)
    const cid = card.id
    const blocks = COMPILED_LABELS.filter(([k]) => k !== 'name').map(([k, label]) => ({ k, label, text: compiledValue(c, k) })).filter(b => b.text.trim())
    const total = blocks.reduce((n, b) => n + estTokens(b.text), 0)
    const loreAll = allEntries(p)
    const loreTok = loreAll.reduce((n, e) => n + estTokens(e.content), 0)
    const relLore = p.rel.output === 'lore' && p.rel.links.length ? relText(p) : ''
    let html = `<div class="ls-toolbar">
        <button class="ls-btn small" data-act="copy-all">${I.copy}<span class="ls-lbl">Copy</span></button>
        <button class="ls-btn small" data-act="open-export">${I.download}<span class="ls-lbl">Export</span></button>
        <span class="ls-grow"></span>
        <button class="ls-btn small primary" data-act="open-apply">${I.apply}<span class="ls-lbl">Apply</span></button>
      </div>
      ${p.cards.length > 1 ? cardStrip(p, card, 'out-card') : ''}
      <div class="ls-doc">
      <h1 class="ls-title">${esc(c.name || cardDisplayName(card))}</h1>
      <div class="ls-byline">
        <span class="ls-meta">${esc(fmt?.name ?? card.formatId)}</span>
        <span class="ls-meta">~${fmtTok(total)} tokens${loreTok ? ` + ${fmtTok(loreTok)} lore` : ''}</span>
        <span class="ls-meta ${card.lastApplied ? 'you' : ''}">${card.lastApplied ? `<span class="ls-dot"></span>Applied ${timeAgo(card.lastApplied.at)}` : 'Not applied yet'}</span>
      </div>`
    if (p.proposals.length) html += `<div class="ls-callout warn">${I.paw}<div>${p.proposals.length} suggestion${p.proposals.length === 1 ? ' is' : 's are'} not kept yet. This page shows the text as it is now.</div></div>`
    const openC = p.comments.filter(x => !x.resolved && x.target.startsWith('out:'))
    if (blocks.length) html += `<div class="ls-outline">${blocks.map(b => `<button class="ls-pill" data-act="jump" data-id="out-${b.k}">${esc(b.label)}</button>`).join('')}${loreAll.length || relLore ? `<button class="ls-pill" data-act="jump" data-id="out-lore">${p.lorebooks.length > 1 ? 'Lorebooks' : 'Lorebook'}</button>` : ''}</div>`
    else html += `<p class="ls-empty">Nothing written yet. The finished card appears here as you fill in the Sheet.</p>`
    for (const b of blocks) {
      const target = `out:${cid}:${b.k}`
      html += `<div class="ls-oblock" id="out-${b.k}">
        <h2>${esc(b.label)} <span class="ls-tok">~${fmtTok(estTokens(b.text))}</span><span class="ls-grow"></span>
          <button class="ls-icon" data-act="comment" data-for="${target}" title="Comment">${I.comment}</button>
          <button class="ls-icon" data-act="copy-field" data-key="${b.k}" data-card="${cid}" title="Copy">${I.copy}</button></h2>
        <div class="ls-otext${b.k === 'description' && fmt?.style === 'xml' ? ' mono' : ''}" data-quote-src="${target}">${esc(b.text)}</div>
        ${commentsFor(p, target)}
      </div>`
    }
    if (loreAll.length || relLore) {
      const entryCard = (e: LoreEntry) => `<div class="ls-card"><h4>${esc(e.title || 'Untitled entry')} <span class="ls-status${e.constant ? ' const' : ''}">${e.disabled ? 'Off' : e.constant ? 'Always' : 'Keywords'}</span></h4>
          ${splitKeys(e.keys).length ? `<div class="ls-ekeys" style="padding:0 0 6px;margin:0">${splitKeys(e.keys).map(k => `<span class="ls-key">${esc(k)}</span>`).join('')}</div>` : ''}
          <div style="white-space:pre-wrap;font-size:13px">${esc(e.content) || '<span class="ls-empty">Empty</span>'}</div></div>`
      html += `<div id="out-lore">`
      p.lorebooks.forEach((lb, i) => {
        const rel = i === 0 ? relLore : ''
        if (!lb.entries.length && !rel) return
        const tok = lb.entries.reduce((n, e) => n + estTokens(e.content), 0) + estTokens(rel)
        html += `<div class="ls-oblock"><h2>Lorebook: ${esc(bookDisplayName(p, lb))} <span class="ls-tok">~${fmtTok(tok)}</span><span class="ls-grow"></span>${i === 0 ? `<button class="ls-icon" data-act="comment" data-for="out:lore" title="Comment">${I.comment}</button>` : ''}</h2>
          <p class="ls-sub" style="margin:0 0 8px">${lb.linkToCharacter ? (p.cards.length > 1 ? `Attached to all ${p.cards.length} cards.` : 'Attached to the character.') : 'Not attached to the characters.'}</p>
          ${rel ? `<div class="ls-card"><h4>Relationships <span class="ls-status const">Always</span></h4><div style="white-space:pre-wrap;font-size:13px">${esc(rel)}</div></div>` : ''}
          ${lb.entries.map(entryCard).join('')}
          ${i === 0 ? commentsFor(p, 'out:lore') : ''}</div>`
      })
      html += `</div>`
    }
    if (openC.length === 0 && blocks.length) html += `<p class="ls-sub">Tip: select text in any block and press the comment button to quote it. Doodle reads open comments and can reply or fix them.</p>`
    html += `</div>`
    return html
  }

  // ---------- history ----------
  function historyTab(p: Project) {
    const q = S.hSearch.trim().toLowerCase()
    const list = [...S.history].reverse().filter(c =>
      (S.hFilter === 'all' || (S.hFilter === 'apply' ? c.kind === 'apply' : c.author === S.hFilter)) &&
      (!q || c.label.toLowerCase().includes(q) || c.before.toLowerCase().includes(q) || c.after.toLowerCase().includes(q)))
    const seenAt = S.session?.lastSeenChange?.[p.id] ?? 0
    let html = `<div class="ls-toolbar">
        <span class="ls-seg">${(['all', 'you', 'doodle', 'apply'] as const).map(f => `<button class="${S.hFilter === f ? 'on' : ''}" data-act="hfilter" data-f="${f}">${f === 'all' ? 'All' : f === 'you' ? 'You' : f === 'doodle' ? 'Doodle' : 'Applied'}</button>`).join('')}</span>
        <input class="ls-select" style="flex:1;min-width:90px" data-fkey="hsearch" data-role="hsearch" placeholder="Search…" value="${esc(S.hSearch)}">
      </div>
      <div class="ls-doc">
      <h1 class="ls-title">History</h1>
      <div class="ls-byline"><span class="ls-meta">${S.history.length} change${S.history.length === 1 ? '' : 's'}</span><span class="ls-meta">Every edit by you and Doodle, newest first</span></div>`
    if (!list.length) html += `<p class="ls-empty">No changes match.</p>`
    let day = ''
    let seenDrawn = false
    for (const c of list) {
      const d = dayLabel(c.ts)
      if (d !== day) { day = d; html += `<div class="ls-hday">${esc(d)}</div>` }
      if (!seenDrawn && seenAt && c.ts <= seenAt && S.session) { seenDrawn = true; html += `<div class="ls-seen">Doodle last read the sheet here</div>` }
      const open = S.openChanges.has(c.id)
      const canUndo = !c.reverted && ['text', 'add', 'remove', 'move', 'import'].includes(c.kind) && !['project:avatar', 'project:new', 'project:file', 'project:apply'].includes(c.target)
      html += `<div class="ls-hrow${c.reverted ? ' reverted' : ''}">
        <div class="ls-hmain" data-act="change-toggle" data-id="${c.id}">
          <span class="ls-hwho ${c.author}">${c.author === 'doodle' ? I.paw : c.author === 'you' ? 'Y' : '•'}</span>
          <span class="ls-hlabel">${esc(c.label)}${c.reverted ? ' <span class="ls-sub">(undone)</span>' : ''}</span>
          <span class="ls-htime">${clockTime(c.ts)}</span>
          ${canUndo ? `<button class="ls-btn small ghost" data-act="revert" data-id="${c.id}" title="Undo this change">${I.undo}</button>` : ''}
        </div>
        ${open ? `<div class="ls-hdiff">${changeDetail(c)}</div>` : ''}
      </div>`
    }
    html += `</div>`
    return html
  }

  function pretty(s: string) {
    try {
      const v = JSON.parse(s)
      if (v && typeof v === 'object') {
        if ('body' in v && 'title' in v) return `${v.title}\n\n${v.body}`
        if ('content' in v && 'keys' in v) return `${v.title || 'Untitled'}\nKeywords: ${v.keys}\n\n${v.content}`
        if ('text' in v) return v.text
        if ('sections' in v) return (v.descriptionMode === 'raw' ? v.rawDescription : v.sections.map((x: any) => `## ${x.title}\n${x.body}`).join('\n\n')) + `\n\n(format: ${v.formatId})`
        if ('card' in v) return `Card: ${v.card.name}\n\n` + (v.descriptionMode === 'raw' ? v.rawDescription : v.sections.map((x: any) => `## ${x.title}\n${x.body}`).join('\n\n'))
        if ('lore' in v) return `Lorebook: ${v.lore.name}\n` + v.lore.entries.map((e: any) => `- ${e.title || 'Untitled'}`).join('\n')
      }
      return String(v)
    } catch { return s }
  }

  function changeDetail(c: Change) {
    if (c.kind === 'apply' || c.target === 'project:new' || c.target === 'project:file' || c.target === 'project:avatar') return `<span class="ls-sub">${esc(c.label)}</span>`
    if (c.kind === 'add') return `<ins>${esc(pretty(c.after))}</ins>`
    if (c.kind === 'remove') return `<del>${esc(pretty(c.before))}</del>`
    if (c.kind === 'move') return `<span class="ls-sub">From position ${Number(c.before) + 1} to ${Number(c.after) + 1}</span>`
    return diffHtml(pretty(c.before), pretty(c.after))
  }

  // ---------- doodle ----------
  function sessionOptions() {
    const p = S.project
    const mine = S.sessions.filter(s => p && s.projectIds.includes(p.id))
    const others = S.sessions.filter(s => !p || !s.projectIds.includes(p.id))
    const opt = (s: SessionSummary) => `<option value="${s.id}"${S.session?.id === s.id ? ' selected' : ''}>${esc(s.title)}${p?.defaultSessionId === s.id ? ' ★' : ''} (${s.messageCount})</option>`
    let html = `<option value="">${S.session ? 'Start a new chat…' : 'New chat'}</option>`
    if (mine.length) html += `<optgroup label="This project">${mine.map(opt).join('')}</optgroup>`
    if (others.length) html += `<optgroup label="Other chats">${others.map(opt).join('')}</optgroup>`
    return html
  }

  function doodlePane() {
    const p = S.project
    if (!p) return `<div class="ls-dd"><div class="ls-thread-list"><div class="ls-ddempty"><div class="ls-ddmark">${I.doodle}</div><p>Open a project and Doodle can help with it.</p></div></div></div>`
    const s = S.session
    const linked = s ? s.projectIds.map(id => S.projects.find(x => x.id === id)).filter(Boolean) as ProjectSummary[] : []
    const linkedHere = !!s && s.projectIds.includes(p.id)
    const metaBits: string[] = []
    if (s) {
      if (linked.length > 1 || !linkedHere) metaBits.push(...linked.map(x => `<span class="ls-chipmeta${x.id === p.id ? ' on' : ''}" title="Linked project">${I.link}${esc(x.name)}</span>`))
      if (s.pinnedChat) metaBits.push(`<span class="ls-chipmeta doodle" title="Doodle reads these roleplay messages">${I.pin}${esc(s.pinnedChat.chatName)} · ${s.pinnedChat.from}–${s.pinnedChat.to}<button class="ls-x" data-act="unpin" title="Unpin">${I.x}</button></span>`)
      if (s.summary) metaBits.push(`<span class="ls-chipmeta" title="${esc(s.summary)}">Summary of ${s.summarizedCount} older messages</span>`)
    }
    return `<div class="ls-dd">
      <div class="ls-ddhead">
        <div class="ls-ddrow">
          <span class="ls-ddmark sm" title="Doodle">${I.doodle}</span>
          ${S.renaming?.kind === 'session' && S.renaming.id === S.session?.id
            ? `<input class="ls-input ls-grow" style="min-width:0" data-fkey="rename" data-role="rename" value="${esc(S.session?.title ?? '')}" aria-label="Chat name">
               <button class="ls-icon" data-act="rename-save" title="Save">${I.check}</button><button class="ls-icon" data-act="rename-cancel" title="Cancel">${I.x}</button>`
            : `<select class="ls-select ls-grow" data-change="session" title="Doodle chats">${sessionOptions()}</select>`}
          <button class="ls-icon" data-act="session-new" title="New chat">${I.plus}</button>
          <div style="position:relative"><button class="ls-icon" data-act="menu" data-menu="session" title="Chat options">${I.more}</button>
          ${S.menu === 'session' ? `<div class="ls-menu" style="right:0;top:34px">
            ${s ? `<button data-act="session-rename">${I.edit} Rename chat</button>
            <button data-act="open-pin">${I.pin} ${s.pinnedChat ? 'Change pinned roleplay chat' : 'Pin a roleplay chat'}</button>
            <button data-act="session-link" data-linked="${!linkedHere}">${I.link} ${linkedHere ? 'Unlink from this project' : 'Link to this project'}</button>
            ${linkedHere && p.defaultSessionId !== s.id ? `<button data-act="session-default">★ Open with this project</button>` : ''}
            <button data-act="compact-now">Summarize older messages</button>
            ${s.summary ? `<button data-act="clear-summary">Forget the summary</button>` : ''}
            <hr>` : ''}
            <button data-act="open-instructions">${I.edit} Instructions for Doodle</button>
            <button data-act="prompt-preview">${I.eye} See what Doodle sees</button>
            <button data-act="open-settings" data-section="doodle">${I.gear} Doodle's settings</button>
            ${s ? `<hr><button data-act="session-delete" style="color:var(--ls-danger)">${I.trash} ${S.armed === 'sdel' ? 'Tap again to delete' : 'Delete this chat'}</button>` : ''}
          </div>` : ''}</div>
        </div>
        ${metaBits.length ? `<div class="ls-ddrow wrap">${metaBits.join('')}</div>` : ''}
      </div>
      <div class="ls-thread-list">${threadHtml()}</div>
      <div class="ls-composer"><div class="ls-composer-inner">
        ${S.composer.files.length ? `<div class="ls-atts">${S.composer.files.map((f, i) => `<span class="ls-att">${f.preview ? `<img src="${f.preview}" alt="">` : I.clip}<span>${esc(f.name)}</span><button class="ls-x" data-act="unattach" data-i="${i}" title="Remove">${I.x}</button></span>`).join('')}</div>` : ''}
        <div class="ls-cbox">
          <textarea rows="1" data-fkey="composer" data-role="composer" placeholder="Ask Doodle…">${esc(S.composer.text)}</textarea>
          <button class="ls-icon" data-act="attach" title="Attach files or images">${I.clip}</button>
          ${sendBtn()}
        </div>
        ${planning() ? `<div class="ls-planbar">${I.edit}<span class="ls-grow"><b>Planning</b>: Doodle talks it through and writes a plan. Nothing in the project changes.</span></div>` : ''}
        <div class="ls-chint">${contextRing()}<button class="ls-plantog${planning() ? ' on' : ''}" data-act="plan-toggle" title="${planning() ? 'Switch back to building' : 'Plan first: Doodle can read but not change anything'}">${planning() ? 'Planning on' : 'Plan'}</button><span class="ls-grow">${s ? `${fmtTok(s.tokensSpent)} tokens used${S.settings?.spendCapTokens ? ` of ${fmtTok(S.settings.spendCapTokens)}` : ''}` : ''}</span><span>${esc(sendHint())}</span></div>
      </div></div>
    </div>`
  }

  function sendBtn() {
    return S.running
      ? `<button class="ls-send stop" data-act="stop" title="Stop">${I.stop}</button>`
      : `<button class="ls-send" data-act="send" title="Send">${I.send}</button>`
  }

  function threadHtml() {
    const s = S.session
    let html = ''
    if (!s || !s.messages.length) {
      html += `<div class="ls-ddempty"><div class="ls-ddmark">${I.doodle}</div>
        <h3>Hi, I'm Doodle!</h3>
        <p>Tell me about the character you've got in your head, even if it's just a vibe. I'll ask a lot of questions, and I'll start building lore as we go.</p>
        <div class="ls-suggests">
          ${['I have a character idea. Interview me about them.', 'Read the sheet and ask me about anything that feels thin.', 'Build out the world around this card. What places and people should exist?']
            .map(t => `<button class="ls-suggest" data-act="chip" data-draft="${esc(t)}">${esc(t)}</button>`).join('')}
        </div></div>`
    } else {
      for (const m of s.messages) html += m.role === 'user' ? userMsg(m) : doodleMsg(m, m === s.messages[s.messages.length - 1])
    }
    for (const a of S.approvals.filter(x => !s || x.sessionId === s.id)) {
      html += `<div class="ls-toolcard attn"><div class="ls-toolhead static">${I.paw}<span class="ls-grow"><b>Doodle needs your OK</b><br>${esc(a.summary)}</span></div>
        <div class="ls-toolbody"><div class="ls-row"><button class="ls-btn small primary" data-act="approve" data-id="${a.id}" data-ok="true">Allow</button><button class="ls-btn small" data-act="approve" data-id="${a.id}" data-ok="false">Don't</button></div></div></div>`
    }
    return html
  }

  function attChips(m: DoodleMessage) {
    if (!m.attachments.length) return ''
    return `<div class="ls-atts">${m.attachments.map(a => `<span class="ls-att" title="${esc(a.name)} · ${fmtBytes(a.size)}">${a.kind === 'image' ? I.image : I.clip}<span>${esc(a.name)}</span></span>`).join('')}</div>`
  }

  function msgActions(m: DoodleMessage) {
    if (S.running) return ''
    return `<div class="ls-msg-actions">${m.role === 'user' && m.text ? `<button class="ls-icon xs" data-act="msg-edit" data-id="${m.id}" title="Edit and resend">${I.edit}</button>` : ''}<button class="ls-icon xs" data-act="copy-msg" data-id="${m.id}" title="Copy">${I.copy}</button><button class="ls-icon xs" data-act="msg-delete" data-id="${m.id}" title="Delete message">${I.trash}</button></div>`
  }

  function userMsg(m: DoodleMessage) {
    if (S.editingMsg?.id === m.id) {
      const after = S.session ? S.session.messages.length - 1 - S.session.messages.findIndex(x => x.id === m.id) : 0
      return `<div class="ls-msg user editing">
        <textarea class="ls-msg-edit" data-fkey="msg-edit" data-role="msg-edit" rows="3">${esc(S.editingMsg.text)}</textarea>
        ${after ? `<p class="ls-sub ls-msg-editnote">Doodle answers again from here. The ${after} message${after === 1 ? '' : 's'} after this one go away. Changes she already made to the sheet stay, and you can undo them in History.</p>` : ''}
        <div class="ls-msg-editbar"><button class="ls-btn small ghost" data-act="msg-edit-cancel">Cancel</button><button class="ls-btn small primary" data-act="msg-edit-save">Save and resend</button></div>
      </div>`
    }
    return `<div class="ls-msg user" data-mid="${m.id}">
      ${m.text ? `<div class="ls-bubble">${esc(m.text)}</div>` : ''}${attChips(m)}
      <div class="ls-msg-foot"><span class="ls-msg-meta">${clockTime(m.ts)}</span>${msgActions(m)}</div>
    </div>`
  }

  function toolCard(m: DoodleMessage) {
    if (!m.tools.length) return ''
    const open = S.openTools.has(m.id)
    const done = m.tools.filter(t => t.status === 'done').length
    const proposed = m.tools.filter(t => t.status === 'proposed').length
    const bad = m.tools.filter(t => t.status === 'denied' || t.status === 'error').length
    const parts = [`${m.tools.length} action${m.tools.length === 1 ? '' : 's'}`]
    if (proposed) parts.push(`${proposed} waiting for you`)
    if (bad) parts.push(`${bad} didn't go through`)
    const state = bad ? 'is-error' : proposed ? 'is-waiting' : 'is-done'
    return `<div class="ls-toolcard ${state}">
      <button class="ls-toolhead" data-act="tool-toggle" data-id="${m.id}"><span class="ls-caret${open ? ' open' : ''}">${I.down}</span><span class="ls-grow">${parts.join(' · ')}</span>${!open ? `<span class="ls-toolpeek">${esc(m.tools[m.tools.length - 1].summary)}</span>` : ''}</button>
      ${open ? `<div class="ls-toolbody">${m.tools.map(t => `<div class="ls-toolev ${t.status}"><span class="ls-dot"></span><span>${esc(t.summary)}</span></div>`).join('')}
        ${proposed ? `<button class="ls-link" data-act="tab" data-tab="sheet">Review suggestions in the Sheet →</button>` : ''}</div>` : ''}
    </div>`
  }

  function doodleMsg(m: DoodleMessage, last: boolean) {
    const live = last && S.running
    const ask = m.ask
    let askHtml = ''
    if (ask) {
      const picks = S.askPicks.get(ask.id) ?? ask.questions.map(() => new Set<string>())
      const answered = !!ask.answers
      askHtml = `<div class="ls-toolcard attn"><div class="ls-toolbody">${ask.questions.map((q, qi) => `
        ${q.header ? `<div class="ls-askhead">${esc(q.header)}</div>` : ''}
        <div class="ls-askq">${esc(q.question)}</div>
        <div class="ls-opts">${q.options.map(o => {
          const on = answered ? (ask.answers![qi] ?? []).includes(o) : picks[qi]?.has(o)
          return `<button class="ls-opt${on ? ' on' : ''}" ${answered ? 'disabled' : `data-act="ask-pick" data-id="${ask.id}" data-q="${qi}" data-o="${esc(o)}" data-multi="${q.multi}"`}>${esc(o)}</button>`
        }).join('')}</div>
        ${!answered ? `<input class="ls-select" style="width:100%" data-fkey="ask-${ask.id}-${qi}" data-role="ask-other" data-id="${ask.id}" data-q="${qi}" placeholder="Or type your own answer">` : ''}`).join('')}
        ${!answered ? `<div class="ls-row" style="margin-top:10px"><button class="ls-btn small primary" data-act="ask-send" data-id="${ask.id}">Answer</button><button class="ls-btn small ghost" data-act="ask-skip" data-id="${ask.id}">Skip</button></div>` : `<div class="ls-msg-meta" style="margin-top:6px">Answered</div>`}
      </div></div>`
    }
    const usage = m.usage && (m.usage.prompt || m.usage.completion) ? ` · ${fmtTok(m.usage.prompt)} in / ${fmtTok(m.usage.completion)} out` : ''
    const reasonOpen = S.openReasoning.has(m.id) || (live && !m.text && !S.closedReasoning.has(m.id))
    return `<div class="ls-msg doodle" data-mid="${m.id}">
      <div class="ls-msg-meta"><b>Doodle</b> · ${clockTime(m.ts)}${usage}</div>
      ${m.reasoning ? `<div class="ls-reasoning"><button class="ls-reasoning-toggle" data-act="reason-toggle" data-id="${m.id}"><span class="ls-caret${reasonOpen ? ' open' : ''}">${I.down}</span>Thinking</button>${reasonOpen ? `<div class="ls-reasoning-body" data-rb="${m.id}">${esc(m.reasoning)}</div>` : ''}</div>` : ''}
      ${m.text ? `<div class="ls-dtext">${md(m.text)}</div>` : ''}
      ${toolCard(m)}
      ${askHtml}
      ${live && !(ask && !ask.answers) ? `<div class="ls-thinking"><span class="ls-thinking-word">${m.text || m.tools.length ? 'Doodle is working' : 'Doodle is thinking'}</span><span class="ls-thinking-dots"><span>.</span><span>.</span><span>.</span></span></div>` : ''}
      ${m.error ? `<div class="ls-err">${esc(m.error)}</div>` : ''}
      ${!live && last && m.planned && S.session?.mode === 'plan' && m.text ? `<div class="ls-buildit"><button class="ls-btn small primary" data-act="build-plan">${I.check} Build it</button><span class="ls-sub">Switches off planning and has Doodle carry out this plan.</span></div>` : ''}
      ${!live ? `<div class="ls-msg-foot">${msgActions(m)}</div>` : ''}
    </div>`
  }

  // ---------- overlays ----------
  function overlayHtml() {
    const o = S.overlay
    if (!o) return ''
    const frame = (title: string, bodyHtml: string, foot = '') => `<div class="ls-overlay" role="dialog" aria-label="${esc(title)}">
      <div class="ls-ohead"><h2>${esc(title)}</h2><button class="ls-icon" data-act="close-overlay" title="Close">${I.x}</button></div>
      <div class="ls-obody"><div class="ls-inner">${bodyHtml}</div></div>${foot ? `<div class="ls-ofoot">${foot}</div>` : ''}</div>`
    switch (o.kind) {
      case 'projects': return frame('Projects', projectsOverlay())
      case 'picker': return frame(o.mode === 'edit' ? 'Pick a card to edit' : 'Start from a library card', pickerOverlay(o))
      case 'books': return frame('Load a lorebook', booksOverlay(o))
      case 'pin': return frame('Pin a roleplay chat', pinOverlay(o), o.chat ? `<button class="ls-btn" data-act="pin-back">Back</button><button class="ls-btn primary" data-act="pin-save">Pin these messages</button>` : '')
      case 'apply': return frame('Apply to your library', applyOverlay(o), o.preview ? `<button class="ls-btn" data-act="close-overlay">Cancel</button><button class="ls-btn primary" data-act="apply-commit" ${o.busy ? 'disabled' : ''}>${o.busy ? 'Applying…' : 'Apply'}</button>` : '')
      case 'settings': return frame('Settings', settingsOverlay(o), `<button class="ls-btn" data-act="close-overlay">Close</button><button class="ls-btn primary" data-act="settings-save">Save settings</button>`)
      case 'format': return frame(o.draft.builtin ? 'Format' : 'Edit format', formatOverlay(o), o.draft.builtin ? '' : `<button class="ls-btn" data-act="open-settings" data-section="formats">Cancel</button><button class="ls-btn primary" data-act="format-save">Save format</button>`)
      case 'prompt': return frame('What Doodle sees', o.text === null ? '<p class="ls-empty">Loading…</p>' : `<p class="ls-sub">This is the system prompt for the next message, built from Doodle's settings, the project and recent changes. Chat messages follow it.</p><div class="ls-pre">${esc(o.text)}</div>`)
      case 'instructions': return frame('Instructions for Doodle', instructionsOverlay(), `<button class="ls-btn" data-act="close-overlay">Close</button><button class="ls-btn primary" data-act="instructions-save">Save</button>`)
      case 'export': return frame('Export', exportOverlay())
    }
  }

  function projectsOverlay() {
    const cur = S.project?.id
    return `<div class="ls-row" style="margin-bottom:14px">
        <input class="ls-input" style="flex:1;min-width:160px" data-fkey="newproj" data-role="newproj-name" placeholder="New project name">
        <select class="ls-input" style="width:auto" data-role="newproj-format">${S.formats.filter(f => f.enabled).map(f => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('')}</select>
        <button class="ls-btn primary" data-act="new-project">${I.plus} New</button>
      </div>
      <div class="ls-row" style="margin-bottom:16px">
        <button class="ls-btn" data-act="open-picker" data-mode="new">${I.user} From a library card</button>
        <button class="ls-btn" data-act="import-card">${I.upload} Import a card file</button>
      </div>
      <div class="ls-list">${S.projects.length ? S.projects.map(p => S.renaming?.kind === 'project' && S.renaming.id === p.id ? `<div class="ls-litem on">
        <input class="ls-input" style="flex:1;min-width:0" data-fkey="rename" data-role="rename" value="${esc(p.name)}" aria-label="Project name">
        <button class="ls-btn small primary" data-act="rename-save">${I.check} Save</button>
        <button class="ls-btn small ghost" data-act="rename-cancel">Cancel</button>
      </div>` : `<div class="ls-litem${p.id === cur ? ' on' : ''}">
        <button class="ls-btn ghost ls-lmain" style="justify-content:flex-start;text-align:left;padding:0" data-act="open-project" data-id="${p.id}">
          <span style="display:flex;flex-direction:column;min-width:0"><span class="ls-lname">${esc(p.name)}</span>
          <span class="ls-sub">${esc(p.cardNames.length > 1 ? `${p.cardNames.length} cards: ${p.cardNames.join(', ')}` : p.editingCount ? `Editing ${p.cardNames[0] ?? ''}` : 'New card')} · ${p.entryCount} lore${p.linkCount ? ` · ${p.linkCount} links` : ''} · ${timeAgo(p.updatedAt)}</span></span></button>
        <button class="ls-btn small ghost" data-act="rename-project" data-id="${p.id}" title="Rename">${I.edit}</button>
        <button class="ls-btn small ghost" data-act="dup-project" data-id="${p.id}" title="Duplicate">${I.copy}</button>
        ${armBtn('pdel:' + p.id, I.trash, 'delete-project', `data-id="${p.id}" title="Delete project"`, 'ls-btn small ghost')}
      </div>`).join('') : '<p class="ls-empty">No projects yet.</p>'}</div>`
  }

  function pickerOverlay(o: Extract<Overlay, { kind: 'picker' }>) {
    return `<input class="ls-input" data-fkey="picker-search" data-role="picker-search" placeholder="Search your characters…" value="${esc(o.search)}">
      ${o.mode === 'new' ? `<label class="ls-check" style="margin-top:8px"><input type="checkbox" data-change="picker-lore" ${o.withLore ? 'checked' : ''}> Also load its first attached lorebook</label>`
        : o.mode === 'add' ? `<p class="ls-sub" style="margin:8px 0 0">The character joins this project as another card. Applying updates it in your library.</p>`
        : `<p class="ls-sub" style="margin:8px 0 0">The character's fields replace what's in ${esc(S.project ? cardDisplayName(ac(S.project)) : 'this card')}. You can undo it from History.</p>`}
      ${o.results === null ? '<p class="ls-empty">Loading…</p>' : !o.results.length ? '<p class="ls-empty">No characters found.</p>' : `<div class="ls-picker">${o.results.map(c => {
        const url = c.avatar_url || characterAvatarUrl(c.id, c.image_id)
        return `<button class="ls-pick" data-act="pick-character" data-id="${c.id}"><img src="${esc(url)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span>${esc(c.name)}</span>${c.books ? `<span class="ls-sub">${I.book} ${c.books}</span>` : ''}</button>`
      }).join('')}</div>${o.total > o.results.length ? `<p class="ls-sub">Showing ${o.results.length} of ${o.total}. Search to narrow it down.</p>` : ''}`}`
  }

  function booksOverlay(o: Extract<Overlay, { kind: 'books' }>) {
    const cur = S.project ? bookDisplayName(S.project, ab(S.project)) : 'this lorebook'
    return `<p class="ls-sub" style="margin-top:0">${o.asNew ? 'The lorebook is added to this project as a new book.' : `Loading replaces the entries in <b>${esc(cur)}</b> with the library lorebook's.`} Apply then updates that lorebook in your library. You can undo it from History.</p>
      ${o.results === null ? '<p class="ls-empty">Loading…</p>' : !o.results.length ? '<p class="ls-empty">No lorebooks in your library.</p>' :
      `<div class="ls-list">${o.results.map(b => `<button class="ls-litem" data-act="pick-book" data-id="${b.id}">${I.book}<span class="ls-lmain"><span class="ls-lname">${esc(b.name)}</span><span class="ls-sub">${timeAgo(b.updated_at)}</span></span></button>`).join('')}</div>`}`
  }

  function pinOverlay(o: Extract<Overlay, { kind: 'pin' }>) {
    if (o.chat) {
      return `<p><b>${esc(o.chat.name)}</b> with ${esc(o.chat.characterName)}</p>
        <p class="ls-sub">${o.length === null ? 'Counting messages…' : `${o.length} messages. Doodle reads up to ${S.settings?.chatReadLimit ?? 60} at a time (change that in settings) and can read other ranges when asked.`}</p>
        <div class="ls-grid"><label class="ls-field">From message<input class="ls-input" type="number" min="0" data-role="pin-from" value="${o.from}"></label>
        <label class="ls-field">To message<input class="ls-input" type="number" min="0" data-role="pin-to" value="${o.to}"></label></div>`
    }
    const pc = S.project ? ac(S.project) : null
    return `${pc?.characterId ? `<label class="ls-check" style="margin-bottom:10px"><input type="checkbox" data-change="pin-only" ${o.onlyCard ? 'checked' : ''}> Only chats with ${esc(pc.characterName)}</label>` : ''}
      ${o.results === null ? '<p class="ls-empty">Loading…</p>' : !o.results.length ? '<p class="ls-empty">No chats found.</p>' :
      `<div class="ls-list">${o.results.map(c => `<button class="ls-litem" data-act="pin-pick" data-id="${c.id}"><span class="ls-lmain"><span class="ls-lname">${esc(c.name || 'Chat')}</span><span class="ls-sub">${esc(c.characterName)} · ${timeAgo(c.updated_at)}</span></span></button>`).join('')}</div>`}`
  }

  function applyOverlay(o: Extract<Overlay, { kind: 'apply' }>) {
    const pv = o.preview
    if (!pv) return '<p class="ls-empty">Checking your library…</p>'
    let html = ''
    if (o.note) html += `<div class="ls-callout warn">${I.paw}<div>${esc(o.note)}</div></div>`
    if (S.project?.proposals.length) html += `<div class="ls-callout warn">${I.paw}<div>${S.project.proposals.length} Doodle suggestion${S.project.proposals.length === 1 ? ' is' : 's are'} not kept yet and won't be applied.</div></div>`
    html += `<p class="ls-sub" style="margin-top:0">Only ticked items are written to your library.</p>`
    for (const cp of pv.cards) {
      const ch = o.cards.get(cp.cardId)
      if (!ch) continue
      const changed = cp.fields.filter((f: any) => f.changed)
      const same = cp.fields.filter((f: any) => !f.changed && f.before).length
      html += `<div class="ls-set${ch.on ? '' : ' off'}"><h3 class="ls-row" style="gap:8px">
        <input type="checkbox" data-change="apply-card" data-card="${cp.cardId}" ${ch.on ? 'checked' : ''} ${pv.cards.length === 1 ? 'hidden' : ''}>
        <span class="ls-grow">${esc(cp.name)}</span>
        <span class="ls-tag ${cp.target.kind === 'update' ? 'chg' : 'new'}">${cp.target.kind === 'update' ? 'update' : 'new'}</span></h3>
        ${cp.missingCharacter ? `<div class="ls-callout warn">The library card this was editing is gone. Applying creates a new one.</div>` : ''}
        <p class="ls-sub">${cp.target.kind === 'update' ? `Updates <b>${esc(cp.target.name)}</b>.` : `Creates <b>${esc(cp.target.name || 'Untitled')}</b>.`}${same ? ` ${same} field${same === 1 ? '' : 's'} already match.` : ''}</p>`
      if (ch.on) {
        if (!changed.length) html += `<p class="ls-sub">No field differs from the library card.</p>`
        for (const f of changed) {
          html += `<details class="ls-afield"><summary>
            <input type="checkbox" data-change="apply-field" data-card="${cp.cardId}" data-key="${f.key}" ${ch.fields.has(f.key) ? 'checked' : ''} onclick="event.stopPropagation()">
            <b class="ls-grow">${esc(f.label)}</b>
            ${f.clears ? '<span class="ls-tag warn">clears it</span>' : f.before ? '<span class="ls-tag chg">changed</span>' : '<span class="ls-tag new">new</span>'}</summary>
            <div class="ls-hdiff">${diffHtml(f.before, f.after)}</div></details>`
        }
        if (cp.avatar) html += `<label class="ls-check" style="margin-top:6px"><input type="checkbox" data-change="apply-avatar" data-card="${cp.cardId}" ${ch.avatar ? 'checked' : ''}> Set the avatar image</label>`
      }
      html += `</div>`
    }
    for (const bk of pv.books ?? []) {
      const counts = { create: 0, update: 0, same: 0 } as Record<string, number>
      for (const e of bk.entries) counts[e.action]++
      const n = pv.cards.length
      const on = o.books.has(bk.bookId)
      html += `<div class="ls-set${on ? '' : ' off'}"><h3>Lorebook: ${esc(bk.bookName)}</h3>
        <label class="ls-check"><input type="checkbox" data-change="apply-book" data-book="${bk.bookId}" ${on ? 'checked' : ''}> ${bk.book ? `Update <b>${esc(bk.book.name)}</b>` : `Create <b>${esc(bk.bookName)}</b>`}${bk.link ? ` and attach it to ${n > 1 ? 'each applied character' : 'the character'}` : ''}</label>
        <p class="ls-sub">${counts.create} new · ${counts.update} changed · ${counts.same} unchanged</p>
        <div class="ls-list">${bk.entries.filter((e: any) => e.action !== 'same').map((e: any) => `<div class="ls-row"><span class="ls-tag ${e.action === 'create' ? 'new' : 'chg'}">${e.action === 'create' ? 'new' : 'changed'}</span>${esc(e.title)}</div>`).join('')}</div>
        ${bk.remoteOnly.length ? `<p class="ls-sub" style="margin-top:10px">These entries are in the library lorebook but not in this project. Tick any you want deleted:</p>
          ${bk.remoteOnly.map((e: any) => `<label class="ls-check"><input type="checkbox" data-change="apply-delremote" data-id="${e.id}" ${o.deleteRemote.has(e.id) ? 'checked' : ''}> ${esc(e.title)}</label>`).join('')}` : ''}
      </div>`
    }
    return html
  }

  function settingsOverlay(o: Extract<Overlay, { kind: 'settings' }>) {
    const s = S.settings!
    const d = S.defaults!
    const sec = (id: string, title: string, html: string) => `<details class="ls-details ls-set" ${o.section === id ? 'open' : ''} data-section="${id}"><summary>${esc(title)}</summary><div style="padding:6px 0 4px">${html}</div></details>`
    const num = (key: string, label: string, value: number | null, hint: string, min = 0) => `<label class="ls-field">${esc(label)}<input class="ls-input" type="number" min="${min}" data-s="${key}" value="${value ?? ''}" placeholder="${esc(hint)}"></label>`
    const check = (key: string, label: string, on: boolean, hint = '') => `<label class="ls-check" style="margin:6px 0"><input type="checkbox" data-s="${key}" ${on ? 'checked' : ''}> ${esc(label)}</label>${hint ? `<p class="ls-sub" style="margin:0 0 8px 22px">${esc(hint)}</p>` : ''}`
    const select = (key: string, label: string, value: string, options: Array<[string, string]>) => `<label class="ls-field">${esc(label)}<select class="ls-input" data-s="${key}">${options.map(([v, l]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`
    return [
      sec('doodle', 'Doodle', `
        <label class="ls-field">Persona<textarea class="ls-input" data-s="persona" rows="10">${esc(s.persona)}</textarea></label>
        <div class="ls-row"><button class="ls-btn small ghost" data-act="reset-persona">Reset to the default Doodle</button></div>
        <label class="ls-field" style="margin-top:12px">Core instructions <span class="ls-sub">(how she edits; leave as is unless you know you want to change it)</span>
          <textarea class="ls-input" data-s="systemPromptOverride" rows="10">${esc(s.systemPromptOverride ?? d.body)}</textarea></label>
        <div class="ls-row"><button class="ls-btn small ghost" data-act="reset-body">Reset core instructions</button></div>
        <label class="ls-field" style="margin-top:12px">Standing instructions <span class="ls-sub">(apply to every project)</span><textarea class="ls-input" data-s="standingInstructions" rows="4" placeholder="e.g. Always write in third person. Never use the word 'smirk'.">${esc(s.standingInstructions)}</textarea></label>`),
      sec('model', 'Connection and model', `
        ${select('connectionId', 'Connection', s.connectionId ?? '', [['', 'Lumiverse default connection'], ...S.connections.map(c => [c.id, `${c.name} (${c.model})${c.isDefault ? ' · default' : ''}`] as [string, string])])}
        ${select('reasoningEffort', 'Reasoning', s.reasoningEffort, [['inherit', 'Use the connection\'s setting'], ['off', 'Off'], ['minimal', 'Minimal'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['max', 'Max']])}
        ${check('showReasoning', 'Show Doodle\'s thinking in the chat', s.showReasoning)}
        <p class="ls-sub">Samplers left blank use the connection's own values.</p>
        <div class="ls-grid">${SAMPLER_DEFS.map(def => `<label class="ls-field">${esc(def.label)}<input class="ls-input" type="number" step="${def.step}" min="${def.min}" max="${def.max}" data-sampler="${def.key}" value="${s.samplers[def.key] ?? ''}" placeholder="${def.hint}"></label>`).join('')}</div>`),
      sec('behaviour', 'How Doodle edits', `
        ${check('requireChangeApproval', 'Doodle\'s edits wait for me to keep them', s.requireChangeApproval, 'On: her text changes appear as suggestions inside each field, and deletions ask first. Off: she edits directly and you undo from History.')}
        ${check('parallelToolCalls', 'Let her do several edits in one step', s.parallelToolCalls)}
        <div class="ls-grid">
          ${num('maxToolRounds', 'Max steps per reply', s.maxToolRounds, '12', 1)}
          ${num('chatReadLimit', 'Chat messages per read', s.chatReadLimit, '60', 5)}
          ${num('askMaxQuestions', 'Max questions per ask', s.askMaxQuestions, '4', 1)}
          ${num('askMaxOptions', 'Max options per question', s.askMaxOptions, '4', 2)}
          ${num('askHeaderMaxChars', 'Question label length', s.askHeaderMaxChars, '12', 4)}
          ${num('askTimeoutMinutes', 'Minutes to wait for answers', s.askTimeoutMinutes, '10 (0 = forever)')}
        </div>
        <label class="ls-field">Tool rules <span class="ls-sub">(JSON list. "deny" blocks a tool, "approve" asks you first. * works as a wildcard.)</span>
          <textarea class="ls-input mono" data-s="hooks" rows="5" style="font-family:var(--ls-mono);font-size:12px" placeholder='[{"tool":"remove_*","effect":"approve"},{"tool":"set_format","effect":"deny","message":"Ask me in chat instead"}]'>${esc(s.hooks.length ? JSON.stringify(s.hooks, null, 2) : '')}</textarea></label>
        <p class="ls-sub">Tools: view_sheet, edit_field, replace_text, append_text, add_section, rename_section, move_section, remove_section, add_greeting, remove_greeting, add_lore_entry, set_lore_entry_options, remove_lore_entry, set_format, sort_raw_description, reply_comment, resolve_comment, ask_user, list_library_characters, read_library_character, list_world_books, read_world_book, read_chat, open_apply_review.</p>`),
      sec('prompt', 'Jailbreak and caching', `
        <label class="ls-field">Jailbreak text<textarea class="ls-input" data-s="jailbreak" rows="4">${esc(s.jailbreak)}</textarea></label>
        ${select('jailbreakPlacement', 'Where it goes', s.jailbreakPlacement, [['system_suffix', 'End of the system prompt'], ['user_suffix', 'End of your latest message'], ['assistant_prefill', 'Doodle\'s reply prefill']])}
        ${select('cacheMode', 'Prompt caching', s.cacheMode, [['off', 'Off'], ['system_only', 'Cache the system prompt'], ['full', 'Cache the system prompt and history']])}
        <p class="ls-sub">Caching only helps on providers that support it, like Claude.</p>`),
      sec('context', 'Context and limits', `
        ${check('autoCompaction', 'Summarize older messages automatically when the chat gets long', s.autoCompaction)}
        <div class="ls-grid">
          ${num('toolOutputCapTokens', 'Tool output cap (tokens)', s.toolOutputCapTokens, 'No cap', 1)}
          ${num('autoRetries', 'Retries on errors', s.autoRetries, '2')}
          ${num('rpmLimit', 'Requests per minute', s.rpmLimit, 'No limit', 1)}
          ${num('tpmLimit', 'Tokens per minute', s.tpmLimit, 'No limit', 1)}
          ${num('spendCapTokens', 'Spend cap per chat (tokens)', s.spendCapTokens, 'No cap', 1)}
          ${num('tokenBudget', 'Card token budget', s.tokenBudget, 'None', 1)}
        </div>
        <label class="ls-field">Attachment storage cap (MB)<input class="ls-input" type="number" min="1" data-s="attachmentCapMB" value="${s.attachmentCapBytes ? Math.round(s.attachmentCapBytes / 1048576) : ''}" placeholder="No cap"></label>
        <p class="ls-sub">Images you attach are stored with the chat. ${S.storageUsed === null ? `<button class="ls-btn small ghost" data-act="storage-check">Check usage</button>` : `Using ${fmtBytes(S.storageUsed)}.`}</p>`),
      sec('formats', 'Card formats', `
        <p class="ls-sub">Turn on the formats you want to choose from. Doodle only uses enabled ones. Built-in formats are placeholders until we tune them to how you write.</p>
        <div class="ls-list">${S.formats.map(f => `<div class="ls-litem"><label class="ls-check ls-lmain"><input type="checkbox" data-act="format-toggle" data-id="${esc(f.id)}" ${f.enabled ? 'checked' : ''}> <span><b>${esc(f.name)}</b><br><span class="ls-sub">${esc(f.style)} · ${f.sections.length} sections${f.builtin ? ' · built in' : ''}</span></span></label>
          <button class="ls-btn small ghost" data-act="format-open" data-id="${esc(f.id)}">${f.builtin ? 'View' : 'Edit'}</button>
          <button class="ls-btn small ghost" data-act="format-dup" data-id="${esc(f.id)}" title="Make an editable copy">${I.copy}</button>
          ${f.builtin ? '' : armBtn('fdel:' + f.id, I.trash, 'format-delete', `data-id="${esc(f.id)}"`, 'ls-btn small ghost')}</div>`).join('')}</div>
        <button class="ls-add" data-act="format-new">${I.plus} New format</button>`),
      sec('debug', 'Debugging', `
        ${check('debugLogging', 'Log Doodle\'s requests to the Lumiverse log', s.debugLogging)}
        <div class="ls-row"><button class="ls-btn small" data-act="prompt-preview">${I.eye} See what Doodle sees</button></div>
        <p class="ls-sub">LumiSheet ${esc(S.version)}</p>`),
    ].join('')
  }

  function formatOverlay(o: Extract<Overlay, { kind: 'format' }>) {
    const f = o.draft
    const ro = f.builtin ? 'disabled' : ''
    return `${f.builtin ? '<div class="ls-callout">Built-in formats can\'t be edited. Use the copy button in settings to make your own version.</div>' : ''}
      <label class="ls-field">Name<input class="ls-input" data-f="name" value="${esc(f.name)}" ${ro}></label>
      <div class="ls-grid">
        <label class="ls-field">Style<select class="ls-input" data-f="style" ${ro}>${[['xml', 'XML-style tags'], ['markdown', 'Markdown headers'], ['plain', 'Plain prose'], ['brackets', 'Bracketed lines']].map(([v, l]) => `<option value="${v}"${f.style === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="ls-check"><input type="checkbox" data-f="wrapInName" ${f.wrapInName ? 'checked' : ''} ${ro}> Wrap everything in the character's name</label>
      </div>
      <label class="ls-field">Note for Doodle<textarea class="ls-input" data-f="doodleNote" rows="3" ${ro}>${esc(f.doodleNote)}</textarea></label>
      <h3 style="font-size:13px;margin:16px 0 6px">Default sections</h3>
      <p class="ls-sub">New projects in this format start with these. The hint shows in empty sections.</p>
      ${f.sections.map((s, i) => `<div class="ls-row" style="margin:6px 0;flex-wrap:nowrap">
        <input class="ls-input" style="flex:1" data-fsec="${i}" data-fk="title" value="${esc(s.title)}" placeholder="Title" ${ro}>
        <input class="ls-input" style="flex:2" data-fsec="${i}" data-fk="hint" value="${esc(s.hint)}" placeholder="Hint" ${ro}>
        ${f.builtin ? '' : `<button class="ls-btn small ghost" data-act="fsec-remove" data-i="${i}">${I.x}</button>`}</div>`).join('')}
      ${f.builtin ? '' : `<button class="ls-add" data-act="fsec-add">${I.plus} Add section</button>`}`
  }

  function instructionsOverlay() {
    const p = S.project
    return `${p ? `<label class="ls-field">For this project <span class="ls-sub">(${esc(p.name)})</span><textarea class="ls-input" data-role="instr-project" rows="7" placeholder="e.g. This is a slow-burn romance card. Keep her guarded for the first few scenes.">${esc(p.instructions)}</textarea></label>` : ''}
      <label class="ls-field" style="margin-top:12px">For every project<textarea class="ls-input" data-role="instr-standing" rows="7" placeholder="e.g. Write in third person present. British spelling.">${esc(S.settings?.standingInstructions ?? '')}</textarea></label>
      <p class="ls-sub">Doodle reads both before every reply. Her persona and how she edits live in Settings → Doodle.</p>`
  }

  function exportOverlay() {
    const p = S.project!
    const c = ac(p)
    return `${p.cards.length > 1 ? `<p class="ls-sub" style="margin-top:0">Card files are for <b>${esc(cardDisplayName(c))}</b>. Switch cards on the Sheet to export another one. The text file has every card.</p>` : ''}<div class="ls-list">
      <button class="ls-litem" data-act="export" data-kind="card_json">${I.download}<span class="ls-lmain"><span class="ls-lname">Character card (.json)</span><span class="ls-sub">Card V2 with the lorebook embedded. Imports into Lumiverse, SillyTavern and most frontends.</span></span></button>
      <button class="ls-litem" data-act="export" data-kind="card_png" ${c.avatar ? '' : 'disabled'}>${I.image}<span class="ls-lmain"><span class="ls-lname">Character card (.png)</span><span class="ls-sub">${c.avatar ? 'Your avatar with the card data inside.' : 'Needs a PNG avatar. Add one on the Sheet.'}</span></span></button>
      ${p.lorebooks.map(b => `<button class="ls-litem" data-act="export" data-kind="lore_json" data-book="${b.id}" ${b.entries.length || (b === p.lorebooks[0] && p.rel.output === 'lore' && p.rel.links.length) ? '' : 'disabled'}>${I.book}<span class="ls-lmain"><span class="ls-lname">${p.lorebooks.length > 1 ? `${esc(bookDisplayName(p, b))} (.json)` : 'Lorebook (.json)'}</span><span class="ls-sub">World Info format, on its own.</span></span></button>`).join('')}
      <button class="ls-litem" data-act="export" data-kind="md">${I.sheet}<span class="ls-lmain"><span class="ls-lname">Readable text (.md)</span><span class="ls-sub">Everything as one document, for sharing or backup.</span></span></button>
    </div>`
  }

  // ---------- actions ----------
  function openProject(id: string) {
    flushEdits()
    S.menu = null
    S.overlay = null
    S.session = null
    S.approvals = []
    send({ type: 'project_open', id })
  }

  function setTab(t: Tab) {
    S.tab = t
    S.menu = null
    render()
  }

  function toDoodle(draft: string) {
    S.composer.text = draft
    if (!wide()) S.tab = 'doodle'
    S.menu = null
    render()
    const ta = root.querySelector('[data-role="composer"]') as HTMLTextAreaElement | null
    if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length) }
  }

  /** Follows Lumiverse's own "Enter to send" setting, which it keeps per device (desktop and mobile). */
  function enterSends(): boolean {
    const mobile = window.matchMedia?.('(pointer: coarse)').matches === true || window.innerWidth <= 600
    let pref: { desktop: boolean; mobile: boolean } = { desktop: true, mobile: false }
    try {
      const prefix = 'lumiverse:device:input-bar-enter-to-send'
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)
        if (!k || (k !== prefix && !k.startsWith(prefix + ':'))) continue
        const raw = localStorage.getItem(k)
        if (raw === 'true' || raw === 'false') { pref = { desktop: raw === 'true', mobile: raw === 'true' }; break }
        const v = raw ? JSON.parse(raw) : null
        if (v && typeof v === 'object') { pref = { desktop: v.desktop !== false, mobile: v.mobile === true }; break }
      }
    } catch { /* storage blocked: keep Lumiverse's defaults */ }
    return mobile ? pref.mobile : pref.desktop
  }
  const modKey = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl'
  function sendHint() {
    const touch = window.matchMedia?.('(pointer: coarse)').matches === true
    if (enterSends()) return 'Enter to send · Shift+Enter for a new line'
    return touch ? 'Tap send to send' : `${modKey()}+Enter to send · Enter for a new line`
  }

  // ---------- context ring ----------
  function contextUse(): number {
    const sess = S.session
    if (!sess) return 0
    const ctxSize = S.settings?.samplers.contextSize ?? 128000
    const live = sess.messages.slice(sess.summarizedCount)
    const last = [...live].reverse().find(m => m.role === 'assistant' && m.usage?.prompt)
    const est = estTokens(sess.summary || '') + live.reduce((n, m) => n + estTokens(m.text) + m.attachments.reduce((k, a) => k + (a.kind === 'text' ? estTokens(a.text ?? '') : 1200), 0), 0)
    return Math.max(0, Math.min(1, Math.max(last?.usage?.prompt ?? 0, est) / ctxSize))
  }
  const planning = () => S.session ? S.session.mode === 'plan' : S.planNext

  function contextRing() {
    const sess = S.session
    const used = contextUse()
    const left = Math.round((1 - used) * 100)
    const C = 94.2
    const cls = used >= 0.84 ? ' at-limit' : used >= 0.6 ? ' near-limit' : ''
    const auto = S.settings?.autoCompaction !== false
    const main = S.compacting ? 'Summarizing…' : !sess || used === 0 ? 'Memory fully available.' : `${left}% of Doodle's memory left.`
    const sub = S.compacting ? 'Folding older messages into a summary.'
      : sess?.summary ? `Older messages are summarized. ${auto ? 'Summarizes again at 84% used.' : 'Automatic summaries are off.'} Click to summarize now.`
      : auto ? 'Summarizes automatically at 84% used. Click to summarize now.' : 'Automatic summaries are off. Click to summarize now.'
    const can = !!sess && !S.running && !S.compacting
    return `<button class="ls-ring${cls}${S.compacting ? ' busy' : ''}" data-act="ring-compact" ${can ? '' : 'disabled'} aria-label="${esc(main)} ${esc(sub)}">
      <svg viewBox="0 0 36 36"><circle class="ls-ring-track" cx="18" cy="18" r="15" fill="none" stroke-width="3.2"/><circle class="ls-ring-fill" cx="18" cy="18" r="15" fill="none" stroke-width="3.2" stroke-dasharray="${C} ${C}" stroke-dashoffset="${(C * (1 - used)).toFixed(1)}" transform="rotate(-90 18 18)" stroke-linecap="round"/></svg>
      <span class="ls-ring-tip"><b>${esc(main)}</b><span>${esc(sub)}</span></span>
    </button>`
  }

  function saveMsgEdit() {
    const e = S.editingMsg
    const p = S.project
    if (!e || !p || !S.session || S.running) return
    const ta = root.querySelector('[data-role="msg-edit"]') as HTMLTextAreaElement | null
    const text = (ta?.value ?? e.text).trim()
    if (!text) { toast('The message is empty.', true); return }
    flushEdits()
    S.editingMsg = null
    S.running = true
    send({ type: 'message_edit', projectId: p.id, sessionId: S.session.id, messageId: e.id, text })
    render()
  }

  function doSend() {
    const p = S.project
    if (!p || S.running) return
    const text = S.composer.text.trim()
    if (!text && !S.composer.files.length) return
    flushEdits()
    send({ type: 'doodle_send', projectId: p.id, sessionId: S.session?.id ?? null, mode: !S.session && S.planNext ? 'plan' : null, text, attachments: S.composer.files.map(f => ({ name: f.name, mime: f.mime, data: f.data })) })
    S.composer = { text: '', files: [] }
    S.running = true
    stick = true
    render()
  }

  function startRename(kind: 'project' | 'session', id: string) {
    S.renaming = { kind, id }
    render()
    const el = root.querySelector('[data-role="rename"]') as HTMLInputElement | null
    el?.focus()
    el?.select()
  }
  function saveRename() {
    const r = S.renaming
    const el = root.querySelector('[data-role="rename"]') as HTMLInputElement | null
    S.renaming = null
    const v = el?.value.trim() ?? ''
    if (r && v) {
      if (r.kind === 'project') send({ type: 'rename_project', id: r.id, name: v })
      else send({ type: 'session_rename', id: r.id, title: v })
    }
    render()
  }

  function op(o: Record<string, unknown>) {
    if (!S.project) return
    flushEdits()
    if (!('cardId' in o)) o.cardId = ac(S.project).id
    send({ type: 'op', projectId: S.project.id, op: o })
  }

  function collectSettings(): Record<string, unknown> | null {
    const s: Record<string, any> = { ...S.settings }
    root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('[data-s]').forEach(el => {
      const key = el.dataset.s!
      if (el instanceof HTMLInputElement && el.type === 'checkbox') s[key] = el.checked
      else if (el instanceof HTMLInputElement && el.type === 'number') s[key] = el.value === '' ? null : Number(el.value)
      else s[key] = el.value
    })
    s.samplers = { ...S.settings!.samplers }
    root.querySelectorAll<HTMLInputElement>('[data-sampler]').forEach(el => { s.samplers[el.dataset.sampler!] = el.value === '' ? null : Number(el.value) })
    if (s.systemPromptOverride === S.defaults!.body) s.systemPromptOverride = null
    s.attachmentCapBytes = typeof s.attachmentCapMB === 'number' && s.attachmentCapMB > 0 ? Math.round(s.attachmentCapMB * 1048576) : null
    delete s.attachmentCapMB
    const hooksText = String(s.hooks ?? '').trim()
    if (!hooksText) s.hooks = []
    else {
      try {
        const parsed = JSON.parse(hooksText)
        if (!Array.isArray(parsed)) throw new Error('Tool rules must be a JSON list.')
        for (const r of parsed) if (!r || typeof r.tool !== 'string' || (r.effect !== 'deny' && r.effect !== 'approve')) throw new Error('Each tool rule needs "tool" and "effect" ("deny" or "approve").')
        s.hooks = parsed
      } catch (e: any) { toast(e?.message || 'Tool rules are not valid JSON.', true); return null }
    }
    return s
  }

  function collectFormat(): Format | null {
    const o = S.overlay
    if (!o || o.kind !== 'format') return null
    const f = { ...o.draft, sections: o.draft.sections.map(x => ({ ...x })) }
    root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('[data-f]').forEach(el => {
      const k = el.dataset.f!
      ;(f as any)[k] = el instanceof HTMLInputElement && el.type === 'checkbox' ? el.checked : el.value
    })
    root.querySelectorAll<HTMLInputElement>('[data-fsec]').forEach(el => {
      const i = Number(el.dataset.fsec)
      if (f.sections[i]) (f.sections[i] as any)[el.dataset.fk!] = el.value
    })
    return f
  }

  function selectionQuote(target: string): string {
    const ta = root.querySelector(`textarea[data-target="${CSS.escape(target)}"]`) as HTMLTextAreaElement | null
    if (ta && ta.selectionStart !== ta.selectionEnd) return ta.value.slice(ta.selectionStart, ta.selectionEnd)
    const sel = window.getSelection()
    const src = root.querySelector(`[data-quote-src="${CSS.escape(target)}"]`)
    if (sel && src && sel.toString().trim() && src.contains(sel.anchorNode)) return sel.toString()
    return ''
  }

  async function loadPicker() {
    const o = S.overlay
    if (!o || o.kind !== 'picker') return
    const q = o.search
    const res = await request('list_characters', { search: q })
    if (S.overlay !== o || o.search !== q) return
    o.results = res.data
    o.total = res.total
    render()
  }

  async function loadChats() {
    const o = S.overlay
    if (!o || o.kind !== 'pin') return
    const pc = S.project ? ac(S.project) : null
    const res = await request('list_chats', o.onlyCard && pc?.characterId ? { characterId: pc.characterId } : {})
    if (S.overlay !== o) return
    o.results = res.data
    render()
  }

  let pickerTimer: ReturnType<typeof setTimeout> | undefined
  let armTimer: ReturnType<typeof setTimeout> | undefined

  root.addEventListener('click', async e => {
    if (suppressClick) return
    const t = (e.target as Element).closest('[data-act]') as HTMLElement | null
    if (!t || !root.contains(t)) {
      if (S.menu && !(e.target as HTMLElement).closest('.ls-menu')) { S.menu = null; render() }
      return
    }
    const act = t.dataset.act!
    const id = t.dataset.id ?? ''
    const p = S.project
    if (act !== 'arm' && act !== 'menu' && S.armed && !t.closest('.ls-menu')) S.armed = null

    switch (act) {
      case 'arm':
        S.armed = t.dataset.arm ?? null
        clearTimeout(armTimer)
        armTimer = setTimeout(() => { S.armed = null; render() }, 3500)
        render()
        return
      case 'menu':
        S.menu = S.menu === t.dataset.menu ? null : t.dataset.menu ?? null
        render()
        return
      case 'tab': {
        const was = S.tab
        if (t.dataset.tab === 'rel' && was !== 'rel' && S.project) { S.tab = 'rel'; render(); fitGraph(S.project) }
        setTab(t.dataset.tab as Tab)
        return
      }
      case 'toggle-expand': setExpanded(!S.expanded); return
      case 'dismiss-error': S.error = ''; render(); return
      case 'close-overlay': S.overlay = null; render(); return
      case 'open-projects': S.overlay = { kind: 'projects' }; S.menu = null; render(); return
      case 'open-project': openProject(id); return
      case 'new-blank':
      case 'new-project': {
        flushEdits()
        const name = (root.querySelector('[data-role="newproj-name"]') as HTMLInputElement | null)?.value ?? ''
        const formatId = (root.querySelector('[data-role="newproj-format"]') as HTMLSelectElement | null)?.value ?? S.formats.find(f => f.enabled)?.id
        S.session = null
        send({ type: 'project_new', name, formatId })
        S.overlay = null
        S.tab = 'sheet'
        render()
        return
      }
      case 'rename-project': startRename('project', id); return
      case 'rename-cancel': S.renaming = null; render(); return
      case 'rename-save': saveRename(); return
      case 'dup-project': send({ type: 'project_duplicate', id }); S.overlay = null; render(); return
      case 'delete-project':
        S.armed = null
        send({ type: 'project_delete', id })
        if (p?.id === id) { S.project = null; S.history = []; S.session = null }
        render()
        return
      case 'import-card': {
        const files = await pick(['.png', '.json', '.txt', '.md', 'image/png', 'application/json'], false)
        const f = files[0]
        if (!f) return
        const into = t.dataset.into && p ? p.id : null
        flushEdits()
        send({ type: 'import_card_file', name: f.name, data: bytesToBase64(f.bytes), intoProjectId: into })
        S.overlay = null
        S.menu = null
        S.tab = 'sheet'
        if (!into) S.session = null
        render()
        return
      }
      case 'open-settings':
        S.overlay = { kind: 'settings', section: t.dataset.section ?? 'doodle' }
        S.menu = null
        render()
        return
      case 'settings-save': {
        const s = collectSettings()
        if (!s) return
        send({ type: 'save_settings', settings: s })
        return
      }
      case 'reset-persona': {
        const ta = root.querySelector('[data-s="persona"]') as HTMLTextAreaElement
        ta.value = S.defaults!.persona
        toast('Reset. Save to keep it.')
        return
      }
      case 'reset-body': {
        const ta = root.querySelector('[data-s="systemPromptOverride"]') as HTMLTextAreaElement
        ta.value = S.defaults!.body
        toast('Reset. Save to keep it.')
        return
      }
      case 'storage-check': send({ type: 'storage_usage' }); return
      case 'format-toggle': {
        const formats = S.formats.map(f => f.id === id ? { ...f, enabled: (t as HTMLInputElement).checked } : f)
        if (!formats.some(f => f.enabled)) { toast('Keep at least one format on.', true); render(); return }
        send({ type: 'save_formats', formats })
        return
      }
      case 'format-open': {
        const f = S.formats.find(x => x.id === id)
        if (f) { S.overlay = { kind: 'format', draft: JSON.parse(JSON.stringify(f)) }; render() }
        return
      }
      case 'format-dup': {
        const f = S.formats.find(x => x.id === id)
        if (!f) return
        S.overlay = { kind: 'format', draft: { ...JSON.parse(JSON.stringify(f)), id: uid('fmt'), name: `${f.name} (mine)`, builtin: false, enabled: true } }
        render()
        return
      }
      case 'format-new':
        S.overlay = { kind: 'format', draft: { id: uid('fmt'), name: 'My format', builtin: false, enabled: true, style: 'markdown', wrapInName: false, sections: [{ title: 'Description', hint: '' }], doodleNote: '' } }
        render()
        return
      case 'format-delete':
        S.armed = null
        send({ type: 'save_formats', formats: S.formats.filter(f => f.id !== id) })
        return
      case 'fsec-add': {
        const f = collectFormat()
        if (!f || S.overlay?.kind !== 'format') return
        f.sections.push({ title: '', hint: '' })
        S.overlay.draft = f
        render()
        return
      }
      case 'fsec-remove': {
        const f = collectFormat()
        if (!f || S.overlay?.kind !== 'format') return
        f.sections.splice(Number(t.dataset.i), 1)
        S.overlay.draft = f
        render()
        return
      }
      case 'format-save': {
        const f = collectFormat()
        if (!f) return
        f.sections = f.sections.filter(s => s.title.trim())
        const exists = S.formats.some(x => x.id === f.id)
        send({ type: 'save_formats', formats: exists ? S.formats.map(x => x.id === f.id ? f : x) : [...S.formats, f] })
        S.overlay = { kind: 'settings', section: 'formats' }
        render()
        return
      }
      case 'prompt-preview':
        if (!p) { toast('Open a project first.', true); return }
        S.overlay = { kind: 'prompt', text: null }
        S.menu = null
        render()
        send({ type: 'prompt_preview', projectId: p.id, sessionId: S.session?.id ?? null })
        return
      case 'open-picker':
        S.overlay = { kind: 'picker', mode: p ? ((t.dataset.mode as 'edit' | 'new') ?? 'edit') : 'new', search: '', results: null, withLore: true, total: 0 }
        S.menu = null
        render()
        loadPicker()
        return
      case 'pick-character': {
        const o = S.overlay
        if (!o || o.kind !== 'picker') return
        if (o.mode === 'edit' && p) op({ kind: 'load_character', characterId: id })
        else if (o.mode === 'add' && p) op({ kind: 'load_character', characterId: id, asNewCard: true })
        else { flushEdits(); S.session = null; send({ type: 'project_new', name: '', characterId: id, withLore: o.withLore }) }
        S.overlay = null
        S.tab = 'sheet'
        render()
        return
      }
      case 'open-instructions': S.overlay = { kind: 'instructions' }; S.menu = null; render(); return
      case 'instructions-save': {
        const pi = root.querySelector('[data-role="instr-project"]') as HTMLTextAreaElement | null
        const si = root.querySelector('[data-role="instr-standing"]') as HTMLTextAreaElement | null
        if (pi && p && pi.value !== p.instructions) { editText('project:instructions', pi.value); sendEdit('project:instructions') }
        if (si && S.settings && si.value !== S.settings.standingInstructions) send({ type: 'save_settings', settings: { ...S.settings, standingInstructions: si.value }, quiet: true })
        S.overlay = null
        toast('Saved.')
        render()
        return
      }
    }

    // project-scoped actions
    if (!p) return
    switch (act) {
      case 'pick-avatar': {
        const files = await pick(['image/png', 'image/jpeg', 'image/webp', 'image/gif'], false)
        const f = files[0]
        if (!f) return
        const mime = guessMime(f.name, f.mimeType)
        op({ kind: 'set_avatar', cardId: t.dataset.card ?? ac(p).id, dataUrl: `data:${mime};base64,${bytesToBase64(f.bytes)}` })
        return
      }
      case 'remove-avatar': op({ kind: 'set_avatar', cardId: t.dataset.card ?? ac(p).id, dataUrl: null }); return
      case 'unlink-character': S.armed = null; op({ kind: 'unlink_character', cardId: t.dataset.card ?? ac(p).id }); return
      case 'card-pick': S.activeCardId = id; S.outCardId = id; S.menu = null; render(); (root.querySelector('[data-pane="main"]') as HTMLElement | null)?.scrollTo({ top: 0 }); return
      case 'out-card': S.outCardId = id; S.activeCardId = id; render(); return
      case 'card-add': S.menu = null; op({ kind: 'add_card', name: '', formatId: t.dataset.format ?? null }); return
      case 'card-duplicate': S.menu = null; op({ kind: 'duplicate_card', cardId: id }); return
      case 'card-move': op({ kind: 'move_card', cardId: id, to: Number(t.dataset.to) }); return
      case 'card-remove': {
        S.armed = null
        const i = p.cards.findIndex(c => c.id === id)
        const next = p.cards[i + 1] ?? p.cards[i - 1]
        S.activeCardId = next?.id ?? null
        op({ kind: 'remove_card', cardId: id })
        return
      }
      case 'rel-swapdraft': {
        const lbl = (root.querySelector('[data-role="rel-label"]') as HTMLInputElement | null)?.value ?? ''
        S.relDraft = { ...S.relDraft, from: S.relDraft.to, to: S.relDraft.from, label: lbl }
        render()
        return
      }
      case 'rel-focus': {
        const el = root.querySelector('#rl-' + CSS.escape(id)) as HTMLElement | null
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        ;(el?.querySelector('input') as HTMLInputElement | null)?.focus({ preventScroll: true })
        return
      }
      case 'rel-add': {
        const d = S.relDraft
        const label = (root.querySelector('[data-role="rel-label"]') as HTMLInputElement | null)?.value.trim() ?? d.label
        if (!d.from || !d.to) { S.relDraft.label = label; toast('Pick two people first.', true); return }
        if (d.from === d.to) { toast('Pick two different people.', true); return }
        op({ kind: 'add_link', from: d.from, to: d.to, label, reciprocal: d.reciprocal })
        S.relDraft = { from: '', to: '', label: '', reciprocal: d.reciprocal }
        return
      }
      case 'rel-clear': S.relDraft = { from: '', to: '', label: '', reciprocal: S.relDraft.reciprocal }; S.relSel = null; render(); return
      case 'rel-person-add': {
        const input = root.querySelector('[data-role="rel-person"]') as HTMLInputElement | null
        const name = input?.value.trim()
        if (!name) return
        op({ kind: 'add_node', name, note: '' })
        return
      }
      case 'rel-person-remove': S.armed = null; op({ kind: 'remove_node', id }); return
      case 'rel-remove': S.armed = null; op({ kind: 'remove_link', id }); return
      case 'rel-flip': op({ kind: 'link_opt', id, key: 'reverse', value: true }); return
      case 'rel-recip': op({ kind: 'link_opt', id, key: 'reciprocal', value: t.dataset.value === 'true' }); return
      case 'rel-arrange': {
        const pos = autoLayout(p, true)
        p.rel.pos = pos
        op({ kind: 'rel_positions', pos })
        fitGraph(p)
        render()
        return
      }
      case 'g-zoom': zoomGraph(p, Number(t.dataset.d) || 1); return
      case 'g-fit': fitGraph(p); redrawGraph(p); return
      case 'g-tall': S.relView.tall = !S.relView.tall; fitGraph(p); render(); if (S.relView.tall) root.querySelector('.ls-graphwrap')?.scrollIntoView({ block: 'start' }); return
      case 'rel-ask': toDoodle('Look at the relationship map and ask me about the connections that are missing or vague.'); return
      case 'unlink-lorebook': S.armed = null; op({ kind: 'unlink_lorebook', bookId: t.dataset.book ?? ab(p).id }); return
      case 'open-books': {
        S.menu = null
        const o: Overlay = { kind: 'books', results: null, asNew: !!t.dataset.new }
        S.overlay = o
        render()
        const res = await request('list_world_books')
        if (S.overlay === o) { o.results = res.data; render() }
        return
      }
      case 'pick-book': {
        const o = S.overlay
        op({ kind: 'load_world_book', worldBookId: id, bookId: ab(p).id, asNewBook: o?.kind === 'books' && o.asNew })
        S.overlay = null
        render()
        return
      }
      case 'desc-mode': op({ kind: 'description_mode', mode: t.dataset.mode, cardId: t.dataset.card ?? ac(p).id }); return
      case 'split-raw': op({ kind: 'split_raw', cardId: t.dataset.card ?? ac(p).id }); return
      case 'sec-add': op({ kind: 'add_section', title: 'New section', cardId: t.dataset.card ?? ac(p).id }); return
      case 'sec-up': case 'sec-down': {
        const hit = findSection(p, id)
        if (!hit) return
        op({ kind: 'move_section', id, cardId: hit[0].id, to: hit[0].sections.indexOf(hit[1]) + (act === 'sec-up' ? -1 : 1) })
        return
      }
      case 'sec-remove': S.armed = null; op({ kind: 'remove_section', id }); return
      case 'greeting-add': op({ kind: 'add_greeting', cardId: t.dataset.card ?? ac(p).id }); return
      case 'greeting-remove': S.armed = null; op({ kind: 'remove_greeting', id }); return
      case 'entry-toggle':
        if (S.openEntries.has(id)) S.openEntries.delete(id)
        else S.openEntries.add(id)
        render()
        return
      case 'entry-add': S.menu = null; pendingOpenEntry = true; op({ kind: 'add_entry', template: t.dataset.template, title: '', bookId: ab(p).id }); return
      case 'entry-up': case 'entry-down': {
        const hit = findEntry(p, id)
        if (hit) op({ kind: 'move_entry', id, to: hit[0].entries.indexOf(hit[1]) + (act === 'entry-up' ? -1 : 1) })
        return
      }
      case 'book-pick': S.activeBookId = id; S.menu = null; render(); return
      case 'book-add': S.menu = null; op({ kind: 'add_book', name: '' }); return
      case 'book-remove': {
        S.armed = null
        const i = p.lorebooks.findIndex(b => b.id === t.dataset.book)
        S.activeBookId = (p.lorebooks[i + 1] ?? p.lorebooks[i - 1])?.id ?? null
        op({ kind: 'remove_book', bookId: t.dataset.book })
        return
      }
      case 'entry-remove': S.armed = null; op({ kind: 'remove_entry', id }); return
      case 'proposal-keep': send({ type: 'proposal_keep', projectId: p.id, id }); return
      case 'proposal-keep-all': send({ type: 'proposal_keep_all', projectId: p.id, scope: t.dataset.scope ?? 'all' }); return
      case 'proposal-decline': send({ type: 'proposal_decline', projectId: p.id, id }); return
      case 'proposal-edit': {
        const pr = p.proposals.find(x => x.id === id)
        if (pr) { S.editingProposal.set(id, pr.after); render() }
        return
      }
      case 'proposal-edit-cancel': S.editingProposal.delete(id); render(); return
      case 'proposal-keep-edited': {
        const v = S.editingProposal.get(id)
        S.editingProposal.delete(id)
        send({ type: 'proposal_keep', projectId: p.id, id, edited: v ?? null })
        return
      }
      case 'jump-proposal': {
        const cur = ac(p)
        const sheetProps = p.proposals.filter(x => cardOfTarget(p, x.target))
        const pr = sheetProps.find(x => cardOfTarget(p, x.target)?.id === cur.id) ?? sheetProps[0]
        if (!pr) return
        const owner = cardOfTarget(p, pr.target)
        if (owner && owner.id !== cur.id) { S.activeCardId = owner.id; render() }
        const el = root.querySelector(`[data-block="${CSS.escape(pr.target)}"]`)
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        return
      }
      case 'jump': root.querySelector('#' + CSS.escape(id))?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return
      case 'chip': toDoodle(t.dataset.draft ?? ''); return
      case 'ask-doodle': toDoodle(`About ${targetLabel(p, t.dataset.for!)}: `); return
      case 'comment': {
        const target = t.dataset.for!
        S.commentDraft = { target, quote: selectionQuote(target) }
        render()
        ;(root.querySelector('[data-role="comment-draft"]') as HTMLInputElement | null)?.focus()
        return
      }
      case 'comment-cancel': S.commentDraft = null; render(); return
      case 'comment-save': {
        const input = root.querySelector('[data-role="comment-draft"]') as HTMLInputElement | null
        if (!input?.value.trim() || !S.commentDraft) return
        send({ type: 'comment_add', projectId: p.id, target: S.commentDraft.target, quote: S.commentDraft.quote, text: input.value.trim() })
        S.commentDraft = null
        return
      }
      case 'comment-resolve': send({ type: 'comment_resolve', projectId: p.id, id, resolved: t.dataset.resolved === 'true' }); return
      case 'comment-delete': S.armed = null; send({ type: 'comment_delete', projectId: p.id, id }); return
      case 'copy-all': {
        const c = compileProjectCard(p, cardById(p, S.outCardId) ?? ac(p), S.formats)
        await copy(COMPILED_LABELS.filter(([k]) => compiledValue(c, k).trim()).map(([k, l]) => `## ${l}\n\n${compiledValue(c, k)}`).join('\n\n'))
        return
      }
      case 'copy-field': await copy(compiledValue(compileProjectCard(p, cardById(p, t.dataset.card) ?? ac(p), S.formats), t.dataset.key as any)); return
      case 'open-export': S.overlay = { kind: 'export' }; render(); return
      case 'export': send({ type: 'export', projectId: p.id, cardId: t.dataset.card ?? ac(p).id, bookId: t.dataset.book ?? null, kind: t.dataset.kind }); return
      case 'open-apply':
        flushEdits()
        S.overlay = { kind: 'apply', preview: null, busy: false, cards: new Map(), books: new Set(), deleteRemote: new Set(), note: '' }
        render()
        setTimeout(() => send({ type: 'apply_preview', projectId: p.id }), 80)
        return
      case 'apply-commit': {
        const o = S.overlay
        if (!o || o.kind !== 'apply' || !o.preview) return
        o.busy = true
        render()
        const cards = [...o.cards].filter(([, c]) => c.on).map(([cardId, c]) => ({ cardId, fields: [...c.fields], avatar: c.avatar }))
        send({ type: 'apply_commit', projectId: p.id, cards, books: [...o.books], deleteRemote: [...o.deleteRemote] })
        return
      }
      case 'hfilter': S.hFilter = t.dataset.f as any; render(); return
      case 'change-toggle':
        if ((e.target as HTMLElement).closest('[data-act="revert"]')) return
        if (S.openChanges.has(id)) S.openChanges.delete(id)
        else S.openChanges.add(id)
        render()
        return
      case 'revert': send({ type: 'revert', projectId: p.id, changeId: id }); return

      // doodle
      case 'send': doSend(); return
      case 'stop': if (S.session) send({ type: 'doodle_stop', sessionId: S.session.id }); return
      case 'attach': {
        const files = await pick(['image/*', '.txt', '.md', '.json', '.png', '.csv', '.html'], true)
        for (const f of files) {
          const mime = guessMime(f.name, f.mimeType)
          const data = bytesToBase64(f.bytes)
          S.composer.files.push({ name: f.name, mime, data, preview: mime.startsWith('image/') ? `data:${mime};base64,${data}` : undefined })
        }
        render()
        return
      }
      case 'unattach': S.composer.files.splice(Number(t.dataset.i), 1); render(); return
      case 'session-new': S.menu = null; send({ type: 'session_new', projectId: p.id }); return
      case 'session-rename': {
        S.menu = null
        if (S.session) startRename('session', S.session.id)
        return
      }
      case 'session-link': S.menu = null; if (S.session) send({ type: 'session_link', id: S.session.id, projectId: p.id, linked: t.dataset.linked === 'true' }); return
      case 'session-default': S.menu = null; if (S.session) send({ type: 'session_default', projectId: p.id, id: S.session.id }); return
      case 'session-delete':
        if (S.armed !== 'sdel') { S.armed = 'sdel'; clearTimeout(armTimer); armTimer = setTimeout(() => { S.armed = null; render() }, 3500); render(); return }
        S.armed = null
        S.menu = null
        if (S.session) send({ type: 'session_delete', id: S.session.id })
        S.session = null
        render()
        return
      case 'compact-now': S.menu = null; if (S.session && !S.running) { S.compacting = true; send({ type: 'compact_now', id: S.session.id }) } render(); return
      case 'clear-summary': S.menu = null; if (S.session) send({ type: 'session_clear_summary', id: S.session.id }); return
      case 'unpin': if (S.session) send({ type: 'session_pin_chat', id: S.session.id, chatId: null }); return
      case 'open-pin': {
        S.menu = null
        if (!S.session) { toast('Send Doodle a message first, then pin a chat to that conversation.', true); render(); return }
        S.overlay = { kind: 'pin', results: null, chat: null, length: null, from: 0, to: 0, onlyCard: !!ac(p).characterId }
        render()
        loadChats()
        return
      }
      case 'pin-pick': {
        const o = S.overlay
        if (!o || o.kind !== 'pin') return
        o.chat = o.results?.find((c: any) => c.id === id) ?? null
        o.length = null
        render()
        const res = await request('chat_length', { chatId: id })
        if (S.overlay !== o) return
        o.length = res.length
        const lim = S.settings?.chatReadLimit ?? 60
        o.to = Math.max(0, res.length - 1)
        o.from = Math.max(0, res.length - lim)
        render()
        return
      }
      case 'pin-back': { const o = S.overlay; if (o?.kind === 'pin') { o.chat = null; render() } return }
      case 'pin-save': {
        const o = S.overlay
        if (!o || o.kind !== 'pin' || !o.chat || !S.session) return
        const from = Number((root.querySelector('[data-role="pin-from"]') as HTMLInputElement).value) || 0
        const to = Number((root.querySelector('[data-role="pin-to"]') as HTMLInputElement).value) || 0
        send({ type: 'session_pin_chat', id: S.session.id, chatId: o.chat.id, chatName: o.chat.name, characterName: o.chat.characterName, from: Math.min(from, to), to: Math.max(from, to) })
        S.overlay = null
        render()
        return
      }
      case 'approve':
        send({ type: 'doodle_approve', id, approved: t.dataset.ok === 'true' })
        S.approvals = S.approvals.filter(a => a.id !== id)
        render()
        return
      case 'ask-pick': {
        const qi = Number(t.dataset.q)
        const ask = S.session?.messages.find(m => m.ask?.id === id)?.ask
        if (!ask) return
        const picks = S.askPicks.get(id) ?? ask.questions.map(() => new Set<string>())
        const o = t.dataset.o!
        const set = picks[qi]
        if (t.dataset.multi === 'true') { if (set.has(o)) set.delete(o); else set.add(o) }
        else { const had = set.has(o); set.clear(); if (!had) set.add(o) }
        S.askPicks.set(id, picks)
        renderThreadOnly()
        return
      }
      case 'ask-send':
      case 'ask-skip': {
        const ask = S.session?.messages.find(m => m.ask?.id === id)?.ask
        if (!ask) return
        const picks = S.askPicks.get(id) ?? ask.questions.map(() => new Set<string>())
        const answers = act === 'ask-skip' ? ask.questions.map(() => []) : ask.questions.map((_, qi) => {
          const other = (root.querySelector(`[data-role="ask-other"][data-id="${id}"][data-q="${qi}"]`) as HTMLInputElement | null)?.value.trim()
          return [...picks[qi], ...(other ? [other] : [])]
        })
        ask.answers = answers
        send({ type: 'doodle_answer', id, answers })
        renderThreadOnly()
        return
      }
      case 'tool-toggle': if (S.openTools.has(id)) S.openTools.delete(id); else S.openTools.add(id); renderThreadOnly(); return
      case 'reason-toggle': {
        const body = root.querySelector(`[data-rb="${CSS.escape(id)}"]`)
        if (body) { S.openReasoning.delete(id); S.closedReasoning.add(id) }
        else { S.openReasoning.add(id); S.closedReasoning.delete(id) }
        renderThreadOnly()
        return
      }
      case 'copy-msg': { const m = S.session?.messages.find(x => x.id === id); if (m) await copy(m.text); return }
      case 'msg-delete': if (S.session) send({ type: 'message_delete', sessionId: S.session.id, messageId: id }); return
      case 'msg-edit': {
        const m = S.session?.messages.find(x => x.id === id)
        if (!m || S.running) return
        S.editingMsg = { id, text: m.text }
        render()
        const ta = root.querySelector('[data-role="msg-edit"]') as HTMLTextAreaElement | null
        if (ta) { autosize(ta); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length) }
        return
      }
      case 'msg-edit-cancel': S.editingMsg = null; render(); return
      case 'plan-toggle': {
        if (S.running) { toast('Wait for Doodle to finish first.', true); return }
        if (!S.session) { S.planNext = !S.planNext; render(); return }
        const next = S.session.mode === 'plan' ? 'build' : 'plan'
        S.session.mode = next
        send({ type: 'session_mode', id: S.session.id, mode: next })
        render()
        return
      }
      case 'build-plan': {
        if (!S.session || S.running) return
        S.session.mode = 'build'
        send({ type: 'session_mode', id: S.session.id, mode: 'build' })
        S.composer.text = 'Go ahead and build the plan.'
        doSend()
        return
      }
      case 'msg-edit-save': saveMsgEdit(); return
      case 'ring-compact':
        if (!S.session || S.running || S.compacting) return
        S.compacting = true
        send({ type: 'compact_now', id: S.session.id })
        render()
        return
    }
  })

  let pendingOpenEntry = false

  function liveCounts(target: string, value: string) {
    const p = S.project
    if (!p) return
    const t = root.querySelector(`[data-tok-for="${CSS.escape(target)}"]`)
    if (t) { const n = estTokens(value); t.textContent = n ? `~${fmtTok(n)}` : '' }
    const total = root.querySelector('[data-role="total-tok"]')
    if (total) {
      const c = compileProjectCard(p, ac(p), S.formats)
      const n = COMPILED_LABELS.reduce((k, [key]) => k + estTokens(compiledValue(c, key)), 0)
      const budget = S.settings?.tokenBudget
      total.textContent = `~${fmtTok(n)} tokens${budget ? ` / ${fmtTok(budget)}` : ''}`
    }
    const rl = /^rel:([^:]+):label$/.exec(target)
    if (rl) { const el = root.querySelector(`[data-lbl="${CSS.escape(rl[1])}"]`); if (el) el.textContent = value.length > 22 ? value.slice(0, 21) + '…' : value || 'related' }
    const nn = /^node:([^:]+):name$/.exec(target)
    if (nn) { const el = root.querySelector(`[data-nm="${CSS.escape(nn[1])}"]`); if (el) el.textContent = value.length > 16 ? value.slice(0, 15) + '…' : value }
    if (/^lorebook:[^:]+:name$/.test(target)) {
      const pill = root.querySelector(`.ls-cpill.on .ls-cpill-name`)
      if (pill && S.project) { const b = ab(S.project); pill.textContent = bookDisplayName(S.project, b) }
    }
    if (/^card:[^:]+:name$/.test(target)) {
      const pill = root.querySelector(`.ls-cpill.on .ls-cpill-name`)
      if (pill) pill.textContent = value.trim() || 'Unnamed card'
      const nameEl = root.querySelector('.ls-projname')
      if (nameEl) nameEl.textContent = p.name
    }
  }

  root.addEventListener('input', e => {
    const el = e.target as HTMLInputElement | HTMLTextAreaElement
    const target = el.dataset.target
    if (target) {
      editText(target, el.value)
      if (el instanceof HTMLTextAreaElement) autosize(el)
      liveCounts(target, el.value)
      return
    }
    const role = el.dataset.role
    if (role === 'composer') { S.composer.text = el.value; autosize(el as HTMLTextAreaElement); return }
    if (role === 'msg-edit') { if (S.editingMsg) S.editingMsg.text = el.value; autosize(el as HTMLTextAreaElement); return }
    if (role === 'proposal-edit') { S.editingProposal.set(el.dataset.id!, el.value); autosize(el as HTMLTextAreaElement); return }
    if (role === 'hsearch') {
      S.hSearch = el.value
      clearTimeout(pickerTimer)
      pickerTimer = setTimeout(render, 250)
      return
    }
    if (role === 'picker-search') {
      const o = S.overlay
      if (o?.kind !== 'picker') return
      o.search = el.value
      clearTimeout(pickerTimer)
      pickerTimer = setTimeout(() => { o.results = null; render(); loadPicker() }, 300)
    }
  })

  root.addEventListener('change', e => {
    const el = e.target as HTMLInputElement | HTMLSelectElement
    const kind = el.dataset.change
    if (!kind) return
    const p = S.project
    const o = S.overlay
    switch (kind) {
      case 'format': {
        const f = S.formats.find(x => x.id === el.value)
        const card = p ? cardById(p, el.dataset.card) ?? ac(p) : null
        if (f && card) op({ kind: 'set_format', cardId: card.id, formatId: f.id, addMissing: card.sections.every(s => !s.body.trim()) })
        return
      }
      case 'show-resolved': S.showResolved = (el as HTMLInputElement).checked; render(); return
      case 'lore-link': op({ kind: 'lore_opt', key: 'linkToCharacter', value: (el as HTMLInputElement).checked, bookId: el.dataset.book ?? null }); return
      case 'entry-book': if (el.value) op({ kind: 'entry_to_book', id: el.dataset.id, bookId: el.value }); return
      case 'entry-opt': {
        const v = el instanceof HTMLInputElement && el.type === 'checkbox' ? el.checked : Number(el.value)
        op({ kind: 'entry_opt', id: el.dataset.id, key: el.dataset.key, value: v })
        return
      }
      case 'session': {
        flushEdits()
        if (!el.value) { S.session = null; render(); return }
        send({ type: 'session_open', id: el.value })
        return
      }
      case 'picker-lore': if (o?.kind === 'picker') o.withLore = (el as HTMLInputElement).checked; return
      case 'pin-only': if (o?.kind === 'pin') { o.onlyCard = (el as HTMLInputElement).checked; o.results = null; render(); loadChats() } return
      case 'apply-field': if (o?.kind === 'apply') { const c = o.cards.get(el.dataset.card!); const k = el.dataset.key!; if (c) (el as HTMLInputElement).checked ? c.fields.add(k) : c.fields.delete(k) } return
      case 'apply-card': if (o?.kind === 'apply') { const c = o.cards.get(el.dataset.card!); if (c) { c.on = (el as HTMLInputElement).checked; render() } } return
      case 'apply-book': if (o?.kind === 'apply') { const k = el.dataset.book!; (el as HTMLInputElement).checked ? o.books.add(k) : o.books.delete(k); render() } return
      case 'apply-avatar': if (o?.kind === 'apply') { const c = o.cards.get(el.dataset.card!); if (c) c.avatar = (el as HTMLInputElement).checked } return
      case 'rel-output': op({ kind: 'rel_output', output: el.value }); return
      case 'rel-recip-draft': S.relDraft.reciprocal = (el as HTMLInputElement).checked; return
      case 'rel-from': S.relDraft.from = el.value; return
      case 'rel-to': S.relDraft.to = el.value; return
      case 'apply-delremote': if (o?.kind === 'apply') { const k = el.dataset.id!; (el as HTMLInputElement).checked ? o.deleteRemote.add(k) : o.deleteRemote.delete(k) } return
    }
  })

  root.addEventListener('keydown', e => {
    const el = e.target as HTMLElement
    if (el.dataset?.role === 'rename' && e.key === 'Escape') { e.preventDefault(); S.renaming = null; render(); return }
    if (el.dataset?.role === 'msg-edit' && e.key === 'Escape') { e.preventDefault(); S.editingMsg = null; render(); return }
    if (e.key === 'Escape') {
      if (S.menu) { S.menu = null; render(); return }
      if (S.overlay) { S.overlay = null; render(); return }
      if (S.expanded) { setExpanded(false); return }
    }
    if (el.dataset?.role === 'composer' && e.key === 'Enter' && !e.isComposing) {
      const mod = e.ctrlKey || e.metaKey
      if (mod || (!e.shiftKey && !e.altKey && enterSends())) { e.preventDefault(); doSend() }
      return
    }
    if (el.dataset?.role === 'msg-edit') {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); S.editingMsg = null; render(); return }
      if (e.key === 'Enter' && !e.isComposing && (e.ctrlKey || e.metaKey || (!e.shiftKey && enterSends()))) { e.preventDefault(); saveMsgEdit(); return }
    }
    if (el.dataset?.role === 'comment-draft' && e.key === 'Enter') { e.preventDefault(); (root.querySelector('[data-act="comment-save"]') as HTMLElement)?.click(); return }
    if (el.dataset?.role === 'comment-reply' && e.key === 'Enter') {
      e.preventDefault()
      const v = (el as HTMLInputElement).value.trim()
      if (v && S.project) send({ type: 'comment_reply', projectId: S.project.id, id: el.dataset.id, text: v })
      return
    }
    if (el.dataset?.role === 'picker-search' && e.key === 'Enter') e.preventDefault()
    if (el.dataset?.role === 'rename' && e.key === 'Enter') { e.preventDefault(); saveRename(); return }
    if (el.dataset?.role === 'rename' && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); S.renaming = null; render(); return }
  })

  root.addEventListener('focusout', e => {
    const el = e.target as HTMLElement
    const target = el.dataset?.target
    if (target && pend.has(target)) sendEdit(target)
  })

  // ---------- fullscreen ----------
  function setExpanded(next: boolean) {
    if (S.expanded === next) return
    S.expanded = next
    if (next) document.body.appendChild(root)
    else host.appendChild(root)
    render()
  }
  const onDocKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !S.expanded || root.contains(e.target as Node)) return
    if (S.overlay) { S.overlay = null; render(); return }
    setExpanded(false)
  }
  document.addEventListener('keydown', onDocKey)
  let resizeTimer: ReturnType<typeof setTimeout> | undefined
  const onResize = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (S.expanded) render() }, 150) }
  window.addEventListener('resize', onResize)

  // ---------- messages from the backend ----------
  const unsub = ctx.onBackendMessage((msg: any) => {
    if (msg?.requestId && waiting.has(msg.requestId)) {
      const cb = waiting.get(msg.requestId)!
      waiting.delete(msg.requestId)
      cb(msg)
      return
    }
    switch (msg?.type) {
      case 'init': {
        S.ready = true
        S.version = msg.version
        S.settings = msg.settings
        S.defaults = msg.defaults
        S.formats = msg.formats
        S.projects = msg.projects
        S.sessions = msg.sessions
        S.connections = msg.connections
        S.missing = msg.missing ?? []
        const last = msg.ui?.lastProjectId
        if (last && S.projects.some(p => p.id === last)) send({ type: 'project_open', id: last })
        else if (S.projects[0]) send({ type: 'project_open', id: S.projects[0].id })
        render()
        return
      }
      case 'lists':
        S.projects = msg.projects
        S.sessions = msg.sessions
        render()
        return
      case 'project': {
        const incoming: Project = msg.project
        const switched = S.project?.id !== incoming.id
        if (!switched) for (const [target, e] of pend) if (e.projectId === incoming.id) writeTarget(incoming, target, e.value)
        for (const id of [...S.editingProposal.keys()]) if (!incoming.proposals.some(x => x.id === id)) S.editingProposal.delete(id)
        if (pendingOpenEntry && S.project && allEntries(incoming).length > allEntries(S.project).length) {
          const added = allEntries(incoming).find(e => !findEntry(S.project!, e.id))
          if (added) S.openEntries.add(added.id)
          pendingOpenEntry = false
        }
        S.project = incoming
        if (pendingFocus && cardById(incoming, pendingFocus)) { S.activeCardId = pendingFocus; pendingFocus = null }
        else if (switched || !cardById(incoming, S.activeCardId)) { S.activeCardId = incoming.cards[0]?.id ?? null; S.outCardId = null }
        if (S.relSel && !incoming.cards.some(c => c.id === S.relSel) && !incoming.rel.nodes.some(n => n.id === S.relSel)) S.relSel = null
        if (msg.history) S.history = msg.history
        if (switched) {
          S.openChanges.clear()
          S.commentDraft = null
          send({ type: 'save_ui', lastProjectId: incoming.id, lastSessionId: null })
          const sid = incoming.defaultSessionId
          if (sid && (!S.session || !incoming.sessionIds.includes(S.session.id))) send({ type: 'session_open', id: sid })
          else if (!sid) S.session = null
        }
        render()
        return
      }
      case 'history':
        if (S.project?.id === msg.projectId) {
          S.history = msg.history
          if (S.tab === 'history') render()
        }
        return
      case 'session':
        S.compacting = false
        if (S.editingMsg && !msg.session?.messages?.some((x: DoodleMessage) => x.id === S.editingMsg!.id)) S.editingMsg = null
        S.session = msg.session
        S.running = !!msg.running
        render()
        return
      case 'doodle_progress': {
        if (!S.session || S.session.id !== msg.sessionId) return
        const m: DoodleMessage = msg.message
        const i = S.session.messages.findIndex(x => x.id === m.id)
        if (i >= 0) S.session.messages[i] = m
        else S.session.messages.push(m)
        S.running = true
        renderThreadOnly()
        return
      }
      case 'doodle_done':
        if (S.session && S.session.id === msg.session.id) {
          S.session = msg.session
          S.running = false
          S.approvals = S.approvals.filter(a => a.sessionId !== msg.session.id)
          render()
        }
        return
      case 'doodle_approval':
        S.approvals.push({ id: msg.id, sessionId: msg.sessionId, tool: msg.tool, summary: msg.summary })
        render()
        return
      case 'doodle_approval_closed':
        S.approvals = S.approvals.filter(a => a.id !== msg.id)
        render()
        return
      case 'focus_book':
        if (S.project?.id === msg.projectId) { S.activeBookId = msg.bookId; if (S.tab !== 'doodle') S.tab = 'lore'; render() }
        return
      case 'focus_card':
        if (S.project && S.project.id === msg.projectId && cardById(S.project, msg.cardId)) { S.activeCardId = msg.cardId; S.outCardId = msg.cardId; if (S.tab !== 'doodle') S.tab = 'sheet'; render() }
        else pendingFocus = msg.cardId
        return
      case 'open_apply':
        if (S.project?.id !== msg.projectId) return
        S.overlay = { kind: 'apply', preview: null, busy: false, cards: new Map(), books: new Set(), deleteRemote: new Set(), note: msg.note || '' }
        render()
        send({ type: 'apply_preview', projectId: msg.projectId })
        return
      case 'apply_preview': {
        const o = S.overlay
        if (o?.kind !== 'apply') return
        o.preview = msg.preview
        o.cards = new Map(msg.preview.cards.map((c: any) => [c.cardId, {
          on: c.fields.some((f: any) => f.changed) || (c.avatar && c.target.kind === 'create'),
          fields: new Set<string>(c.fields.filter((f: any) => f.changed && !f.clears).map((f: any) => f.key)),
          avatar: c.avatar,
        }]))
        o.books = new Set((msg.preview.books ?? []).filter((b: any) => b.entries.length).map((b: any) => b.bookId))
        render()
        return
      }
      case 'applied':
        toast(`Applied: ${msg.summary}`)
        if (S.overlay?.kind === 'apply') S.overlay = null
        render()
        return
      case 'download': download(msg.name, msg.mime, msg.text, msg.base64); return
      case 'settings': S.settings = msg.settings; render(); return
      case 'formats': S.formats = msg.formats; render(); return
      case 'storage_usage': S.storageUsed = msg.attachments; render(); return
      case 'prompt_preview': if (S.overlay?.kind === 'prompt') { S.overlay.text = msg.text; render() } return
      case 'toast': toast(msg.text); return
      case 'error':
        toast(msg.message, true)
        if (S.overlay?.kind === 'apply') { S.overlay.busy = false; render() }
        if (msg.requestType === 'doodle_send' || msg.requestType === 'message_edit') { S.running = false; render() }
        if (msg.requestType === 'compact_now' && S.compacting) { S.compacting = false; render() }
        return
    }
  })

  render()
  send({ type: 'init' })

  return () => {
    flushEdits()
    unsub()
    window.removeEventListener('resize', onResize)
    vv?.removeEventListener('resize', fitKeyboard)
    vv?.removeEventListener('scroll', fitKeyboard)
    document.removeEventListener('keydown', onDocKey)
    removeStyle()
    if (S.expanded) setExpanded(false)
    root.remove()
    host.classList.remove('ls-host')
    tab.destroy()
  }
}
