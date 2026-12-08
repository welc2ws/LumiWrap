import type { SpindleFrontendContext } from 'lumiverse-spindle-types'
import {
  CARD_TEXT_FIELDS,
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

type Tab = 'sheet' | 'lore' | 'output' | 'doodle' | 'history'
type Overlay =
  | { kind: 'projects' }
  | { kind: 'picker'; mode: 'edit' | 'new'; search: string; results: any[] | null; withLore: boolean; total: number }
  | { kind: 'books'; results: any[] | null }
  | { kind: 'pin'; results: any[] | null; chat: any | null; length: number | null; from: number; to: number; onlyCard: boolean }
  | { kind: 'apply'; preview: any | null; busy: boolean; fields: Set<string>; lore: boolean; avatar: boolean; deleteRemote: Set<string>; note: string }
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
  const root = tab.root as HTMLElement
  root.classList.add('ls')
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
    if (target === 'card:name') {
      const before = p.card.name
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
  const fmtOf = (p: Project) => S.formats.find(f => f.id === p.formatId)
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
    const threadAtBottom = !thread || thread.scrollHeight - thread.scrollTop - thread.clientHeight < 60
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
    root.querySelectorAll<HTMLTextAreaElement>('textarea.ls-text, .ls-cbox textarea, .ls-review textarea').forEach(autosize)
    restoreFocus(f)
    tab.setBadge(badgeCount() ? String(badgeCount()) : null)
  }

  function renderThreadOnly() {
    const lists = root.querySelectorAll('.ls-thread-list')
    if (!lists.length) { render(); return }
    lists.forEach(el => {
      const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 60
      el.innerHTML = threadHtml()
      if (atBottom) el.scrollTop = el.scrollHeight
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
    const sub = p ? (p.mode === 'edit' && p.characterName ? `editing ${p.characterName}` : 'new card') : ''
    const props = p?.proposals.length ?? 0
    const loreProps = p ? p.proposals.filter(x => x.target.startsWith('lore:')).length : 0
    const sheetProps = props - loreProps
    const openComments = p ? p.comments.filter(c => !c.resolved).length : 0
    const tabs: Array<[Tab, string, string, string]> = [
      ['sheet', 'Sheet', I.sheet, sheetProps ? `<span class="ls-badge">${sheetProps}</span>` : ''],
      ['lore', 'Lore', I.book, loreProps ? `<span class="ls-badge">${loreProps}</span>` : ''],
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
    if (S.tab === 'history') return historyTab(S.project)
    return sheetTab(S.project)
  }

  function noProject() {
    return `<div class="ls-doc" style="text-align:center;padding-top:50px">
      <div class="ls-logo" style="width:52px;height:52px;margin:0 auto 12px">${I.logo}</div>
      <h2 style="margin:0 0 6px">No project open</h2>
      <p class="ls-sub" style="margin:0 0 18px">A project holds one card, its lorebook, and its change history.</p>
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
  function sheetTab(p: Project) {
    const fmt = fmtOf(p)
    const authors = lastAuthors()
    const compiled = compileCard(p, fmt)
    const total = COMPILED_LABELS.reduce((n, [k]) => n + estTokens(compiledValue(compiled, k)), 0)
    const last = [...S.history].reverse().find(c => c.kind !== 'apply')
    const budget = S.settings?.tokenBudget
    const hints = new Map((fmt?.sections ?? []).map(s => [s.title.trim().toLowerCase(), s.hint]))
    const props = p.proposals.filter(x => !x.target.startsWith('lore:'))

    const avatarStyle = p.avatar ? `style="background-image:url('${p.avatar.replace(/'/g, '%27')}')"` : ''
    let html = `<div class="ls-toolbar">
        <select class="ls-select" data-change="format" title="Card format">${S.formats.filter(f => f.enabled || f.id === p.formatId).map(f => `<option value="${esc(f.id)}"${f.id === p.formatId ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select>
        <span class="ls-meta" title="Estimated tokens in the finished card" data-role="total-tok">~${fmtTok(total)} tokens${budget ? ` / ${fmtTok(budget)}` : ''}</span>
        <span class="ls-grow"></span>
        <button class="ls-btn small primary" data-act="open-apply" title="Save this card to your Lumiverse library">${I.apply}<span class="ls-lbl">Apply</span></button>
      </div>
      <div class="ls-doc">
      <div class="ls-cardhead">
        <button class="ls-avatar${p.avatar ? ' has' : ''}" data-act="pick-avatar" title="${p.avatar ? 'Change avatar' : 'Add an avatar image'}" ${avatarStyle}>${p.avatar ? '' : I.image}</button>
        <div class="ls-cardhead-main">
          <input class="ls-title" data-fkey="card:name" data-target="card:name" value="${esc(p.card.name)}" placeholder="Character name">
          <div class="ls-byline">
            ${p.mode === 'edit' && p.characterId
              ? `<span class="ls-meta">${I.link} Editing <b>${esc(p.characterName || p.card.name)}</b></span>
                 <button class="ls-link" data-act="open-picker" data-mode="edit">Change</button>
                 ${S.armed === 'unlink' ? `<button class="ls-link danger" data-act="unlink-character">Sure? Make it a new card</button>` : `<button class="ls-link" data-act="arm" data-arm="unlink">Make it new</button>`}`
              : `<span class="ls-meta">${I.plus} New card</span>
                 <button class="ls-link" data-act="open-picker" data-mode="edit">Load from library</button>`}
            ${p.avatar ? `<button class="ls-link" data-act="remove-avatar">Remove avatar</button>` : ''}
            ${last ? `<span class="ls-meta ${last.author}"><span class="ls-dot"></span>${last.author === 'doodle' ? 'Doodle' : last.author === 'you' ? 'You' : 'LumiSheet'} · ${timeAgo(last.ts)}</span>` : ''}
          </div>
        </div>
      </div>`
    if (props.length) {
      html += `<div class="ls-waiting"><span class="ls-doodlemark">${I.paw}</span><span class="ls-grow">Doodle has <b>${props.length}</b> suggestion${props.length === 1 ? '' : 's'} waiting in the fields below.</span>
        <button class="ls-btn small" data-act="jump-proposal">Show</button><button class="ls-btn small primary" data-act="proposal-keep-all" data-scope="sheet">Keep all</button></div>`
    }
    html += group('Description', `${fmt ? `<span class="ls-info" title="${esc(fmt.name)}: ${esc(fmt.doodleNote)}">?</span>` : ''}<span class="ls-seg"><button class="${p.descriptionMode === 'sections' ? 'on' : ''}" data-act="desc-mode" data-mode="sections">Sections</button><button class="${p.descriptionMode === 'raw' ? 'on' : ''}" data-act="desc-mode" data-mode="raw">Raw text</button></span>`)
    if (p.descriptionMode === 'raw') {
      html += textBlock(p, 'project:raw', { label: 'Description', placeholder: 'Paste or write the whole description here.', minRows: 6, tools: `<button class="ls-btn small ghost" data-act="split-raw" title="Split by its tags or headers">Sort into sections</button>` }, authors)
    } else {
      p.sections.forEach((s, i) => {
        const tools = `<button class="ls-icon" data-act="sec-up" data-id="${s.id}" title="Move up" ${i === 0 ? 'disabled' : ''}>${I.up}</button>
          <button class="ls-icon" data-act="sec-down" data-id="${s.id}" title="Move down" ${i === p.sections.length - 1 ? 'disabled' : ''}>${I.down}</button>
          ${armBtn('sec:' + s.id, I.trash, 'sec-remove', `data-id="${s.id}" title="Delete section"`, 'ls-icon')}`
        html += textBlock(p, `section:${s.id}:body`, { titleTarget: `section:${s.id}:title`, placeholder: hints.get(s.title.trim().toLowerCase()) || 'Write this section…', tools, blockId: `blk-${s.id}` }, authors)
      })
      html += `<button class="ls-add" data-act="sec-add">${I.plus} Add section</button>`
    }
    html += group('Greetings')
    html += textBlock(p, 'card:first_mes', { label: 'First message', placeholder: 'The opening message of the chat.', minRows: 4 }, authors)
    p.card.greetings.forEach((g, i) => {
      html += textBlock(p, `greeting:${g.id}`, { label: `Alternate greeting ${i + 1}`, minRows: 3, tools: armBtn('gr:' + g.id, I.trash, 'greeting-remove', `data-id="${g.id}" title="Delete greeting"`, 'ls-icon') }, authors)
    })
    html += `<button class="ls-add" data-act="greeting-add">${I.plus} Add alternate greeting</button>`
    html += group('Card details')
    html += `<details class="ls-details" ${p.card.personality || p.card.scenario || p.card.mes_example ? 'open' : ''}><summary>Personality, scenario and example dialogue</summary>
      ${textBlock(p, 'card:personality', { label: 'Personality summary', placeholder: 'A short summary. Many cards leave this empty and keep it in the description.' }, authors)}
      ${textBlock(p, 'card:scenario', { label: 'Scenario', placeholder: 'The situation the chat starts in.' }, authors)}
      ${textBlock(p, 'card:mes_example', { label: 'Example dialogue', placeholder: '<START>\n{{user}}: …\n{{char}}: …', minRows: 3 }, authors)}
    </details>
    <details class="ls-details"><summary>Tags, creator and advanced fields</summary>
      ${textBlock(p, 'card:tags', { label: 'Tags', placeholder: 'Comma-separated', minRows: 1 }, authors)}
      ${textBlock(p, 'card:creator', { label: 'Creator', minRows: 1 }, authors)}
      ${textBlock(p, 'card:character_version', { label: 'Version', minRows: 1 }, authors)}
      ${textBlock(p, 'card:creator_notes', { label: 'Creator notes', placeholder: 'Shown to people browsing the card. Not sent to the model.' }, authors)}
      ${textBlock(p, 'card:system_prompt', { label: 'System prompt', placeholder: 'Overrides the main prompt when allowed.' }, authors)}
      ${textBlock(p, 'card:post_history_instructions', { label: 'Post-history instructions', placeholder: 'Sent after the chat history.' }, authors)}
    </details>
    <p class="ls-sub" style="margin-top:20px"><label class="ls-check"><input type="checkbox" data-change="show-resolved" ${S.showResolved ? 'checked' : ''}> Show resolved comments</label></p>
    </div>`
    return html
  }

  // ---------- lore ----------
  function loreTab(p: Project) {
    const authors = lastAuthors()
    let html = `<div class="ls-toolbar">
        <button class="ls-btn small" data-act="open-books" title="Load a lorebook from your library">${I.folder}<span class="ls-lbl">Load</span></button>
        <label class="ls-check small" title="Attach this lorebook to the character when applying"><input type="checkbox" data-change="lore-link" ${p.lore.linkToCharacter ? 'checked' : ''}> Attach</label>
        <span class="ls-meta">${p.lore.entries.length} entr${p.lore.entries.length === 1 ? 'y' : 'ies'} · ~${fmtTok(p.lore.entries.reduce((n, e) => n + estTokens(e.content), 0))}</span>
        <span class="ls-grow"></span>
        <button class="ls-btn small primary" data-act="open-apply">${I.apply}<span class="ls-lbl">Apply</span></button>
      </div>
      <div class="ls-doc">
      <input class="ls-title" data-fkey="lorebook:name" data-target="lorebook:name" value="${esc(p.lore.name)}" placeholder="${esc((p.card.name || p.name) + ' lore')}">
      <div class="ls-byline">
        ${p.lore.worldBookId
          ? `<span class="ls-meta">${I.link} Synced with a library lorebook</span>${S.armed === 'detach' ? `<button class="ls-link danger" data-act="unlink-lorebook">Sure? Detach</button>` : `<button class="ls-link" data-act="arm" data-arm="detach">Detach</button>`}`
          : `<span class="ls-meta">${I.plus} A new lorebook is made when you apply</span>`}
      </div>`
    const props = p.proposals.filter(x => x.target.startsWith('lore:'))
    if (props.length) html += `<div class="ls-waiting"><span class="ls-doodlemark">${I.paw}</span><span class="ls-grow">Doodle has <b>${props.length}</b> lore suggestion${props.length === 1 ? '' : 's'} waiting.</span><button class="ls-btn small primary" data-act="proposal-keep-all" data-scope="lore">Keep all</button></div>`
    if (!p.lore.entries.length) html += `<div class="ls-callout">${I.book}<div>No entries yet. Entries load into the prompt when their keywords come up in chat, or always if you make them constant.</div></div>`
    p.lore.entries.forEach((e, i) => {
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
            <button class="ls-btn small ghost" data-act="entry-down" data-id="${e.id}" ${i === p.lore.entries.length - 1 ? 'disabled' : ''}>${I.down}</button>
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

  // ---------- output ----------
  function outputTab(p: Project) {
    const fmt = fmtOf(p)
    const c = compileCard(p, fmt)
    const blocks = COMPILED_LABELS.filter(([k]) => k !== 'name').map(([k, label]) => ({ k, label, text: compiledValue(c, k) })).filter(b => b.text.trim())
    const total = blocks.reduce((n, b) => n + estTokens(b.text), 0)
    const loreTok = p.lore.entries.reduce((n, e) => n + estTokens(e.content), 0)
    let html = `<div class="ls-toolbar">
        <button class="ls-btn small" data-act="copy-all">${I.copy}<span class="ls-lbl">Copy</span></button>
        <button class="ls-btn small" data-act="open-export">${I.download}<span class="ls-lbl">Export</span></button>
        <span class="ls-grow"></span>
        <button class="ls-btn small primary" data-act="open-apply">${I.apply}<span class="ls-lbl">Apply</span></button>
      </div>
      <div class="ls-doc">
      <h1 class="ls-title">${esc(c.name || p.name)}</h1>
      <div class="ls-byline">
        <span class="ls-meta">${esc(fmt?.name ?? p.formatId)}</span>
        <span class="ls-meta">~${fmtTok(total)} tokens${loreTok ? ` + ${fmtTok(loreTok)} lore` : ''}</span>
        <span class="ls-meta ${p.lastApplied ? 'you' : ''}">${p.lastApplied ? `<span class="ls-dot"></span>Applied ${timeAgo(p.lastApplied.at)}` : 'Not applied yet'}</span>
      </div>`
    if (p.proposals.length) html += `<div class="ls-callout warn">${I.paw}<div>${p.proposals.length} suggestion${p.proposals.length === 1 ? ' is' : 's are'} not kept yet. This page shows the text as it is now.</div></div>`
    const openC = p.comments.filter(x => !x.resolved && x.target.startsWith('out:'))
    if (blocks.length) html += `<div class="ls-outline">${blocks.map(b => `<button class="ls-pill" data-act="jump" data-id="out-${b.k}">${esc(b.label)}</button>`).join('')}${p.lore.entries.length ? `<button class="ls-pill" data-act="jump" data-id="out-lore">Lorebook</button>` : ''}</div>`
    else html += `<p class="ls-empty">Nothing written yet. The finished card appears here as you fill in the Sheet.</p>`
    for (const b of blocks) {
      const target = `out:${b.k}`
      html += `<div class="ls-oblock" id="out-${b.k}">
        <h2>${esc(b.label)} <span class="ls-tok">~${fmtTok(estTokens(b.text))}</span><span class="ls-grow"></span>
          <button class="ls-icon" data-act="comment" data-for="${target}" title="Comment">${I.comment}</button>
          <button class="ls-icon" data-act="copy-field" data-key="${b.k}" title="Copy">${I.copy}</button></h2>
        <div class="ls-otext${b.k === 'description' && fmt?.style === 'xml' ? ' mono' : ''}" data-quote-src="${target}">${esc(b.text)}</div>
        ${commentsFor(p, target)}
      </div>`
    }
    if (p.lore.entries.length) {
      html += `<div class="ls-oblock" id="out-lore"><h2>Lorebook${p.lore.name ? `: ${esc(p.lore.name)}` : ''} <span class="ls-tok">~${fmtTok(loreTok)}</span><span class="ls-grow"></span><button class="ls-icon" data-act="comment" data-for="out:lore" title="Comment">${I.comment}</button></h2>
        ${p.lore.entries.map(e => `<div class="ls-card"><h4>${esc(e.title || 'Untitled entry')} <span class="ls-status${e.constant ? ' const' : ''}">${e.disabled ? 'Off' : e.constant ? 'Always' : 'Keywords'}</span></h4>
          ${splitKeys(e.keys).length ? `<div class="ls-ekeys" style="padding:0 0 6px;margin:0">${splitKeys(e.keys).map(k => `<span class="ls-key">${esc(k)}</span>`).join('')}</div>` : ''}
          <div style="white-space:pre-wrap;font-size:13px">${esc(e.content) || '<span class="ls-empty">Empty</span>'}</div></div>`).join('')}
        ${commentsFor(p, 'out:lore')}</div>`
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
          <select class="ls-select ls-grow" data-change="session" title="Doodle chats">${sessionOptions()}</select>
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
        <div class="ls-chint"><span>${s ? `${fmtTok(s.tokensSpent)} tokens used${S.settings?.spendCapTokens ? ` of ${fmtTok(S.settings.spendCapTokens)}` : ''}` : ''}</span><span>Enter to send · Shift+Enter for a new line</span></div>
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
    return `<div class="ls-msg-actions"><button class="ls-icon xs" data-act="copy-msg" data-id="${m.id}" title="Copy">${I.copy}</button><button class="ls-icon xs" data-act="msg-delete" data-id="${m.id}" title="Delete message">${I.trash}</button></div>`
  }

  function userMsg(m: DoodleMessage) {
    return `<div class="ls-msg user">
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
    const reasonOpen = S.openReasoning.has(m.id) || (live && !m.text)
    return `<div class="ls-msg doodle">
      <div class="ls-msg-meta"><b>Doodle</b> · ${clockTime(m.ts)}${usage}</div>
      ${m.reasoning ? `<div class="ls-reasoning"><button class="ls-reasoning-toggle" data-act="reason-toggle" data-id="${m.id}"><span class="ls-caret${reasonOpen ? ' open' : ''}">${I.down}</span>Thinking</button>${reasonOpen ? `<div class="ls-reasoning-body">${esc(m.reasoning)}</div>` : ''}</div>` : ''}
      ${m.text ? `<div class="ls-dtext">${md(m.text)}</div>` : ''}
      ${toolCard(m)}
      ${askHtml}
      ${live && !(ask && !ask.answers) ? `<div class="ls-thinking"><span class="ls-thinking-word">${m.text || m.tools.length ? 'Doodle is working' : 'Doodle is thinking'}</span><span class="ls-thinking-dots"><span>.</span><span>.</span><span>.</span></span></div>` : ''}
      ${m.error ? `<div class="ls-err">${esc(m.error)}</div>` : ''}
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
      <div class="ls-list">${S.projects.length ? S.projects.map(p => `<div class="ls-litem${p.id === cur ? ' on' : ''}">
        <button class="ls-btn ghost ls-lmain" style="justify-content:flex-start;text-align:left;padding:0" data-act="open-project" data-id="${p.id}">
          <span style="display:flex;flex-direction:column;min-width:0"><span class="ls-lname">${esc(p.name)}</span>
          <span class="ls-sub">${p.mode === 'edit' ? `Editing ${esc(p.characterName)}` : 'New card'} · ${p.sectionCount} sections · ${p.entryCount} lore · ${timeAgo(p.updatedAt)}</span></span></button>
        <button class="ls-btn small ghost" data-act="rename-project" data-id="${p.id}" title="Rename">${I.edit}</button>
        <button class="ls-btn small ghost" data-act="dup-project" data-id="${p.id}" title="Duplicate">${I.copy}</button>
        ${armBtn('pdel:' + p.id, I.trash, 'delete-project', `data-id="${p.id}" title="Delete project"`, 'ls-btn small ghost')}
      </div>`).join('') : '<p class="ls-empty">No projects yet.</p>'}</div>`
  }

  function pickerOverlay(o: Extract<Overlay, { kind: 'picker' }>) {
    return `<input class="ls-input" data-fkey="picker-search" data-role="picker-search" placeholder="Search your characters…" value="${esc(o.search)}">
      ${o.mode === 'new' ? `<label class="ls-check" style="margin-top:8px"><input type="checkbox" data-change="picker-lore" ${o.withLore ? 'checked' : ''}> Also load its first attached lorebook</label>` : `<p class="ls-sub" style="margin:8px 0 0">The card's fields replace what's in this project's sheet. You can undo it from History.</p>`}
      ${o.results === null ? '<p class="ls-empty">Loading…</p>' : !o.results.length ? '<p class="ls-empty">No characters found.</p>' : `<div class="ls-picker">${o.results.map(c => {
        const url = c.avatar_url || characterAvatarUrl(c.id, c.image_id)
        return `<button class="ls-pick" data-act="pick-character" data-id="${c.id}"><img src="${esc(url)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span>${esc(c.name)}</span>${c.books ? `<span class="ls-sub">${I.book} ${c.books}</span>` : ''}</button>`
      }).join('')}</div>${o.total > o.results.length ? `<p class="ls-sub">Showing ${o.results.length} of ${o.total}. Search to narrow it down.</p>` : ''}`}`
  }

  function booksOverlay(o: Extract<Overlay, { kind: 'books' }>) {
    return `<p class="ls-sub" style="margin-top:0">Loading replaces this project's lore entries with the lorebook's. Apply then updates that lorebook. You can undo it from History.</p>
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
    const p = S.project
    return `${p?.characterId ? `<label class="ls-check" style="margin-bottom:10px"><input type="checkbox" data-change="pin-only" ${o.onlyCard ? 'checked' : ''}> Only chats with ${esc(p.characterName)}</label>` : ''}
      ${o.results === null ? '<p class="ls-empty">Loading…</p>' : !o.results.length ? '<p class="ls-empty">No chats found.</p>' :
      `<div class="ls-list">${o.results.map(c => `<button class="ls-litem" data-act="pin-pick" data-id="${c.id}"><span class="ls-lmain"><span class="ls-lname">${esc(c.name || 'Chat')}</span><span class="ls-sub">${esc(c.characterName)} · ${timeAgo(c.updated_at)}</span></span></button>`).join('')}</div>`}`
  }

  function applyOverlay(o: Extract<Overlay, { kind: 'apply' }>) {
    const pv = o.preview
    if (!pv) return '<p class="ls-empty">Checking your library…</p>'
    let html = ''
    if (o.note) html += `<div class="ls-callout warn">${I.paw}<div>${esc(o.note)}</div></div>`
    if (pv.missingCharacter) html += `<div class="ls-callout warn">The card this project was editing is gone from your library. Applying will create a new one.</div>`
    html += `<p>${pv.target.kind === 'update' ? `Updates <b>${esc(pv.target.name)}</b> in your library.` : `Creates a new character, <b>${esc(pv.target.name || 'Untitled')}</b>.`} Only ticked items are written.</p>`
    if (S.project?.proposals.length) html += `<div class="ls-callout warn">${I.paw}<div>${S.project.proposals.length} Doodle suggestion${S.project.proposals.length === 1 ? ' is' : 's are'} not kept yet and won't be applied.</div></div>`
    html += `<div class="ls-set"><h3>Card fields</h3>`
    const changed = pv.fields.filter((f: any) => f.changed)
    if (!changed.length) html += `<p class="ls-sub">No field differs from the library card.</p>`
    for (const f of pv.fields) {
      if (!f.changed) continue
      html += `<details class="ls-afield"><summary>
        <input type="checkbox" data-change="apply-field" data-key="${f.key}" ${o.fields.has(f.key) ? 'checked' : ''} onclick="event.stopPropagation()">
        <b class="ls-grow">${esc(f.label)}</b>
        ${f.clears ? '<span class="ls-tag warn">clears it</span>' : f.before ? '<span class="ls-tag chg">changed</span>' : '<span class="ls-tag new">new</span>'}</summary>
        <div class="ls-hdiff">${diffHtml(f.before, f.after)}</div></details>`
    }
    const same = pv.fields.filter((f: any) => !f.changed && f.before).length
    if (same) html += `<p class="ls-sub">${same} field${same === 1 ? '' : 's'} already match the library.</p>`
    html += `</div>`
    if (pv.avatar) html += `<div class="ls-set"><h3>Avatar</h3><label class="ls-check"><input type="checkbox" data-change="apply-avatar" ${o.avatar ? 'checked' : ''}> Set the avatar image</label></div>`
    if (pv.lore.entries.length || pv.lore.remoteOnly.length) {
      const counts = { create: 0, update: 0, same: 0 } as Record<string, number>
      for (const e of pv.lore.entries) counts[e.action]++
      html += `<div class="ls-set"><h3>Lorebook</h3>
        <label class="ls-check"><input type="checkbox" data-change="apply-lore" ${o.lore ? 'checked' : ''}> ${pv.lore.book ? `Update <b>${esc(pv.lore.book.name)}</b>` : `Create <b>${esc(pv.lore.bookName)}</b>`}${pv.lore.link ? ' and attach it to the character' : ''}</label>
        <p class="ls-sub">${counts.create} new · ${counts.update} changed · ${counts.same} unchanged</p>
        <div class="ls-list">${pv.lore.entries.filter((e: any) => e.action !== 'same').map((e: any) => `<div class="ls-row"><span class="ls-tag ${e.action === 'create' ? 'new' : 'chg'}">${e.action === 'create' ? 'new' : 'changed'}</span>${esc(e.title)}</div>`).join('')}</div>
        ${pv.lore.remoteOnly.length ? `<p class="ls-sub" style="margin-top:10px">These entries are in the library lorebook but not in this project. Tick any you want deleted:</p>
          ${pv.lore.remoteOnly.map((e: any) => `<label class="ls-check"><input type="checkbox" data-change="apply-delremote" data-id="${e.id}" ${o.deleteRemote.has(e.id) ? 'checked' : ''}> ${esc(e.title)}</label>`).join('')}` : ''}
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
    return `<div class="ls-list">
      <button class="ls-litem" data-act="export" data-kind="card_json">${I.download}<span class="ls-lmain"><span class="ls-lname">Character card (.json)</span><span class="ls-sub">Card V2 with the lorebook embedded. Imports into Lumiverse, SillyTavern and most frontends.</span></span></button>
      <button class="ls-litem" data-act="export" data-kind="card_png" ${p.avatar ? '' : 'disabled'}>${I.image}<span class="ls-lmain"><span class="ls-lname">Character card (.png)</span><span class="ls-sub">${p.avatar ? 'Your avatar with the card data inside.' : 'Needs a PNG avatar. Add one on the Sheet.'}</span></span></button>
      <button class="ls-litem" data-act="export" data-kind="lore_json" ${p.lore.entries.length ? '' : 'disabled'}>${I.book}<span class="ls-lmain"><span class="ls-lname">Lorebook (.json)</span><span class="ls-sub">World Info format, on its own.</span></span></button>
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

  function doSend() {
    const p = S.project
    if (!p || S.running) return
    const text = S.composer.text.trim()
    if (!text && !S.composer.files.length) return
    flushEdits()
    send({ type: 'doodle_send', projectId: p.id, sessionId: S.session?.id ?? null, text, attachments: S.composer.files.map(f => ({ name: f.name, mime: f.mime, data: f.data })) })
    S.composer = { text: '', files: [] }
    S.running = true
    render()
  }

  function op(o: Record<string, unknown>) {
    if (!S.project) return
    flushEdits()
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
    const res = await request('list_chats', o.onlyCard && S.project?.characterId ? { characterId: S.project.characterId } : {})
    if (S.overlay !== o) return
    o.results = res.data
    render()
  }

  let pickerTimer: ReturnType<typeof setTimeout> | undefined
  let armTimer: ReturnType<typeof setTimeout> | undefined

  root.addEventListener('click', async e => {
    const t = (e.target as HTMLElement).closest('[data-act]') as HTMLElement | null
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
      case 'tab': setTab(t.dataset.tab as Tab); return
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
      case 'rename-project': {
        const cur = S.projects.find(x => x.id === id)
        const name = window.prompt('Rename project', cur?.name ?? '')
        if (name !== null && name.trim()) send({ type: 'rename_project', id, name: name.trim() })
        return
      }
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
        send({ type: 'import_card_file', name: f.name, data: bytesToBase64(f.bytes) })
        S.overlay = null
        S.tab = 'sheet'
        S.session = null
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
        op({ kind: 'set_avatar', dataUrl: `data:${mime};base64,${bytesToBase64(f.bytes)}` })
        return
      }
      case 'remove-avatar': op({ kind: 'set_avatar', dataUrl: null }); return
      case 'unlink-character': S.armed = null; op({ kind: 'unlink_character' }); return
      case 'unlink-lorebook': S.armed = null; op({ kind: 'unlink_lorebook' }); return
      case 'open-books': {
        const o: Overlay = { kind: 'books', results: null }
        S.overlay = o
        render()
        const res = await request('list_world_books')
        if (S.overlay === o) { o.results = res.data; render() }
        return
      }
      case 'pick-book': op({ kind: 'load_world_book', worldBookId: id }); S.overlay = null; render(); return
      case 'desc-mode': op({ kind: 'description_mode', mode: t.dataset.mode }); return
      case 'split-raw': op({ kind: 'split_raw' }); return
      case 'sec-add': op({ kind: 'add_section', title: 'New section' }); return
      case 'sec-up': op({ kind: 'move_section', id, to: p.sections.findIndex(s => s.id === id) - 1 }); return
      case 'sec-down': op({ kind: 'move_section', id, to: p.sections.findIndex(s => s.id === id) + 1 }); return
      case 'sec-remove': S.armed = null; op({ kind: 'remove_section', id }); return
      case 'greeting-add': op({ kind: 'add_greeting' }); return
      case 'greeting-remove': S.armed = null; op({ kind: 'remove_greeting', id }); return
      case 'entry-toggle':
        if (S.openEntries.has(id)) S.openEntries.delete(id)
        else S.openEntries.add(id)
        render()
        return
      case 'entry-add': S.menu = null; pendingOpenEntry = true; op({ kind: 'add_entry', template: t.dataset.template, title: '' }); return
      case 'entry-up': op({ kind: 'move_entry', id, to: p.lore.entries.findIndex(x => x.id === id) - 1 }); return
      case 'entry-down': op({ kind: 'move_entry', id, to: p.lore.entries.findIndex(x => x.id === id) + 1 }); return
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
        const pr = p.proposals.find(x => !x.target.startsWith('lore:'))
        const el = pr && root.querySelector(`[data-block="${CSS.escape(pr.target)}"]`)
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
        const c = compileCard(p, fmtOf(p))
        await copy(COMPILED_LABELS.filter(([k]) => compiledValue(c, k).trim()).map(([k, l]) => `## ${l}\n\n${compiledValue(c, k)}`).join('\n\n'))
        return
      }
      case 'copy-field': await copy(compiledValue(compileCard(p, fmtOf(p)), t.dataset.key as any)); return
      case 'open-export': S.overlay = { kind: 'export' }; render(); return
      case 'export': send({ type: 'export', projectId: p.id, kind: t.dataset.kind }); return
      case 'open-apply':
        flushEdits()
        S.overlay = { kind: 'apply', preview: null, busy: false, fields: new Set(), lore: true, avatar: true, deleteRemote: new Set(), note: '' }
        render()
        setTimeout(() => send({ type: 'apply_preview', projectId: p.id }), 80)
        return
      case 'apply-commit': {
        const o = S.overlay
        if (!o || o.kind !== 'apply' || !o.preview) return
        o.busy = true
        render()
        send({ type: 'apply_commit', projectId: p.id, fields: [...o.fields], lore: o.lore, avatar: o.avatar, deleteRemote: [...o.deleteRemote] })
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
        const s = S.session
        if (!s) return
        const title = window.prompt('Rename this chat', s.title)
        if (title !== null) send({ type: 'session_rename', id: s.id, title })
        render()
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
      case 'compact-now': S.menu = null; if (S.session) send({ type: 'compact_now', id: S.session.id }); render(); return
      case 'clear-summary': S.menu = null; if (S.session) send({ type: 'session_clear_summary', id: S.session.id }); return
      case 'unpin': if (S.session) send({ type: 'session_pin_chat', id: S.session.id, chatId: null }); return
      case 'open-pin': {
        S.menu = null
        if (!S.session) { toast('Send Doodle a message first, then pin a chat to that conversation.', true); render(); return }
        S.overlay = { kind: 'pin', results: null, chat: null, length: null, from: 0, to: 0, onlyCard: !!p.characterId }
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
      case 'reason-toggle': if (S.openReasoning.has(id)) S.openReasoning.delete(id); else S.openReasoning.add(id); renderThreadOnly(); return
      case 'copy-msg': { const m = S.session?.messages.find(x => x.id === id); if (m) await copy(m.text); return }
      case 'msg-delete': if (S.session) send({ type: 'message_delete', sessionId: S.session.id, messageId: id }); return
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
      const c = compileCard(p, fmtOf(p))
      const n = COMPILED_LABELS.reduce((k, [key]) => k + estTokens(compiledValue(c, key)), 0)
      const budget = S.settings?.tokenBudget
      total.textContent = `~${fmtTok(n)} tokens${budget ? ` / ${fmtTok(budget)}` : ''}`
    }
    if (target === 'card:name') {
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
        if (f) op({ kind: 'set_format', formatId: f.id, addMissing: !!p && p.sections.every(s => !s.body.trim()) })
        return
      }
      case 'show-resolved': S.showResolved = (el as HTMLInputElement).checked; render(); return
      case 'lore-link': op({ kind: 'lore_opt', key: 'linkToCharacter', value: (el as HTMLInputElement).checked }); return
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
      case 'apply-field': if (o?.kind === 'apply') { const k = el.dataset.key!; (el as HTMLInputElement).checked ? o.fields.add(k) : o.fields.delete(k) } return
      case 'apply-lore': if (o?.kind === 'apply') o.lore = (el as HTMLInputElement).checked; return
      case 'apply-avatar': if (o?.kind === 'apply') o.avatar = (el as HTMLInputElement).checked; return
      case 'apply-delremote': if (o?.kind === 'apply') { const k = el.dataset.id!; (el as HTMLInputElement).checked ? o.deleteRemote.add(k) : o.deleteRemote.delete(k) } return
    }
  })

  root.addEventListener('keydown', e => {
    const el = e.target as HTMLElement
    if (e.key === 'Escape') {
      if (S.menu) { S.menu = null; render(); return }
      if (S.overlay) { S.overlay = null; render(); return }
      if (S.expanded) { setExpanded(false); return }
    }
    if (el.dataset?.role === 'composer' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); doSend(); return }
    if (el.dataset?.role === 'comment-draft' && e.key === 'Enter') { e.preventDefault(); (root.querySelector('[data-act="comment-save"]') as HTMLElement)?.click(); return }
    if (el.dataset?.role === 'comment-reply' && e.key === 'Enter') {
      e.preventDefault()
      const v = (el as HTMLInputElement).value.trim()
      if (v && S.project) send({ type: 'comment_reply', projectId: S.project.id, id: el.dataset.id, text: v })
      return
    }
    if (el.dataset?.role === 'picker-search' && e.key === 'Enter') e.preventDefault()
  })

  root.addEventListener('focusout', e => {
    const el = e.target as HTMLElement
    const target = el.dataset?.target
    if (target && pend.has(target)) sendEdit(target)
  })

  // ---------- fullscreen ----------
  let homeParent: Node | null = null
  let homeNext: Node | null = null
  function setExpanded(next: boolean) {
    if (S.expanded === next) return
    S.expanded = next
    if (next) { homeParent = root.parentNode; homeNext = root.nextSibling; document.body.appendChild(root) }
    else if (homeParent) {
      if (homeNext && homeNext.parentNode === homeParent) homeParent.insertBefore(root, homeNext)
      else homeParent.appendChild(root)
      homeParent = null
      homeNext = null
    }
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
        if (pendingOpenEntry && S.project && incoming.lore.entries.length > S.project.lore.entries.length) {
          const added = incoming.lore.entries.find(e => !S.project!.lore.entries.some(x => x.id === e.id))
          if (added) S.openEntries.add(added.id)
          pendingOpenEntry = false
        }
        S.project = incoming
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
      case 'open_apply':
        if (S.project?.id !== msg.projectId) return
        S.overlay = { kind: 'apply', preview: null, busy: false, fields: new Set(), lore: true, avatar: true, deleteRemote: new Set(), note: msg.note || '' }
        render()
        send({ type: 'apply_preview', projectId: msg.projectId })
        return
      case 'apply_preview': {
        const o = S.overlay
        if (o?.kind !== 'apply') return
        o.preview = msg.preview
        o.fields = new Set(msg.preview.fields.filter((f: any) => f.changed && !f.clears).map((f: any) => f.key))
        o.lore = msg.preview.lore.entries.length > 0
        o.avatar = msg.preview.avatar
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
        if (msg.requestType === 'doodle_send') { S.running = false; render() }
        return
    }
  })

  render()
  send({ type: 'init' })

  return () => {
    flushEdits()
    unsub()
    window.removeEventListener('resize', onResize)
    document.removeEventListener('keydown', onDocKey)
    removeStyle()
    if (S.expanded) setExpanded(false)
    root.innerHTML = ''
    root.classList.remove('ls')
    tab.destroy()
  }
}
