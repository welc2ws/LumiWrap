// src/shared.ts
var SAMPLER_DEFS = [
  { key: "temperature", label: "Temperature", wire: "temperature", type: "float", min: 0, max: 2, step: 0.01, hint: 1 },
  { key: "maxTokens", label: "Max response", wire: "max_tokens", type: "int", min: 1, max: 128000, step: 1, hint: 8192 },
  { key: "contextSize", label: "Context size", wire: "max_context_length", type: "int", min: 1, max: 2000000, step: 1, hint: 128000 },
  { key: "topP", label: "Top P", wire: "top_p", type: "float", min: 0, max: 1, step: 0.01, hint: 0.95 },
  { key: "minP", label: "Min P", wire: "min_p", type: "float", min: 0, max: 1, step: 0.01, hint: 0 },
  { key: "topK", label: "Top K", wire: "top_k", type: "int", min: 0, max: 500, step: 1, hint: 0 },
  { key: "frequencyPenalty", label: "Frequency penalty", wire: "frequency_penalty", type: "float", min: 0, max: 2, step: 0.01, hint: 0 },
  { key: "presencePenalty", label: "Presence penalty", wire: "presence_penalty", type: "float", min: 0, max: 2, step: 0.01, hint: 0 },
  { key: "repetitionPenalty", label: "Repetition penalty", wire: "repetition_penalty", type: "float", min: 0, max: 2, step: 0.01, hint: 0 }
];
function slugTag(s) {
  return s.trim().replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase() || "section";
}
function compileDescription(p, format, extra = []) {
  if (p.descriptionMode === "raw") {
    const raw = p.rawDescription.trim();
    const add = extra.filter((s) => s.body.trim()).map((s) => `${s.title}:
${s.body.trim()}`).join(`

`);
    return [raw, add].filter(Boolean).join(`

`);
  }
  const style = format?.style ?? "markdown";
  const name = p.card.name.trim();
  const filled = [...p.sections, ...extra].filter((s) => s.body.trim());
  if (!filled.length)
    return "";
  let parts;
  if (style === "xml") {
    const base = name ? name.replace(/\s+/g, "") : "character";
    parts = filled.map((s) => {
      const tag = `${base}_${slugTag(s.title)}`;
      return `<${tag}>
${s.body.trim()}
</${tag}>`;
    });
    const body = parts.join(`

`);
    return format?.wrapInName ? `<${base}>
${body}
</${base}>` : body;
  }
  if (style === "markdown")
    parts = filled.map((s) => `## ${s.title.trim() || "Untitled"}
${s.body.trim()}`);
  else if (style === "brackets")
    parts = filled.map((s) => `[${s.title.trim() || "Untitled"}: ${s.body.trim().replace(/\s*\n+\s*/g, "; ")}]`);
  else
    parts = filled.map((s) => s.body.trim());
  const body = parts.join(`

`);
  if (format?.wrapInName && name)
    return style === "markdown" ? `# ${name}

${body}` : body;
  return body;
}
var LORE_TEMPLATES = [
  { id: "blank", label: "Blank", skeleton: "" },
  { id: "character", label: "Character", skeleton: `Who they are:
What they want:
How they act around others:
How they talk:` },
  { id: "location", label: "Location", skeleton: `What it is:
What it feels like (sound, smell, light):
Who is usually here:
Ways in and out:` },
  { id: "item", label: "Item", skeleton: `What it is:
What it does:
Limits and costs:
Who wants it:` },
  { id: "faction", label: "Group", skeleton: `What they are:
What they want:
How they operate:
How they treat outsiders:` },
  { id: "event", label: "Event", skeleton: `What happened:
What people say happened:
What is different now because of it:` },
  { id: "concept", label: "Concept", skeleton: `What it is:
How it works:
Rules and limits:
What it looks like in a scene:` }
];
var LORE_POSITIONS = [
  [0, "Before character definitions"],
  [1, "After character definitions"],
  [2, "Before Author's Note"],
  [3, "After Author's Note"],
  [4, "At chat depth"],
  [5, "Before example messages"],
  [6, "After example messages"]
];
var SELECTIVE_LOGIC = [
  [0, "AND ANY"],
  [3, "AND ALL"],
  [2, "NOT ANY"],
  [1, "NOT ALL"]
];
function splitKeys(s) {
  return [...new Set(s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean))];
}
function allEntries(p) {
  return p.lorebooks.flatMap((b) => b.entries);
}
function findEntry(p, id) {
  for (const b of p.lorebooks) {
    const e = b.entries.find((x) => x.id === id);
    if (e)
      return [b, e];
  }
  return null;
}
function bookById(p, id) {
  return id ? p.lorebooks.find((b) => b.id === id) : undefined;
}
function bookDisplayName(p, b) {
  const i = p.lorebooks.indexOf(b);
  return b.name.trim() || (i <= 0 ? `${p.name} lore` : `Lorebook ${i + 1}`);
}
function cardDisplayName(c) {
  return c.card.name.trim() || c.characterName || "Unnamed card";
}
var CARD_TEXT_FIELDS = [
  ["name", "Name"],
  ["personality", "Personality summary"],
  ["scenario", "Scenario"],
  ["first_mes", "First message"],
  ["mes_example", "Example dialogue"],
  ["creator_notes", "Creator notes"],
  ["system_prompt", "System prompt"],
  ["post_history_instructions", "Post-history instructions"],
  ["tags", "Tags"],
  ["creator", "Creator"],
  ["character_version", "Version"]
];
var LORE_TEXT_FIELDS = ["title", "keys", "secondary", "content"];
function findSection(p, id) {
  for (const c of p.cards) {
    const s = c.sections.find((x) => x.id === id);
    if (s)
      return [c, s];
  }
  return null;
}
function findGreeting(p, id) {
  for (const c of p.cards) {
    const g = c.card.greetings.find((x) => x.id === id);
    if (g)
      return [c, g];
  }
  return null;
}
function cardById(p, id) {
  return id ? p.cards.find((c) => c.id === id) : undefined;
}
function cardOfTarget(p, target) {
  const [kind, a, b] = target.split(":");
  if (kind === "section")
    return findSection(p, a)?.[0];
  if (kind === "greeting")
    return findGreeting(p, a)?.[0];
  if (kind === "card")
    return b === undefined ? p.cards[0] : cardById(p, a);
  if (kind === "raw")
    return cardById(p, a);
  if (kind === "project" && a === "raw")
    return p.cards[0];
  if (kind === "out" || kind === "cardsnap" || kind === "cardwhole" || kind === "carddoc" || kind === "cardavatar")
    return cardById(p, a);
  return;
}
function cardField(p, a, b) {
  return b === undefined ? [p.cards[0], a] : [cardById(p, a), b];
}
function readTarget(p, target) {
  const [kind, a, b] = target.split(":");
  if (kind === "section") {
    const hit = findSection(p, a);
    if (!hit)
      return null;
    return b === "title" ? hit[1].title : hit[1].body;
  }
  if (kind === "card") {
    const [c, f] = cardField(p, a, b);
    if (!c || !CARD_TEXT_FIELDS.some(([k]) => k === f))
      return null;
    return String(c.card[f] ?? "");
  }
  if (kind === "greeting")
    return findGreeting(p, a)?.[1].text ?? null;
  if (kind === "raw")
    return cardById(p, a)?.rawDescription ?? null;
  if (kind === "lore") {
    const e = findEntry(p, a)?.[1];
    if (!e || !LORE_TEXT_FIELDS.includes(b))
      return null;
    return e[b];
  }
  if (kind === "lorebook") {
    const book = b === undefined ? p.lorebooks[0] : bookById(p, a);
    return book ? book.name : null;
  }
  if (kind === "rel" && b === "label")
    return p.rel.links.find((x) => x.id === a)?.label ?? null;
  if (kind === "node" && b === "name")
    return p.rel.nodes.find((x) => x.id === a)?.name ?? null;
  if (kind === "node" && b === "note")
    return p.rel.nodes.find((x) => x.id === a)?.note ?? null;
  if (kind === "project") {
    if (a === "raw")
      return p.cards[0]?.rawDescription ?? null;
    if (a === "instructions")
      return p.instructions;
    if (a === "name")
      return p.name;
  }
  return null;
}
function writeTarget(p, target, value) {
  const [kind, a, b] = target.split(":");
  if (kind === "section") {
    const hit = findSection(p, a);
    if (!hit)
      return false;
    if (b === "title")
      hit[1].title = value;
    else
      hit[1].body = value;
    return true;
  }
  if (kind === "card") {
    const [c, f] = cardField(p, a, b);
    if (!c || !CARD_TEXT_FIELDS.some(([k]) => k === f))
      return false;
    c.card[f] = value;
    return true;
  }
  if (kind === "greeting") {
    const hit = findGreeting(p, a);
    if (!hit)
      return false;
    hit[1].text = value;
    return true;
  }
  if (kind === "raw") {
    const c = cardById(p, a);
    if (!c)
      return false;
    c.rawDescription = value;
    return true;
  }
  if (kind === "lore") {
    const e = findEntry(p, a)?.[1];
    if (!e || !LORE_TEXT_FIELDS.includes(b))
      return false;
    e[b] = value;
    return true;
  }
  if (kind === "lorebook") {
    const book = b === undefined ? p.lorebooks[0] : bookById(p, a);
    if (!book)
      return false;
    book.name = value;
    return true;
  }
  if (kind === "rel" && b === "label") {
    const l = p.rel.links.find((x) => x.id === a);
    if (!l)
      return false;
    l.label = value;
    return true;
  }
  if (kind === "node" && (b === "name" || b === "note")) {
    const n = p.rel.nodes.find((x) => x.id === a);
    if (!n)
      return false;
    n[b] = value;
    return true;
  }
  if (kind === "project") {
    if (a === "raw" && p.cards[0]) {
      p.cards[0].rawDescription = value;
      return true;
    }
    if (a === "instructions") {
      p.instructions = value;
      return true;
    }
    if (a === "name") {
      p.name = value || "Untitled project";
      return true;
    }
  }
  return false;
}
function nodeName(p, id) {
  if (!p)
    return "someone";
  const c = cardById(p, id);
  if (c)
    return cardDisplayName(c);
  return p.rel.nodes.find((n) => n.id === id)?.name || "someone";
}
function targetLabel(p, target) {
  const [kind, a, b] = target.split(":");
  const multi = !!p && p.cards.length > 1;
  const owner = p ? cardOfTarget(p, target) : undefined;
  const pre = multi && owner ? `${cardDisplayName(owner)}: ` : "";
  if (kind === "section") {
    const hit = p ? findSection(p, a) : null;
    const name = hit ? hit[1].title || "Untitled section" : "Removed section";
    if (b === "title")
      return `${pre}${name} (title)`;
    return b ? pre + name : `${pre}Section: ${name}`;
  }
  if (kind === "card") {
    const f = b === undefined ? a : b;
    return pre + (CARD_TEXT_FIELDS.find(([k]) => k === f)?.[1] ?? f);
  }
  if (kind === "greeting") {
    const hit = p ? findGreeting(p, a) : null;
    const i = hit ? hit[0].card.greetings.indexOf(hit[1]) : -1;
    return pre + (i >= 0 ? `Alternate greeting ${i + 1}` : "Alternate greeting");
  }
  if (kind === "raw")
    return `${pre}Description (raw)`;
  if (kind === "lore") {
    const e = p ? findEntry(p, a)?.[1] : undefined;
    const name = e ? e.title || "Untitled entry" : "Removed entry";
    if (!b)
      return `Lore entry: ${name}`;
    const f = b === "keys" ? "keywords" : b === "secondary" ? "secondary keywords" : b === "content" ? "" : b;
    return f ? `${name} (${f})` : name;
  }
  if (kind === "lorebook") {
    const book = p ? b === undefined ? p.lorebooks[0] : bookById(p, a) : undefined;
    return p && book && p.lorebooks.length > 1 ? `${bookDisplayName(p, book)} (name)` : "Lorebook name";
  }
  if (kind === "rel") {
    const l = p?.rel.links.find((x) => x.id === a);
    return l ? `Relationship ${nodeName(p, l.from)} ${l.reciprocal ? "↔" : "→"} ${nodeName(p, l.to)}` : "Relationship";
  }
  if (kind === "node")
    return `Person: ${p?.rel.nodes.find((x) => x.id === a)?.name || "removed"}`;
  if (kind === "project")
    return a === "raw" ? `${pre}Description (raw)` : a === "instructions" ? "Project instructions" : a === "name" ? "Project name" : "Project";
  if (kind === "lorefield")
    return "Lore entry setting";
  if (kind === "out") {
    if (a === "lore")
      return "Lorebook (output)";
    if (a === "rel")
      return "Relationships (output)";
    const c = p ? cardById(p, a) : undefined;
    const l = COMPILED_LABELS.find(([k]) => k === b)?.[1];
    return `${c && multi ? cardDisplayName(c) + ": " : ""}${l ?? "Output"} (output)`;
  }
  return target;
}
function relLinesFor(p, cardId) {
  const out = [];
  for (const l of p.rel.links) {
    const label = l.label.trim() || "related";
    if (l.from === cardId)
      out.push(`${nodeName(p, l.to)}: ${label}`);
    else if (l.to === cardId && l.reciprocal)
      out.push(`${nodeName(p, l.from)}: ${label}`);
  }
  return out;
}
function relText(p) {
  return p.rel.links.map((l) => `${nodeName(p, l.from)} ${l.reciprocal ? "↔" : "→"} ${nodeName(p, l.to)}: ${l.label.trim() || "related"}`).join(`
`);
}
function relSectionFor(p, cardId) {
  if (p.rel.output !== "cards")
    return [];
  const lines = relLinesFor(p, cardId);
  return lines.length ? [{ id: "rel", title: "Relationships", body: lines.map((l) => `- ${l}`).join(`
`) }] : [];
}
function compileCard(c, format, extra = []) {
  const f = c.card;
  return {
    name: f.name.trim(),
    description: compileDescription(c, format, extra),
    personality: f.personality.trim(),
    scenario: f.scenario.trim(),
    first_mes: f.first_mes.trim(),
    alternate_greetings: f.greetings.map((g) => g.text.trim()).filter(Boolean),
    mes_example: f.mes_example.trim(),
    creator_notes: f.creator_notes.trim(),
    system_prompt: f.system_prompt.trim(),
    post_history_instructions: f.post_history_instructions.trim(),
    tags: splitKeys(f.tags),
    creator: f.creator.trim(),
    character_version: f.character_version.trim()
  };
}
function compileProjectCard(p, c, formats) {
  const fmt = formats.find((f) => f.id === c.formatId);
  const extra = relSectionFor(p, c.id);
  const own = c.descriptionMode === "sections" && extra.length ? c.sections.findIndex((s) => s.title.trim().toLowerCase() === "relationships") : -1;
  if (own < 0)
    return compileCard(c, fmt, extra);
  const sections = c.sections.map((s, i) => i === own ? { ...s, body: [extra[0].body, s.body.trim()].filter(Boolean).join(`
`) } : s);
  return compileCard({ ...c, sections }, fmt);
}
var COMPILED_LABELS = [
  ["name", "Name"],
  ["description", "Description"],
  ["personality", "Personality summary"],
  ["scenario", "Scenario"],
  ["first_mes", "First message"],
  ["alternate_greetings", "Alternate greetings"],
  ["mes_example", "Example dialogue"],
  ["creator_notes", "Creator notes"],
  ["system_prompt", "System prompt"],
  ["post_history_instructions", "Post-history instructions"],
  ["tags", "Tags"],
  ["creator", "Creator"],
  ["character_version", "Version"]
];
function compiledValue(c, k) {
  const v = c[k];
  return Array.isArray(v) ? k === "tags" ? v.join(", ") : v.join(`

---

`) : v;
}
function estTokens(s) {
  if (!s)
    return 0;
  const words = (s.match(/\S+/g) || []).length;
  return Math.max(Math.round(s.length / 4), Math.round(words * 1.15));
}
function fmtTok(n) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
}
function suggestChip(p, target, budget) {
  const text = readTarget(p, target) ?? "";
  const label = targetLabel(p, target);
  const [kind, , field] = target.split(":");
  const trimmed = text.trim();
  if (kind === "lore" && field === "keys") {
    const e = findEntry(p, target.split(":")[1])?.[1];
    if (e && !trimmed && !e.constant)
      return { label: "Suggest keywords", draft: `Suggest trigger keywords for the "${e.title || "untitled"}" lore entry.`, quiet: true };
    return null;
  }
  if (kind === "card" && field === "first_mes" && !trimmed) {
    return { label: "Write a greeting", draft: "Draft a first message for this character.", quiet: true };
  }
  if (!trimmed) {
    if (kind === "section" || kind === "lore" || kind === "card" && field === "scenario")
      return { label: "Draft with Doodle", draft: `Draft the ${label} part.`, quiet: true };
    return null;
  }
  if (kind === "raw" && (/^#{1,4}\s/m.test(trimmed) || /<[A-Za-z0-9_]+>/.test(trimmed))) {
    return { label: "Sort into sections", draft: `Sort the raw description of ${label.split(":")[0] || "this card"} into sections for its format. Keep the wording.` };
  }
  const t = estTokens(trimmed);
  const limit = budget ? Math.max(150, Math.round(budget / 4)) : 450;
  if (t > limit)
    return { label: `Trim (${fmtTok(t)} tokens)`, draft: `Tighten the ${label} part. Keep every fact, cut repetition.` };
  const words = trimmed.split(/[,\n;]/).map((x) => x.trim()).filter(Boolean);
  if (kind === "section" && words.length >= 4 && words.every((w) => w.split(/\s+/).length <= 2)) {
    return { label: "Traits → behaviour", draft: `Turn the traits in ${label} into concrete behaviour: when X happens, they do Y.` };
  }
  return null;
}
function uid(prefix = "") {
  return prefix + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}
function characterAvatarUrl(id, imageId, size = "sm") {
  if (!id)
    return null;
  return imageId ? `/api/v1/images/${imageId}?size=${size}` : `/api/v1/characters/${id}/avatar?size=${size}`;
}

// src/ui/styles.ts
var STYLES = `
.ls{
  --ls-text:var(--lumiverse-text,#e8e6e3);
  --ls-muted:var(--lumiverse-text-muted,#a3a09a);
  --ls-dim:var(--lumiverse-text-dim,#7d7a75);
  --ls-bg:var(--lumiverse-bg,#1b1a19);
  --ls-raised:var(--lumiverse-bg-elevated,#242322);
  --ls-deep:var(--lumiverse-bg-dark,var(--lumiverse-bg-deep,#141312));
  --ls-hover:var(--lumiverse-bg-hover,rgba(255,255,255,.05));
  --ls-fill:var(--lumiverse-fill-subtle,rgba(255,255,255,.03));
  --ls-border:var(--lumiverse-border,rgba(255,255,255,.1));
  --ls-border-hover:var(--lumiverse-border-hover,rgba(255,255,255,.18));
  --ls-border-soft:var(--lumiverse-border-light,rgba(255,255,255,.06));
  --ls-primary:var(--lumiverse-primary,#8fb7ff);
  --ls-primary-text:var(--lumiverse-primary-text,var(--lumiverse-primary,#8fb7ff));
  --ls-primary-muted:var(--lumiverse-primary-muted,var(--lumiverse-primary,#8fb7ff));
  --ls-primary-soft:var(--lumiverse-primary-015,rgba(143,183,255,.15));
  --ls-danger:var(--lumiverse-danger,#e5736b);
  --ls-danger-soft:var(--lumiverse-danger-015,rgba(229,115,107,.15));
  --ls-success:var(--lumiverse-success,#7cc59a);
  --ls-success-soft:var(--lumiverse-success-015,rgba(124,197,154,.15));
  --ls-doodle:#f0a868;
  --ls-doodle-soft:rgba(240,168,104,.13);
  --ls-radius:var(--lumiverse-radius,10px);
  --ls-radius-sm:var(--lumiverse-radius-sm,6px);
  --ls-radius-lg:var(--lumiverse-radius-lg,14px);
  --ls-radius-xl:var(--lumiverse-radius-xl,18px);
  --ls-mono:var(--lumiverse-font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);
  --ls-fast:var(--lumiverse-transition-fast,.12s ease);
  position:relative;display:flex;flex-direction:column;height:100%;min-height:0;overflow:hidden;
  color:var(--ls-text);font-family:var(--lumiverse-font-family,inherit);font-size:13.5px;line-height:1.5;
  background:var(--ls-bg);container-type:inline-size;container-name:ls;
}
:has(> div > [data-spindle-extension-root].ls-host),:has(> [data-spindle-extension-root].ls-host){padding:0!important}
.ls-host{height:100%;min-height:0;display:flex;flex-direction:column}
.ls-host>.ls{flex:1}
.ls{padding-bottom:var(--ls-kb,0px)!important;box-sizing:border-box;transition:padding-bottom .15s ease}
.ls *{box-sizing:border-box}
:where(.ls) button{font:inherit;color:inherit;cursor:pointer}
:where(.ls) input,:where(.ls) textarea,:where(.ls) select{font:inherit;color:var(--ls-text)}
.ls input[type=checkbox]{accent-color:var(--ls-primary)}
.ls [hidden]{display:none!important}
.ls svg{flex:none}
.ls.expanded{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;max-width:none!important;max-height:none!important;transform:none!important;z-index:10000;box-shadow:0 0 0 1px var(--ls-border),0 24px 64px rgba(0,0,0,.45)}

/* ---------- header ---------- */
.ls-head{flex:none;background:var(--ls-raised);border-bottom:1px solid var(--ls-border);padding:8px 10px 0}
.ls-headrow{display:flex;align-items:center;gap:6px;min-width:0}
.ls-logo{display:grid;place-items:center;width:28px;height:28px;border-radius:8px;flex:none;color:var(--ls-primary);background:var(--ls-primary-soft)}
.ls-projbtn{flex:1;min-width:0;display:flex;align-items:center;gap:6px;background:none;border:1px solid transparent;border-radius:var(--ls-radius-sm);padding:4px 8px;text-align:left}
.ls-projbtn:hover{background:var(--ls-hover);border-color:var(--ls-border-soft)}
.ls-projname{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.ls-projsub{color:var(--ls-dim);font-size:11px;white-space:nowrap}
.ls-tabs{display:flex;gap:2px;margin:6px -10px 0;padding:0 6px;overflow-x:auto;scrollbar-width:none}
.ls-tabs::-webkit-scrollbar{display:none}
.ls-tab{display:inline-flex;align-items:center;gap:6px;padding:7px 10px 8px;border:0;background:none;color:var(--ls-muted);border-bottom:2px solid transparent;white-space:nowrap;font-size:12.5px;flex:none}
.ls-tab:hover{color:var(--ls-text)}
.ls-tab.on{color:var(--ls-text);border-bottom-color:var(--ls-primary);font-weight:600}
.ls-badge{min-width:17px;height:17px;padding:0 5px;border-radius:9px;background:var(--ls-doodle);color:#1d1208;font-size:10.5px;font-weight:700;display:inline-grid;place-items:center;font-style:normal}
.ls-badge.blue{background:var(--ls-primary);color:var(--lumiverse-primary-contrast,#0d1420)}

/* ---------- controls ---------- */
.ls-icon{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:var(--ls-radius-sm);background:none;border:1px solid transparent;color:var(--ls-muted);flex:none;padding:0}
.ls-icon:hover{background:var(--ls-hover);color:var(--ls-text)}
.ls-icon:disabled{opacity:.35;cursor:default}
.ls-icon.xs{width:24px;height:24px}
.ls-icon.xs svg{width:13px;height:13px}
.ls-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:5px 11px;border-radius:var(--ls-radius-sm);border:1px solid var(--ls-border);background:transparent;color:var(--ls-text);font-size:12px;white-space:nowrap;transition:background var(--ls-fast),border-color var(--ls-fast)}
.ls-btn:hover{background:var(--ls-hover);border-color:var(--ls-border-hover)}
.ls-btn:disabled{opacity:.4;cursor:default}
.ls-btn.primary{background:var(--ls-primary);border-color:var(--ls-primary);color:var(--lumiverse-primary-contrast,var(--ls-text));font-weight:600}
.ls-btn.primary:hover{background:var(--lumiverse-primary-hover,var(--ls-primary));filter:brightness(1.06)}
.ls-btn.ghost{border-color:transparent;color:var(--ls-muted)}
.ls-btn.ghost:hover{color:var(--ls-text);background:var(--ls-hover)}
.ls-btn.danger{color:var(--ls-danger)}
.ls-btn.danger.armed{background:var(--ls-danger);color:#fff;border-color:var(--ls-danger)}
.ls-btn.small{padding:4px 9px;font-size:11.5px}
.ls-icon.armed{color:#fff;background:var(--ls-danger);width:auto;padding:0 8px;font-size:11px}
.ls-link{border:0;background:none;padding:0;color:var(--ls-primary-text);font-size:12px}
.ls-link:hover{text-decoration:underline}
.ls-link.danger{color:var(--ls-danger)}
.ls-select{background:var(--ls-bg);border:1px solid var(--ls-border);color:var(--ls-text);border-radius:var(--ls-radius-sm);padding:5px 8px;font-size:12px;min-width:0;outline:none;transition:border-color var(--ls-fast)}
.ls-select:hover{border-color:var(--ls-border-hover)}
.ls-select:focus{border-color:var(--ls-primary-muted)}
.ls-input{width:100%;padding:7px 10px;border-radius:var(--ls-radius-sm);border:1px solid var(--ls-border);background:var(--ls-bg);outline:none}
.ls-input:focus{border-color:var(--ls-primary-muted);box-shadow:0 0 0 2px var(--ls-primary-soft)}
textarea.ls-input{resize:vertical;min-height:80px;line-height:1.55}
select.ls-input{padding:6px 8px}
.ls-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ls-grow{flex:1;min-width:0}
.ls-meta{display:inline-flex;align-items:center;gap:5px;color:var(--ls-dim);font-size:11.5px;white-space:nowrap}
.ls-meta b{color:var(--ls-muted);font-weight:600}
.ls-meta.you{color:var(--ls-primary-text)}
.ls-meta.doodle{color:var(--ls-doodle)}
.ls-meta svg{width:13px;height:13px}
.ls-dot{width:6px;height:6px;border-radius:50%;background:currentColor;display:inline-block;flex:none}
.ls-check{display:flex;align-items:center;gap:7px;font-size:12.5px;color:var(--ls-text)}
.ls-check.small{font-size:11.5px;color:var(--ls-muted);gap:5px;white-space:nowrap}
.ls-check input{width:15px;height:15px}
.ls-info{display:inline-grid;place-items:center;width:17px;height:17px;border-radius:50%;border:1px solid var(--ls-border);color:var(--ls-dim);font-size:10.5px;cursor:help;flex:none}
.ls-seg{display:inline-flex;padding:2px;border-radius:8px;background:var(--ls-bg);border:1px solid var(--ls-border-soft);flex:none}
.ls-seg button{border:0;background:none;padding:3px 9px;border-radius:6px;font-size:11.5px;color:var(--ls-muted)}
.ls-seg button.on{background:var(--ls-raised);color:var(--ls-text);box-shadow:0 1px 3px rgba(0,0,0,.25)}

/* ---------- layout ---------- */
.ls-main{flex:1;min-height:0;display:flex}
.ls-pane{flex:1;min-width:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column}
.ls-pane>*{flex:none}
.ls-pane>.ls-dd{flex:1 1 auto;min-height:0}
.ls-side{display:none}
.ls.wide .ls-side{display:flex;flex-direction:column;width:min(440px,36%);flex:none;border-left:1px solid var(--ls-border);min-height:0}
.ls-toolbar{position:sticky;top:0;z-index:5;flex:none;display:flex;align-items:center;gap:6px;padding:7px 12px;background:var(--ls-bg);border-bottom:1px solid var(--ls-border-soft)}
.ls.expanded .ls-toolbar{padding:8px max(16px,calc((100% - 760px) / 2))}
.ls-doc{width:100%;max-width:760px;margin:0 auto;padding:14px 14px 80px}
.ls.expanded .ls-doc{padding:26px 24px 120px}
.ls-banner{margin:8px 10px 0;padding:8px 12px;border-radius:var(--ls-radius-sm);background:var(--ls-danger-soft);font-size:12.5px;display:flex;gap:8px;align-items:flex-start}
.ls-banner button{margin-left:auto}

/* ---------- doc head ---------- */
.ls-cardhead{display:flex;align-items:flex-start;gap:12px;margin-bottom:8px}
.ls-cardhead-main{flex:1;min-width:0}
.ls-avatar{width:52px;height:52px;border-radius:12px;flex:none;background:var(--ls-raised) center/cover no-repeat;border:1px dashed var(--ls-border);display:grid;place-items:center;color:var(--ls-dim);padding:0}
.ls-avatar.has{border-style:solid}
.ls-avatar:hover{border-color:var(--ls-primary);color:var(--ls-primary)}
.ls .ls-title{display:block;width:100%;border:0;background:none;margin:0;padding:2px 0;font-size:24px;font-weight:700;letter-spacing:-.015em;line-height:1.2;outline:none;color:var(--ls-text)}
.ls .ls-title::placeholder{color:var(--ls-dim)}
.ls-byline{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin:4px 0 16px}
.ls-cardhead .ls-byline{margin:4px 0 0}

/* ---------- suggestion bar ---------- */
.ls-waiting{display:flex;align-items:center;gap:10px;padding:9px 12px;margin:6px 0 14px;border-radius:var(--ls-radius);background:var(--ls-doodle-soft);border:1px solid rgba(240,168,104,.35);font-size:12.5px}
.ls-waiting .ls-doodlemark{color:var(--ls-doodle);display:grid}

/* ---------- blocks ---------- */
.ls-group{margin:20px 0 6px;display:flex;align-items:center;gap:8px}
.ls-group h3{margin:0;font-size:11px;letter-spacing:.09em;text-transform:uppercase;color:var(--ls-dim);font-weight:700;font-style:normal}
.ls-group .ls-line{flex:1;height:1px;background:var(--ls-border-soft)}
.ls-block{position:relative;margin:0 -10px;padding:6px 10px 8px;border-radius:var(--ls-radius);border:1px solid transparent;transition:background var(--ls-fast),border-color var(--ls-fast)}
.ls-block:hover{background:var(--ls-fill)}
.ls-block:focus-within{background:var(--ls-fill);border-color:var(--ls-border-soft)}
.ls-block.by-doodle::before,.ls-block.by-you::before{content:"";position:absolute;left:0;top:10px;bottom:10px;width:2px;border-radius:2px}
.ls-block.by-doodle::before{background:var(--ls-doodle)}
.ls-block.by-you::before{background:var(--ls-primary);opacity:.45}
.ls-bhead{display:flex;align-items:center;gap:4px;min-height:28px}
.ls .ls-btitle{flex:1;min-width:0;border:0;background:none;font-size:14.5px;font-weight:650;padding:2px 0;outline:none;color:var(--ls-text)}
.ls-blabel{flex:1;min-width:0;font-size:12.5px;font-weight:600;color:var(--ls-muted)}
.ls-btools{display:none;gap:1px;flex:none}
.ls-block:hover .ls-btools,.ls-block:focus-within .ls-btools{display:flex}

/* planning mode */
.ls-plantog{flex:none;padding:2px 9px;border-radius:20px;border:1px solid var(--ls-border);background:none;color:var(--ls-muted);font:inherit;font-size:10.5px;font-weight:600;cursor:pointer}
.ls-plantog:hover{color:var(--ls-text);border-color:var(--ls-border-hover)}
.ls-plantog.on{border-color:var(--ls-doodle);background:var(--ls-doodle-soft);color:var(--ls-doodle)}
.ls-planbar{display:flex;align-items:center;gap:8px;margin:0 2px 6px;padding:6px 10px;border-radius:var(--ls-radius);background:var(--ls-doodle-soft);color:var(--ls-text);font-size:11.5px;line-height:1.35}
.ls-planbar>svg{flex:none;color:var(--ls-doodle)}
.ls-buildit{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px}

/* memory ring */
.ls-chint .ls-grow{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ls-ring{position:relative;flex:none;display:grid;place-items:center;width:24px;height:24px;margin:-3px 4px -3px -2px;padding:0;border:0;border-radius:50%;background:none;cursor:pointer}
.ls-ring:hover:not(:disabled){background:var(--ls-hover)}
.ls-ring:disabled{cursor:default;opacity:.6}
.ls-ring.busy{opacity:.55;cursor:progress}
.ls-ring.busy svg{animation:ls-spin 1.2s linear infinite}
.ls-ring svg{width:18px;height:18px;display:block}
.ls-ring-track{stroke:var(--ls-border)}
.ls-ring-fill{stroke:var(--ls-primary);transition:stroke-dashoffset .4s ease}
.ls-ring.near-limit .ls-ring-fill{stroke:var(--lumiverse-warning,#e0a24a)}
.ls-ring.at-limit .ls-ring-fill{stroke:var(--ls-danger)}
.ls-ring-tip{position:absolute;left:-4px;bottom:calc(100% + 8px);z-index:40;width:220px;display:flex;flex-direction:column;gap:3px;padding:8px 10px;border-radius:var(--ls-radius);background:var(--ls-raised);border:1px solid var(--ls-border);box-shadow:0 10px 24px rgba(0,0,0,.35);font-size:11.5px;line-height:1.4;color:var(--ls-muted);text-align:left;white-space:normal;opacity:0;transform:translateY(4px);pointer-events:none;transition:opacity var(--ls-fast),transform var(--ls-fast)}
.ls-ring-tip b{color:var(--ls-text);font-size:12px}
.ls-ring:hover .ls-ring-tip,.ls-ring:focus-visible .ls-ring-tip{opacity:1;transform:translateY(0)}
@keyframes ls-spin{to{transform:rotate(360deg)}}

/* editing a sent message */
.ls-msg.user.editing{align-items:stretch;width:100%}
.ls-msg-edit{width:100%;box-sizing:border-box;min-height:64px;resize:none;padding:9px 11px;border-radius:var(--ls-radius);border:1px solid var(--ls-primary);background:var(--ls-raised);color:var(--ls-text);font:inherit;font-size:13.5px;line-height:1.5;outline:none}
.ls-msg-editnote{margin:6px 2px 0;font-size:11.5px}
.ls-msg-editbar{display:flex;justify-content:flex-end;gap:6px;margin-top:6px}

/* card strip */
.ls-cstripwrap{flex:none;display:flex;gap:6px;align-items:center;padding:7px 12px;border-bottom:1px solid var(--ls-border-soft);background:var(--ls-bg)}
.ls.expanded .ls-cstripwrap{padding:8px max(16px,calc((100% - 760px) / 2))}
.ls-cstrip{flex:0 1 auto;min-width:0;display:flex;gap:6px;align-items:center;overflow-x:auto;scrollbar-width:thin;padding:1px}
.ls-cpill{flex:none;display:inline-flex;align-items:center;gap:7px;max-width:180px;padding:3px 10px 3px 3px;border-radius:20px;border:1px solid var(--ls-border-soft);background:none;color:var(--ls-muted);font-size:12.5px;cursor:pointer;transition:background var(--ls-fast),border-color var(--ls-fast)}
.ls-cpill:hover{background:var(--ls-hover);color:var(--ls-text)}
.ls-cpill.on{border-color:var(--ls-primary);background:var(--ls-primary-soft);color:var(--ls-text)}
.ls-cpill.add{padding:5px 11px;border-style:dashed}
.ls-cpill-av{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:var(--ls-raised);font-size:11px;font-weight:600;background-size:cover;background-position:center}
.ls-cpill-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ls-cpill .ls-badge{margin-left:0}
.ls-menu.right{right:0;top:calc(100% + 4px)}
.ls-link[disabled]{opacity:.35;pointer-events:none}
.ls-set.off>*:not(h3){opacity:.55}
.ls-field.inline{display:inline-flex;flex-direction:row;align-items:center;gap:6px;margin:0;font-size:12px;color:var(--ls-muted)}
.ls-relnote{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;margin:0 0 14px;border-radius:var(--ls-radius);border:1px dashed var(--ls-border);font-size:12.5px;color:var(--ls-muted)}
.ls-relnote>svg{flex:none;margin-top:2px;color:var(--ls-primary)}
.ls-relnote>div{flex:1;min-width:0}
.ls-relnote ul{margin:4px 0 0;padding-left:18px;color:var(--ls-text)}

/* relationship map */
.ls-graphwrap{position:relative;margin:4px 0 12px;border-radius:var(--ls-radius-lg);border:1px solid var(--ls-border-soft);background:radial-gradient(circle at 1px 1px,var(--ls-border-soft) 1px,transparent 0) 0 0/22px 22px,var(--ls-deep);overflow:hidden}
.ls-graph{display:block;width:100%;touch-action:none;user-select:none;cursor:grab}
.ls-graph:active{cursor:grabbing}
.ls-graphwrap{scroll-margin-top:58px}
.ls-gzoom{position:absolute;top:8px;right:8px;display:flex;flex-direction:column;gap:2px;padding:3px;border-radius:var(--ls-radius);background:var(--ls-bg);border:1px solid var(--ls-border-soft);box-shadow:0 4px 12px rgba(0,0,0,.25)}
.ls-gzoom .ls-icon{width:28px;height:28px}
.ls-gnote{margin:0;padding:6px 10px;font-size:11.5px;color:var(--ls-dim);border-top:1px solid var(--ls-border-soft);background:var(--ls-bg)}
.ls-gline{fill:none;stroke:var(--ls-border-hover);stroke-width:calc(1.8px * var(--k,1))}
.ls-gline.two{stroke:var(--ls-primary-muted)}
.ls-garrow{fill:var(--ls-muted)}
.ls-gl{cursor:pointer}
.ls-gl:hover .ls-gline{stroke:var(--ls-primary)}
.ls-glbg{fill:var(--ls-bg);stroke:var(--ls-border-soft)}
.ls-gltext{fill:var(--ls-text);font-size:calc(11.5px * var(--k,1));font-family:inherit}
.ls-gn{cursor:grab}
.ls-gn:active{cursor:grabbing}
.ls-gcirc{fill:var(--ls-raised);stroke:var(--ls-border);stroke-width:2}
.ls-gn.card .ls-gcirc{fill:var(--ls-primary-soft);stroke:var(--ls-primary)}
.ls-gn.person .ls-gcirc{stroke-dasharray:4 3}
.ls-gn.sel .ls-gcirc{stroke:var(--ls-doodle);stroke-width:3.5}
.ls-gn:focus-visible{outline:none}
.ls-gn:focus-visible .ls-gcirc{stroke:var(--ls-doodle)}
.ls-ginit{fill:var(--ls-text);font-size:calc(17px * var(--k,1));font-weight:600;font-family:inherit;pointer-events:none}
.ls-gname{fill:var(--ls-text);font-size:calc(12.5px * var(--k,1));font-weight:600;font-family:inherit;paint-order:stroke;stroke:var(--ls-deep);stroke-width:4px;pointer-events:none}
.ls-relbuild{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 18px;padding:10px;border-radius:var(--ls-radius);background:var(--ls-raised);border:1px solid var(--ls-border-soft)}
.ls-relbuild .ls-select{flex:1 1 110px;min-width:0}
.ls-relbuild .ls-input{flex:2 1 180px;min-width:0}
.ls-rlink{padding:8px 10px;margin:0 0 8px;border-radius:var(--ls-radius);border:1px solid var(--ls-border-soft);border-left:3px solid var(--ls-border-soft)}
.ls-rlink.by-doodle{border-left-color:var(--ls-doodle)}
.ls-rlink.by-you{border-left-color:var(--ls-primary)}
.ls-rlhead{display:flex;align-items:center;gap:6px;margin:0 0 6px;font-size:13px;min-width:0}
.ls-rlhead b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:38%}
.ls-rarrow{color:var(--ls-primary);font-weight:700}
.ls-rperson{display:flex;gap:6px;align-items:center;margin:0 0 6px}
@media (hover:none){.ls-btools{display:flex}}
.ls-btools .ls-icon{width:26px;height:26px}
.ls-tok{font-family:var(--ls-mono);font-size:10.5px;color:var(--ls-dim);white-space:nowrap;font-style:normal}
.ls-hint{color:var(--ls-dim);font-size:12px;margin:0 0 6px}
.ls .ls-text{display:block;width:calc(100% + 16px);min-height:40px;resize:none;overflow:hidden;border:1px solid transparent;border-radius:var(--ls-radius-sm);background:none;padding:6px 8px;margin:0 -8px;line-height:1.6;outline:none;white-space:pre-wrap;color:var(--ls-text)}
.ls .ls-text:focus{background:var(--ls-bg);border-color:var(--ls-border)}
.ls .ls-text::placeholder{color:var(--ls-dim)}
.ls-chip{display:inline-flex;align-items:center;gap:5px;margin-top:4px;padding:3px 10px;border-radius:20px;border:1px solid rgba(240,168,104,.35);background:var(--ls-doodle-soft);color:var(--ls-doodle);font-size:11.5px}
.ls-chip:hover{filter:brightness(1.12)}
.ls-chip svg{width:13px;height:13px}
.ls-chip.quiet{display:none}
.ls-block:hover .ls-chip.quiet,.ls-block:focus-within .ls-chip.quiet{display:inline-flex}
@media (hover:none){.ls-chip.quiet{display:none!important}}
.ls-add{display:flex;align-items:center;gap:6px;width:100%;margin:6px 0;padding:7px 10px;border-radius:var(--ls-radius-sm);border:1px dashed var(--ls-border);background:none;color:var(--ls-muted);font-size:12.5px}
.ls-add:hover{color:var(--ls-primary-text);border-color:var(--ls-primary)}
.ls-details{margin:4px 0}
.ls-details>summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px;padding:6px 0;color:var(--ls-muted);font-size:12.5px;font-weight:600}
.ls-details>summary::-webkit-details-marker{display:none}
.ls-details>summary::before{content:"›";display:inline-block;transition:transform var(--ls-fast);font-size:15px;width:10px}
.ls-details[open]>summary::before{transform:rotate(90deg)}

/* in-field suggestion review */
.ls-review{margin:4px -8px 0;border-radius:var(--ls-radius-sm);border:1px solid rgba(240,168,104,.4);background:var(--ls-doodle-soft);overflow:hidden}
.ls-review-strip{display:flex;align-items:center;gap:6px;padding:6px 10px;font-size:11.5px;color:var(--ls-doodle);border-bottom:1px solid rgba(240,168,104,.25)}
.ls-review-strip svg{width:14px;height:14px}
.ls-review-body{padding:8px 10px;white-space:pre-wrap;line-height:1.6;font-size:13px;max-height:420px;overflow:auto}
.ls-review-actions{display:flex;gap:6px;flex-wrap:wrap;padding:6px 10px 8px}
.ls-review textarea{display:block;width:100%;min-height:120px;border:0;background:var(--ls-bg);padding:8px 10px;line-height:1.6;outline:none;resize:vertical}
.ls ins{text-decoration:none;background:var(--ls-success-soft);color:var(--ls-success);border-radius:3px}
.ls del{background:var(--ls-danger-soft);color:var(--ls-danger);border-radius:3px}
.ls-fold{color:var(--ls-dim);font-style:italic;font-size:11.5px}

/* comments */
.ls-thread{margin:8px 0 2px;border-left:2px solid var(--ls-primary);padding:2px 0 2px 10px}
.ls-thread.resolved{opacity:.55;border-left-color:var(--ls-dim)}
.ls-quote{font-size:12px;color:var(--ls-muted);border-left:2px solid var(--ls-border);padding-left:8px;margin:2px 0 6px;font-style:italic;white-space:pre-wrap;max-height:60px;overflow:hidden}
.ls-cmsg{font-size:12.5px;margin:3px 0}
.ls-cmsg b{font-size:11.5px}
.ls-cmsg.doodle b{color:var(--ls-doodle)}
.ls-cmsg.you b{color:var(--ls-primary-text)}
.ls-cform{display:flex;gap:6px;margin-top:6px;align-items:center}
.ls-cform input{flex:1;min-width:0}

/* lore */
.ls-entry{border:1px solid var(--ls-border);border-radius:var(--ls-radius);background:var(--ls-raised);margin:8px 0;overflow:hidden;transition:border-color var(--ls-fast)}
.ls-entry:hover{border-color:var(--ls-border-hover)}
.ls-entry.disabled{opacity:.6}
.ls-ehead{display:flex;align-items:center;gap:8px;padding:8px 10px;cursor:pointer;user-select:none}
.ls-ehead:hover{background:var(--ls-hover)}
.ls-etitle{flex:1;min-width:0;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ls-ekeys{display:flex;gap:4px;flex-wrap:wrap;padding:0 10px 9px;margin-top:-3px}
.ls-key{font-size:11px;padding:1px 7px;border-radius:10px;background:var(--ls-primary-soft);color:var(--ls-primary-text)}
.ls-status{font-size:10.5px;padding:1px 7px;border-radius:10px;border:1px solid var(--ls-border);color:var(--ls-muted);white-space:nowrap}
.ls-status.const{border-color:var(--ls-success);color:var(--ls-success)}
.ls-ebody{padding:4px 12px 12px;border-top:1px solid var(--ls-border-soft)}
.ls-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px 10px;margin:8px 0}
.ls-field{display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--ls-muted)}
.ls-menu{position:absolute;z-index:30;min-width:210px;padding:5px;border-radius:var(--ls-radius);background:var(--ls-raised);border:1px solid var(--ls-border);box-shadow:0 12px 30px rgba(0,0,0,.35)}
.ls-menu button{display:flex;align-items:center;gap:8px;width:100%;padding:7px 9px;border:0;border-radius:var(--ls-radius-sm);background:none;text-align:left;font-size:12.5px}
.ls-menu button:hover{background:var(--ls-hover)}
.ls-menu hr{border:0;border-top:1px solid var(--ls-border-soft);margin:4px}

/* output */
.ls-outline{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 18px}
.ls-pill{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:20px;border:1px solid var(--ls-border-soft);background:none;color:var(--ls-muted);font-size:11.5px}
.ls-pill:hover{color:var(--ls-text);border-color:var(--ls-border)}
.ls-oblock{margin:0 0 22px}
.ls-oblock h2{font-size:16px;margin:0 0 6px;display:flex;align-items:center;gap:8px}
.ls-otext{white-space:pre-wrap;line-height:1.65;font-size:13.5px;padding:12px 14px;border-radius:var(--ls-radius);background:var(--ls-raised);border:1px solid var(--ls-border-soft);overflow-wrap:anywhere}
.ls-otext.mono{font-family:var(--ls-mono);font-size:12.3px}
.ls-empty{color:var(--ls-dim);font-style:italic}
.ls-callout{display:flex;gap:10px;padding:10px 12px;margin:0 0 16px;border-radius:var(--ls-radius);background:var(--ls-primary-soft);font-size:12.5px}
.ls-callout.warn{background:var(--ls-doodle-soft)}
.ls-card{border:1px solid var(--ls-border);border-radius:var(--ls-radius);background:var(--ls-raised);padding:10px 12px;margin:6px 0}
.ls-card h4{margin:0 0 4px;font-size:12.5px}

/* ---------- doodle (LumiAgent-style chat) ---------- */
.ls-dd{display:flex;flex-direction:column;height:100%;min-height:0;flex:1}
.ls-ddhead{flex:none;display:flex;flex-direction:column;gap:6px;padding:8px 12px;background:var(--ls-raised);border-bottom:1px solid var(--ls-border)}
.ls-pane .ls-ddhead{background:var(--ls-bg)}
.ls-ddrow{display:flex;align-items:center;gap:6px;min-width:0}
.ls-ddrow.wrap{flex-wrap:wrap}
.ls-ddmark{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:var(--ls-doodle-soft);color:var(--ls-doodle);flex:none}
.ls-ddmark svg{width:24px;height:24px}
.ls-ddmark.sm{width:28px;height:28px}
.ls-ddmark.sm svg{width:17px;height:17px}
.ls-chipmeta{display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:2px 8px;border-radius:12px;border:1px solid var(--ls-border-soft);font-size:11px;color:var(--ls-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ls-chipmeta svg{width:12px;height:12px}
.ls-chipmeta.on{color:var(--ls-primary-text)}
.ls-chipmeta.doodle{color:var(--ls-doodle);border-color:rgba(240,168,104,.3)}
.ls-x{display:inline-grid;place-items:center;border:0;background:none;padding:0;color:inherit;opacity:.7}
.ls-x:hover{opacity:1}
.ls-x svg{width:12px;height:12px}
.ls-thread-list{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:20px 14px;overscroll-behavior:contain;display:flex;flex-direction:column}
.ls-thread-list>*{flex:none;width:100%;max-width:760px;min-width:0;margin-left:auto;margin-right:auto}
.ls-thread-list>*+*{margin-top:18px}
.ls-msg{display:flex;flex-direction:column;gap:6px}
.ls-msg.user{align-items:flex-end}
.ls-msg.doodle{align-items:stretch}
.ls-bubble{background:var(--ls-raised);border:1px solid var(--ls-border-soft);border-radius:var(--ls-radius-lg);padding:9px 13px;max-width:85%;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6;font-size:13.5px}
.ls-msg-meta{font-size:10.5px;color:var(--ls-dim);letter-spacing:.02em;padding:0 2px}
.ls-msg-meta b{color:var(--ls-doodle);font-weight:700}
.ls-msg-foot{display:flex;align-items:center;gap:6px;min-height:24px}
.ls-msg.doodle .ls-msg-foot{margin-top:-4px}
.ls-msg-actions{display:flex;gap:2px;opacity:0;transition:opacity var(--ls-fast)}
.ls-msg:hover .ls-msg-actions,.ls-msg-actions:focus-within{opacity:1}
@media (hover:none){.ls-msg-actions{opacity:.7}}
.ls-dtext{line-height:1.65;font-size:13.5px;overflow-wrap:anywhere}
.ls-dtext p{margin:0 0 8px;white-space:pre-wrap}
.ls-dtext p:last-child{margin-bottom:0}
.ls-dtext ul,.ls-dtext ol{margin:4px 0 8px 20px;padding:0}
.ls-dtext li{margin:2px 0}
.ls-dtext code{font-family:var(--ls-mono);font-size:.88em;background:var(--lumiverse-fill,var(--ls-hover));border:1px solid var(--ls-border-soft);padding:1px 5px;border-radius:var(--ls-radius-sm);color:var(--ls-primary-text)}
.ls-dtext em{color:var(--lumiverse-prose-italic,var(--ls-muted))}
.ls-md-h{font-weight:700}
.ls-reasoning{background:var(--ls-fill);border-left:2px solid var(--ls-border);border-radius:0 var(--ls-radius-sm) var(--ls-radius-sm) 0;padding:5px 10px;color:var(--ls-muted);font-size:12px}
.ls-reasoning-toggle{display:flex;align-items:center;gap:4px;border:0;background:none;padding:0;color:inherit;font-style:italic;font-size:12px}
.ls-reasoning-body{margin-top:6px;white-space:pre-wrap;max-height:260px;overflow:auto}
.ls-caret{display:inline-grid;transition:transform var(--ls-fast);transform:rotate(-90deg)}
.ls-caret.open{transform:none}
.ls-caret svg{width:13px;height:13px}
.ls-toolcard{border:1px solid var(--ls-border);border-radius:var(--ls-radius);background:var(--ls-raised);overflow:hidden;font-size:12.5px;transition:border-color var(--ls-fast)}
.ls-toolcard:hover{border-color:var(--ls-border-hover)}
.ls-toolcard.attn{border-color:rgba(240,168,104,.5)}
.ls-toolhead{display:flex;align-items:center;gap:8px;width:100%;padding:7px 11px;border:0;background:none;text-align:left;color:var(--ls-text)}
.ls-toolhead:not(.static):hover{background:var(--ls-hover)}
.ls-toolhead>svg{color:var(--ls-doodle)}
.ls-toolcard.is-done .ls-caret{color:var(--ls-primary)}
.ls-toolcard.is-waiting .ls-caret{color:var(--ls-doodle)}
.ls-toolcard.is-error .ls-caret{color:var(--ls-danger)}
.ls-toolpeek{color:var(--ls-dim);font-size:11.5px;max-width:45%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ls-toolbody{padding:8px 11px 10px;border-top:1px solid var(--ls-border-soft);display:flex;flex-direction:column;gap:4px}
.ls-toolhead.static+.ls-toolbody{border-top:0;padding-top:0}
.ls-toolev{display:flex;align-items:center;gap:7px;font-size:12px}
.ls-toolev span:last-child{color:var(--ls-text)}
.ls-toolev.done{color:var(--ls-success)}
.ls-toolev.proposed{color:var(--ls-doodle)}
.ls-toolev.denied,.ls-toolev.error{color:var(--ls-danger)}
.ls-askhead{font-size:10.5px;text-transform:uppercase;letter-spacing:.07em;color:var(--ls-dim);margin-top:4px}
.ls-askq{font-weight:600;font-size:13px}
.ls-opts{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
.ls-opt{padding:4px 11px;border-radius:20px;border:1px solid var(--ls-border);background:none;font-size:12.5px}
.ls-opt:hover:not(:disabled){border-color:var(--ls-border-hover);background:var(--ls-hover)}
.ls-opt.on{background:var(--ls-primary);border-color:var(--ls-primary);color:var(--lumiverse-primary-contrast,var(--ls-text))}
.ls-thinking{display:inline-flex;align-items:baseline;gap:2px;color:var(--ls-muted);font-size:12.5px;font-style:italic;padding:2px 0;user-select:none}
.ls-thinking-word{background:linear-gradient(90deg,var(--ls-muted) 0%,var(--ls-doodle) 50%,var(--ls-muted) 100%);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:ls-shimmer 3.2s linear infinite}
@keyframes ls-shimmer{from{background-position:200% 0}to{background-position:-200% 0}}
.ls-thinking-dots{display:inline-flex;gap:1px}
.ls-thinking-dots>span{animation:ls-dot 1.4s ease-in-out infinite}
.ls-thinking-dots>span:nth-child(2){animation-delay:.18s}.ls-thinking-dots>span:nth-child(3){animation-delay:.36s}
@keyframes ls-dot{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-2px)}}
.ls-err{color:var(--ls-danger);font-size:12px}
.ls-atts{display:flex;flex-wrap:wrap;gap:5px}
.ls-msg.user .ls-atts{justify-content:flex-end}
.ls-att{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;padding:2px 8px;border-radius:12px;background:var(--ls-raised);border:1px solid var(--ls-border-soft);max-width:220px}
.ls-att span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ls-att img{width:18px;height:18px;border-radius:4px;object-fit:cover}
.ls-att svg{width:13px;height:13px}
.ls-composer{flex:none;border-top:1px solid var(--ls-border);background:var(--ls-bg);padding:10px 12px 10px}
.ls-composer-inner{width:100%;max-width:760px;margin:0 auto;display:flex;flex-direction:column;gap:6px}
.ls-cbox{display:flex;align-items:flex-end;gap:4px;background:var(--ls-raised);border:1px solid var(--ls-border);border-radius:var(--ls-radius-xl);padding:4px 4px 4px 14px;transition:border-color var(--ls-fast),box-shadow var(--ls-fast)}
.ls-cbox:focus-within{border-color:var(--ls-primary-muted);box-shadow:0 0 0 3px var(--ls-primary-soft)}
.ls-cbox textarea{flex:1;min-width:0;border:0;background:none;outline:none;resize:none;max-height:180px;min-height:24px;line-height:1.5;padding:7px 0;font-size:13.5px}
.ls-cbox textarea::placeholder{color:var(--ls-dim)}
.ls-send{width:32px;height:32px;border-radius:50%;border:0;background:var(--ls-primary);color:var(--lumiverse-primary-contrast,#fff);display:grid;place-items:center;flex:none}
.ls-send:hover{filter:brightness(1.08)}
.ls-send.stop{background:var(--ls-danger);color:#fff}
.ls-chint{display:flex;align-items:center;justify-content:space-between;gap:8px;color:var(--ls-dim);font-size:10px;padding:0 6px}
.ls-ddempty{text-align:center;color:var(--ls-muted);padding:24px 6px;margin-top:auto!important;margin-bottom:auto}
.ls-ddempty .ls-ddmark{margin:0 auto 10px}
.ls-ddempty h3{margin:0 0 6px;color:var(--ls-text);font-size:15px}
.ls-ddempty p{margin:0 auto;max-width:360px;font-size:12.5px}
.ls-suggests{display:flex;flex-direction:column;gap:6px;margin:16px auto 0;max-width:380px}
.ls-suggest{border:1px solid var(--ls-border);background:var(--ls-raised);border-radius:var(--ls-radius);padding:8px 12px;text-align:left;font-size:12.5px;color:var(--ls-text)}
.ls-suggest:hover{border-color:var(--ls-border-hover);background:var(--ls-hover)}

/* ---------- history ---------- */
.ls-hday{margin:18px 0 6px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--ls-dim);font-weight:700}
.ls-hrow{border-radius:var(--ls-radius-sm);padding:6px 8px;margin:0 -8px}
.ls-hrow:hover{background:var(--ls-hover)}
.ls-hrow.reverted .ls-hlabel{text-decoration:line-through;color:var(--ls-dim)}
.ls-hmain{display:flex;align-items:center;gap:8px;cursor:pointer}
.ls-hwho{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;flex:none;font-size:10px;font-weight:700;font-style:normal}
.ls-hwho svg{width:13px;height:13px}
.ls-hwho.you{background:var(--ls-primary-soft);color:var(--ls-primary-text)}
.ls-hwho.doodle{background:var(--ls-doodle-soft);color:var(--ls-doodle)}
.ls-hwho.system{background:var(--ls-raised);color:var(--ls-muted)}
.ls-hlabel{flex:1;min-width:0;font-size:12.5px}
.ls-htime{font-size:11px;color:var(--ls-dim);white-space:nowrap}
.ls-hdiff{margin:6px 0 2px 30px;padding:8px 10px;border-radius:var(--ls-radius-sm);background:var(--ls-deep);white-space:pre-wrap;font-size:12.3px;line-height:1.55;max-height:340px;overflow:auto}
.ls-seen{display:flex;align-items:center;gap:8px;margin:8px 0;color:var(--ls-doodle);font-size:11px}
.ls-seen::before,.ls-seen::after{content:"";flex:1;height:1px;background:rgba(240,168,104,.4)}

/* ---------- overlays ---------- */
.ls-overlay{position:absolute;inset:0;z-index:40;background:var(--ls-bg);display:flex;flex-direction:column}
.ls-ohead{flex:none;display:flex;align-items:center;gap:8px;padding:9px 12px;background:var(--ls-raised);border-bottom:1px solid var(--ls-border)}
.ls-ohead h2{margin:0;font-size:14.5px;flex:1}
.ls-obody{flex:1;min-height:0;overflow-y:auto;padding:14px}
.ls-obody .ls-inner{max-width:760px;margin:0 auto}
.ls-ofoot{flex:none;display:flex;gap:8px;justify-content:flex-end;padding:9px 12px;border-top:1px solid var(--ls-border);background:var(--ls-raised)}
.ls-set{margin:0 0 14px}
.ls-set>h3{font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--ls-dim);margin:0 0 8px}
.ls-set .ls-field{margin-bottom:10px}
.ls-sub{color:var(--ls-dim);font-size:11.5px}
.ls-picker{display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:10px;margin-top:12px}
.ls-pick{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 6px;border-radius:var(--ls-radius);border:1px solid var(--ls-border-soft);background:var(--ls-raised);text-align:center;font-size:12px}
.ls-pick:hover{border-color:var(--ls-primary)}
.ls-pick img{width:60px;height:60px;border-radius:12px;object-fit:cover;background:var(--ls-deep)}
.ls-list{display:flex;flex-direction:column;gap:4px}
.ls-litem{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:var(--ls-radius-sm);border:1px solid var(--ls-border-soft);background:var(--ls-raised);text-align:left;width:100%}
.ls-litem:hover{border-color:var(--ls-border-hover)}
.ls-litem.on{border-color:var(--ls-primary)}
.ls-litem:disabled{opacity:.45}
.ls-litem .ls-lmain{flex:1;min-width:0;display:flex;flex-direction:column}
.ls-litem .ls-lname{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ls-afield{border:1px solid var(--ls-border-soft);border-radius:var(--ls-radius-sm);margin:6px 0;overflow:hidden}
.ls-afield>summary{display:flex;align-items:center;gap:8px;padding:8px 10px;cursor:pointer;list-style:none}
.ls-afield>summary::-webkit-details-marker{display:none}
.ls-afield .ls-hdiff{margin:0;border-radius:0}
.ls-tag{font-size:10.5px;padding:1px 7px;border-radius:10px;border:1px solid var(--ls-border);color:var(--ls-muted)}
.ls-tag.new{color:var(--ls-success);border-color:var(--ls-success)}
.ls-tag.chg{color:var(--ls-doodle);border-color:var(--ls-doodle)}
.ls-tag.warn{color:var(--ls-danger);border-color:var(--ls-danger)}
.ls-pre{white-space:pre-wrap;font-family:var(--ls-mono);font-size:12px;line-height:1.55;background:var(--ls-deep);padding:12px;border-radius:var(--ls-radius-sm)}

.ls-toast{position:absolute;left:50%;bottom:76px;transform:translateX(-50%) translateY(10px);z-index:60;max-width:calc(100% - 24px);padding:8px 14px;border-radius:12px;background:var(--ls-raised);border:1px solid var(--ls-border);box-shadow:0 10px 30px rgba(0,0,0,.35);font-size:12.5px;opacity:0;pointer-events:none;transition:opacity .18s,transform .18s}
.ls-toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
.ls-toast.bad{border-color:var(--ls-danger)}

/* ---------- narrow drawer ---------- */
@container ls (max-width:430px){
  .ls .ls-title{font-size:20px}
  .ls-projsub{display:none}
  .ls-tab{padding:7px 8px 8px}
  .ls-tab .ls-tablabel{display:none}
  .ls-tab.on .ls-tablabel{display:inline}
  .ls-doc{padding:12px 12px 70px}
  .ls-avatar{width:44px;height:44px;border-radius:10px}
  .ls-toolbar{padding:6px 10px}
  .ls-thread-list{padding:16px 10px}
  .ls-composer{padding:8px 8px}
  .ls-field.inline .ls-lbl,[data-act="rel-arrange"] .ls-lbl{display:none}
  .ls-cstripwrap{padding:6px 10px}
  .ls-relbuild .ls-input{flex-basis:100%}
}
@container ls (max-width:320px){
  .ls-toolbar .ls-lbl{display:none}
  .ls-toolbar .ls-meta{display:none}
  .ls-cardhead{gap:8px}
  .ls-avatar{width:38px;height:38px}
  .ls-chint span:last-child{display:none}
}
@media (prefers-reduced-motion:reduce){.ls *{animation:none!important;transition:none!important}}
`;
// node_modules/diff/libesm/diff/base.js
class Diff {
  diff(oldStr, newStr, options = {}) {
    let callback;
    if (typeof options === "function") {
      callback = options;
      options = {};
    } else if ("callback" in options) {
      callback = options.callback;
    }
    const oldString = this.castInput(oldStr, options);
    const newString = this.castInput(newStr, options);
    const oldTokens = this.removeEmpty(this.tokenize(oldString, options));
    const newTokens = this.removeEmpty(this.tokenize(newString, options));
    return this.diffWithOptionsObj(oldTokens, newTokens, options, callback);
  }
  diffWithOptionsObj(oldTokens, newTokens, options, callback) {
    var _a;
    const done = (value) => {
      value = this.postProcess(value, options);
      if (callback) {
        setTimeout(function() {
          callback(value);
        }, 0);
        return;
      } else {
        return value;
      }
    };
    const newLen = newTokens.length, oldLen = oldTokens.length;
    let editLength = 1;
    let maxEditLength = newLen + oldLen;
    if (options.maxEditLength != null) {
      maxEditLength = Math.min(maxEditLength, options.maxEditLength);
    }
    const maxExecutionTime = (_a = options.timeout) !== null && _a !== undefined ? _a : Infinity;
    const abortAfterTimestamp = Date.now() + maxExecutionTime;
    const bestPath = [{ oldPos: -1, lastComponent: undefined }];
    let newPos = this.extractCommon(bestPath[0], newTokens, oldTokens, 0, options);
    if (bestPath[0].oldPos + 1 >= oldLen && newPos + 1 >= newLen) {
      return done(this.buildValues(bestPath[0].lastComponent, newTokens, oldTokens));
    }
    let minDiagonalToConsider = -Infinity, maxDiagonalToConsider = Infinity;
    const execEditLength = () => {
      for (let diagonalPath = Math.max(minDiagonalToConsider, -editLength);diagonalPath <= Math.min(maxDiagonalToConsider, editLength); diagonalPath += 2) {
        let basePath;
        const removePath = bestPath[diagonalPath - 1], addPath = bestPath[diagonalPath + 1];
        if (removePath) {
          bestPath[diagonalPath - 1] = undefined;
        }
        let canAdd = false;
        if (addPath) {
          const addPathNewPos = addPath.oldPos - diagonalPath;
          canAdd = addPath && 0 <= addPathNewPos && addPathNewPos < newLen;
        }
        const canRemove = removePath && removePath.oldPos + 1 < oldLen;
        if (!canAdd && !canRemove) {
          bestPath[diagonalPath] = undefined;
          continue;
        }
        if (!canRemove || canAdd && removePath.oldPos < addPath.oldPos) {
          basePath = this.addToPath(addPath, true, false, 0, options);
        } else {
          basePath = this.addToPath(removePath, false, true, 1, options);
        }
        newPos = this.extractCommon(basePath, newTokens, oldTokens, diagonalPath, options);
        if (basePath.oldPos + 1 >= oldLen && newPos + 1 >= newLen) {
          return done(this.buildValues(basePath.lastComponent, newTokens, oldTokens)) || true;
        } else {
          bestPath[diagonalPath] = basePath;
          if (basePath.oldPos + 1 >= oldLen) {
            maxDiagonalToConsider = Math.min(maxDiagonalToConsider, diagonalPath - 1);
          }
          if (newPos + 1 >= newLen) {
            minDiagonalToConsider = Math.max(minDiagonalToConsider, diagonalPath + 1);
          }
        }
      }
      editLength++;
    };
    if (callback) {
      (function exec() {
        setTimeout(function() {
          if (editLength > maxEditLength || Date.now() > abortAfterTimestamp) {
            return callback(undefined);
          }
          if (!execEditLength()) {
            exec();
          }
        }, 0);
      })();
    } else {
      while (editLength <= maxEditLength && Date.now() <= abortAfterTimestamp) {
        const ret = execEditLength();
        if (ret) {
          return ret;
        }
      }
    }
  }
  addToPath(path, added, removed, oldPosInc, options) {
    const last = path.lastComponent;
    if (last && !options.oneChangePerToken && last.added === added && last.removed === removed) {
      return {
        oldPos: path.oldPos + oldPosInc,
        lastComponent: { count: last.count + 1, added, removed, previousComponent: last.previousComponent }
      };
    } else {
      return {
        oldPos: path.oldPos + oldPosInc,
        lastComponent: { count: 1, added, removed, previousComponent: last }
      };
    }
  }
  extractCommon(basePath, newTokens, oldTokens, diagonalPath, options) {
    const newLen = newTokens.length, oldLen = oldTokens.length;
    let oldPos = basePath.oldPos, newPos = oldPos - diagonalPath, commonCount = 0;
    while (newPos + 1 < newLen && oldPos + 1 < oldLen && this.equals(oldTokens[oldPos + 1], newTokens[newPos + 1], options)) {
      newPos++;
      oldPos++;
      commonCount++;
      if (options.oneChangePerToken) {
        basePath.lastComponent = { count: 1, previousComponent: basePath.lastComponent, added: false, removed: false };
      }
    }
    if (commonCount && !options.oneChangePerToken) {
      basePath.lastComponent = { count: commonCount, previousComponent: basePath.lastComponent, added: false, removed: false };
    }
    basePath.oldPos = oldPos;
    return newPos;
  }
  equals(left, right, options) {
    if (options.comparator) {
      return options.comparator(left, right);
    } else {
      return left === right || !!options.ignoreCase && left.toLowerCase() === right.toLowerCase();
    }
  }
  removeEmpty(array) {
    const ret = [];
    for (let i = 0;i < array.length; i++) {
      if (array[i]) {
        ret.push(array[i]);
      }
    }
    return ret;
  }
  castInput(value, options) {
    return value;
  }
  tokenize(value, options) {
    return Array.from(value);
  }
  join(chars) {
    return chars.join("");
  }
  postProcess(changeObjects, options) {
    return changeObjects;
  }
  get useLongestToken() {
    return false;
  }
  buildValues(lastComponent, newTokens, oldTokens) {
    const components = [];
    let nextComponent;
    while (lastComponent) {
      components.push(lastComponent);
      nextComponent = lastComponent.previousComponent;
      delete lastComponent.previousComponent;
      lastComponent = nextComponent;
    }
    components.reverse();
    const componentLen = components.length;
    let componentPos = 0, newPos = 0, oldPos = 0;
    for (;componentPos < componentLen; componentPos++) {
      const component = components[componentPos];
      if (!component.removed) {
        if (!component.added && this.useLongestToken) {
          let value = newTokens.slice(newPos, newPos + component.count);
          value = value.map(function(value, i) {
            const oldValue = oldTokens[oldPos + i];
            return oldValue.length > value.length ? oldValue : value;
          });
          component.value = this.join(value);
        } else {
          component.value = this.join(newTokens.slice(newPos, newPos + component.count));
        }
        newPos += component.count;
        if (!component.added) {
          oldPos += component.count;
        }
      } else {
        component.value = this.join(oldTokens.slice(oldPos, oldPos + component.count));
        oldPos += component.count;
      }
    }
    return components;
  }
}

// node_modules/diff/libesm/util/string.js
function longestCommonPrefix(str1, str2) {
  let i;
  for (i = 0;i < str1.length && i < str2.length; i++) {
    if (str1[i] != str2[i]) {
      return str1.slice(0, i);
    }
  }
  return str1.slice(0, i);
}
function longestCommonSuffix(str1, str2) {
  let i;
  if (!str1 || !str2 || str1[str1.length - 1] != str2[str2.length - 1]) {
    return "";
  }
  for (i = 0;i < str1.length && i < str2.length; i++) {
    if (str1[str1.length - (i + 1)] != str2[str2.length - (i + 1)]) {
      return str1.slice(-i);
    }
  }
  return str1.slice(-i);
}
function replacePrefix(string, oldPrefix, newPrefix) {
  if (string.slice(0, oldPrefix.length) != oldPrefix) {
    throw Error(`string ${JSON.stringify(string)} doesn't start with prefix ${JSON.stringify(oldPrefix)}; this is a bug`);
  }
  return newPrefix + string.slice(oldPrefix.length);
}
function replaceSuffix(string, oldSuffix, newSuffix) {
  if (!oldSuffix) {
    return string + newSuffix;
  }
  if (string.slice(-oldSuffix.length) != oldSuffix) {
    throw Error(`string ${JSON.stringify(string)} doesn't end with suffix ${JSON.stringify(oldSuffix)}; this is a bug`);
  }
  return string.slice(0, -oldSuffix.length) + newSuffix;
}
function removePrefix(string, oldPrefix) {
  return replacePrefix(string, oldPrefix, "");
}
function removeSuffix(string, oldSuffix) {
  return replaceSuffix(string, oldSuffix, "");
}
function maximumOverlap(string1, string2) {
  return string2.slice(0, overlapCount(string1, string2));
}
function overlapCount(a, b) {
  let startA = 0;
  if (a.length > b.length) {
    startA = a.length - b.length;
  }
  let endB = b.length;
  if (a.length < b.length) {
    endB = a.length;
  }
  const map = Array(endB);
  let k = 0;
  map[0] = 0;
  for (let j = 1;j < endB; j++) {
    if (b[j] == b[k]) {
      map[j] = map[k];
    } else {
      map[j] = k;
    }
    while (k > 0 && b[j] != b[k]) {
      k = map[k];
    }
    if (b[j] == b[k]) {
      k++;
    }
  }
  k = 0;
  for (let i = startA;i < a.length; i++) {
    while (k > 0 && a[i] != b[k]) {
      k = map[k];
    }
    if (a[i] == b[k]) {
      k++;
    }
  }
  return k;
}
function segment(string, segmenter) {
  const parts = [];
  for (const segmentObj of Array.from(segmenter.segment(string))) {
    const segment = segmentObj.segment;
    if (parts.length && /\s/.test(parts[parts.length - 1]) && /\s/.test(segment)) {
      parts[parts.length - 1] += segment;
    } else {
      parts.push(segment);
    }
  }
  return parts;
}
function trailingWs(string, segmenter) {
  if (segmenter) {
    return leadingAndTrailingWs(string, segmenter)[1];
  }
  let i;
  for (i = string.length - 1;i >= 0; i--) {
    if (!string[i].match(/\s/)) {
      break;
    }
  }
  return string.substring(i + 1);
}
function leadingWs(string, segmenter) {
  if (segmenter) {
    return leadingAndTrailingWs(string, segmenter)[0];
  }
  const match = string.match(/^\s*/);
  return match ? match[0] : "";
}
function leadingAndTrailingWs(string, segmenter) {
  if (!segmenter) {
    return [leadingWs(string), trailingWs(string)];
  }
  if (segmenter.resolvedOptions().granularity != "word") {
    throw new Error('The segmenter passed must have a granularity of "word"');
  }
  const segments = segment(string, segmenter);
  const firstSeg = segments[0];
  const lastSeg = segments[segments.length - 1];
  const head = /\s/.test(firstSeg) ? firstSeg : "";
  const tail = /\s/.test(lastSeg) ? lastSeg : "";
  return [head, tail];
}

// node_modules/diff/libesm/diff/word.js
var extendedWordChars = "a-zA-Z0-9_\\u{AD}\\u{C0}-\\u{D6}\\u{D8}-\\u{F6}\\u{F8}-\\u{2C6}\\u{2C8}-\\u{2D7}\\u{2DE}-\\u{2FF}\\u{1E00}-\\u{1EFF}";
var tokenizeIncludingWhitespace = new RegExp(`[${extendedWordChars}]+|\\s+|[^${extendedWordChars}]`, "ug");

class WordDiff extends Diff {
  equals(left, right, options) {
    if (options.ignoreCase) {
      left = left.toLowerCase();
      right = right.toLowerCase();
    }
    return left.trim() === right.trim();
  }
  tokenize(value, options = {}) {
    let parts;
    if (options.intlSegmenter) {
      const segmenter = options.intlSegmenter;
      if (segmenter.resolvedOptions().granularity != "word") {
        throw new Error('The segmenter passed must have a granularity of "word"');
      }
      parts = segment(value, segmenter);
    } else {
      parts = value.match(tokenizeIncludingWhitespace) || [];
    }
    const tokens = [];
    let prevPart = null;
    parts.forEach((part) => {
      if (/\s/.test(part)) {
        if (prevPart == null) {
          tokens.push(part);
        } else {
          tokens.push(tokens.pop() + part);
        }
      } else if (prevPart != null && /\s/.test(prevPart)) {
        if (tokens[tokens.length - 1] == prevPart) {
          tokens.push(tokens.pop() + part);
        } else {
          tokens.push(prevPart + part);
        }
      } else {
        tokens.push(part);
      }
      prevPart = part;
    });
    return tokens;
  }
  join(tokens) {
    return tokens.map((token, i) => {
      if (i == 0) {
        return token;
      } else {
        return token.replace(/^\s+/, "");
      }
    }).join("");
  }
  postProcess(changes, options) {
    if (!changes || options.oneChangePerToken) {
      return changes;
    }
    let lastKeep = null;
    let insertion = null;
    let deletion = null;
    changes.forEach((change) => {
      if (change.added) {
        insertion = change;
      } else if (change.removed) {
        deletion = change;
      } else {
        if (insertion || deletion) {
          dedupeWhitespaceInChangeObjects(lastKeep, deletion, insertion, change, options.intlSegmenter);
        }
        lastKeep = change;
        insertion = null;
        deletion = null;
      }
    });
    if (insertion || deletion) {
      dedupeWhitespaceInChangeObjects(lastKeep, deletion, insertion, null, options.intlSegmenter);
    }
    return changes;
  }
}
var wordDiff = new WordDiff;
function dedupeWhitespaceInChangeObjects(startKeep, deletion, insertion, endKeep, segmenter) {
  if (deletion && insertion) {
    const [oldWsPrefix, oldWsSuffix] = leadingAndTrailingWs(deletion.value, segmenter);
    const [newWsPrefix, newWsSuffix] = leadingAndTrailingWs(insertion.value, segmenter);
    if (startKeep) {
      const commonWsPrefix = longestCommonPrefix(oldWsPrefix, newWsPrefix);
      startKeep.value = replaceSuffix(startKeep.value, newWsPrefix, commonWsPrefix);
      deletion.value = removePrefix(deletion.value, commonWsPrefix);
      insertion.value = removePrefix(insertion.value, commonWsPrefix);
    }
    if (endKeep) {
      const commonWsSuffix = longestCommonSuffix(oldWsSuffix, newWsSuffix);
      endKeep.value = replacePrefix(endKeep.value, newWsSuffix, commonWsSuffix);
      deletion.value = removeSuffix(deletion.value, commonWsSuffix);
      insertion.value = removeSuffix(insertion.value, commonWsSuffix);
    }
  } else if (insertion) {
    if (startKeep) {
      const ws = leadingWs(insertion.value, segmenter);
      insertion.value = insertion.value.substring(ws.length);
    }
    if (endKeep) {
      const ws = leadingWs(endKeep.value, segmenter);
      endKeep.value = endKeep.value.substring(ws.length);
    }
  } else if (startKeep && endKeep) {
    const newWsFull = leadingWs(endKeep.value, segmenter), [delWsStart, delWsEnd] = leadingAndTrailingWs(deletion.value, segmenter);
    const newWsStart = longestCommonPrefix(newWsFull, delWsStart);
    deletion.value = removePrefix(deletion.value, newWsStart);
    const newWsEnd = longestCommonSuffix(removePrefix(newWsFull, newWsStart), delWsEnd);
    deletion.value = removeSuffix(deletion.value, newWsEnd);
    endKeep.value = replacePrefix(endKeep.value, newWsFull, newWsEnd);
    startKeep.value = replaceSuffix(startKeep.value, newWsFull, newWsFull.slice(0, newWsFull.length - newWsEnd.length));
  } else if (endKeep) {
    const endKeepWsPrefix = leadingWs(endKeep.value, segmenter);
    const deletionWsSuffix = trailingWs(deletion.value, segmenter);
    const overlap = maximumOverlap(deletionWsSuffix, endKeepWsPrefix);
    deletion.value = removeSuffix(deletion.value, overlap);
  } else if (startKeep) {
    const startKeepWsSuffix = trailingWs(startKeep.value, segmenter);
    const deletionWsPrefix = leadingWs(deletion.value, segmenter);
    const overlap = maximumOverlap(startKeepWsSuffix, deletionWsPrefix);
    deletion.value = removePrefix(deletion.value, overlap);
  }
}

class WordsWithSpaceDiff extends Diff {
  tokenize(value) {
    const regex = new RegExp(`(\\r?\\n)|[${extendedWordChars}]+|[^\\S\\n\\r]+|[^${extendedWordChars}]`, "ug");
    return value.match(regex) || [];
  }
}
var wordsWithSpaceDiff = new WordsWithSpaceDiff;
function diffWordsWithSpace(oldStr, newStr, options) {
  return wordsWithSpaceDiff.diff(oldStr, newStr, options);
}
// src/ui/util.ts
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
function timeAgo(ts) {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 45)
    return "just now";
  if (s < 3600)
    return `${Math.round(s / 60)} min ago`;
  if (s < 86400)
    return `${Math.round(s / 3600)} h ago`;
  const d = new Date(ts);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " " + d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}
function dayLabel(ts) {
  const d = new Date(ts);
  const today = new Date;
  const y = new Date;
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString())
    return "Today";
  if (d.toDateString() === y.toDateString())
    return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}
function clockTime(ts) {
  return new Date(ts).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}
function diffHtml(before, after, fold = 160) {
  const parts = diffWordsWithSpace(before ?? "", after ?? "");
  return parts.map((p) => {
    const v = p.value;
    if (p.added)
      return `<ins>${esc(v)}</ins>`;
    if (p.removed)
      return `<del>${esc(v)}</del>`;
    if (v.length > fold * 2)
      return `${esc(v.slice(0, fold))}<span class="ls-fold">… ${v.length - fold * 2} unchanged characters …</span>${esc(v.slice(-fold))}`;
    return esc(v);
  }).join("");
}
function md(text) {
  const lines = esc(text).split(`
`);
  const out = [];
  let list = null;
  const inline = (s) => s.replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  for (const line of lines) {
    const b = line.match(/^\s*[-*]\s+(.*)$/);
    const n = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (b || n) {
      const tag = b ? "ul" : "ol";
      if (list !== tag) {
        if (list)
          out.push(`</${list}>`);
        out.push(`<${tag}>`);
        list = tag;
      }
      out.push(`<li>${inline((b || n)[1])}</li>`);
      continue;
    }
    if (list) {
      out.push(`</${list}>`);
      list = null;
    }
    const h = line.match(/^#{1,4}\s+(.*)$/);
    if (h) {
      out.push(`<p class="ls-md-h">${inline(h[1])}</p>`);
      continue;
    }
    if (!line.trim())
      continue;
    out.push(`<p>${inline(line)}</p>`);
  }
  if (list)
    out.push(`</${list}>`);
  return out.join("");
}
function bytesToBase64(bytes) {
  let s = "";
  for (let i = 0;i < bytes.length; i += 16384)
    s += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(s);
}
function fmtBytes(n) {
  if (n < 1024)
    return `${n} B`;
  if (n < 1048576)
    return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}
var svg = (d, extra = "") => `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
var I = {
  graph: svg('<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="8" r="2.5"/><circle cx="10" cy="18" r="2.5"/><path d="M8.3 7 15.6 7.6M7 8.3l2.2 7.4M16.6 10.2l-5 6"/>'),
  cards: svg('<rect x="3" y="5" width="12" height="15" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v13"/>'),
  left: svg('<path d="m15 18-6-6 6-6"/>'),
  right: svg('<path d="m9 18 6-6-6-6"/>'),
  swap: svg('<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>'),
  logo: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/><path d="m16.5 11.5 1.2-1.2"/>'),
  sheet: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>'),
  book: svg('<path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M8 7h7"/>'),
  eye: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  paw: svg('<circle cx="7" cy="9" r="1.8"/><circle cx="11" cy="6" r="1.8"/><circle cx="15.5" cy="7" r="1.8"/><circle cx="18" cy="11" r="1.6"/><path d="M8.5 15.5c0-2.2 1.8-4 4-4s4.5 2.3 4.5 4.6c0 1.6-1.2 2.4-2.6 2.4-1 0-1.4-.5-2.2-.5s-1.4.6-2.4.6c-1.5 0-1.3-1.5-1.3-3.1z"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1A2 2 0 1 1 4.3 17l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1A2 2 0 1 1 7 4.3l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1A2 2 0 1 1 19.7 7l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  expand: svg('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'),
  collapse: svg('<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>'),
  more: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>',
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  x: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  up: svg('<path d="m18 15-6-6-6 6"/>'),
  down: svg('<path d="m6 9 6 6 6-6"/>'),
  trash: svg('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>'),
  comment: svg('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'),
  sparkle: svg('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'),
  check: svg('<path d="M20 6 9 17l-5-5"/>'),
  undo: svg('<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>'),
  copy: svg('<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>'),
  download: svg('<path d="M12 3v12m-5-5 5 5 5-5M4 17v3h16v-3"/>'),
  upload: svg('<path d="M12 21V9m-5 5 5-5 5 5M4 7V4h16v3"/>'),
  send: svg('<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>'),
  stop: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>',
  clip: svg('<path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>'),
  pin: svg('<path d="M12 17v5M9 10.8V5h6v5.8l3 3.2H6z"/>'),
  link: svg('<path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1 1"/><path d="M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20l1-1"/>'),
  user: svg('<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-1a7 7 0 0 1 14 0v1"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  image: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>'),
  edit: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  folder: svg('<path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  apply: svg('<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>'),
  doodle: svg('<path d="M5 10c-1.5-1-2.5-3.5-1.5-5.5S8 4 8.5 6"/><path d="M19 10c1.5-1 2.5-3.5 1.5-5.5S16 4 15.5 6"/><circle cx="12" cy="13" r="7"/><circle cx="9.5" cy="12" r=".9" fill="currentColor"/><circle cx="14.5" cy="12" r=".9" fill="currentColor"/><path d="M11 15.5h2l-1 1z" fill="currentColor"/>')
};

// src/frontend.ts
function setup(ctx) {
  const removeStyle = ctx.dom.addStyle(STYLES);
  const tab = ctx.ui.registerDrawerTab({
    id: "lumisheet",
    title: "LumiSheet",
    shortName: "Sheet",
    iconSvg: I.logo
  });
  const host = tab.root;
  host.style.height = "100%";
  host.classList.add("ls-host");
  const root = document.createElement("div");
  root.className = "ls";
  host.appendChild(root);
  const toastEl = document.createElement("div");
  toastEl.className = "ls-toast";
  toastEl.setAttribute("role", "status");
  toastEl.setAttribute("aria-live", "polite");
  const S = {
    ready: false,
    version: "",
    settings: null,
    defaults: null,
    formats: [],
    projects: [],
    sessions: [],
    connections: [],
    missing: [],
    project: null,
    history: [],
    session: null,
    running: false,
    tab: "sheet",
    expanded: false,
    overlay: null,
    approvals: [],
    composer: { text: "", files: [] },
    openEntries: new Set,
    openChanges: new Set,
    editingProposal: new Map,
    commentDraft: null,
    showResolved: false,
    hFilter: "all",
    hSearch: "",
    sessionScope: "project",
    armed: null,
    menu: null,
    storageUsed: null,
    askPicks: new Map,
    openTools: new Set,
    openReasoning: new Set,
    error: "",
    activeCardId: null,
    relSel: null,
    relDraft: { from: "", to: "", label: "", reciprocal: true },
    outCardId: null,
    renaming: null,
    editingMsg: null,
    activeBookId: null,
    relView: { z: 1, cx: 320, cy: 205, tall: false },
    closedReasoning: new Set,
    planNext: false,
    compacting: false
  };
  const send = (m) => ctx.sendToBackend(m);
  let reqN = 0;
  const waiting = new Map;
  function request(type, payload = {}) {
    const requestId = "r" + ++reqN;
    return new Promise((res) => {
      waiting.set(requestId, res);
      send({ type, requestId, ...payload });
    });
  }
  const pend = new Map;
  function sendEdit(target) {
    const e = pend.get(target);
    if (!e)
      return;
    clearTimeout(e.timer);
    pend.delete(target);
    send({ type: "edit_text", projectId: e.projectId, target, value: e.value });
  }
  function editText(target, value) {
    const p = S.project;
    if (!p)
      return;
    const nm = /^card:([^:]+):name$/.exec(target);
    if (nm && p.cards[0]?.id === nm[1]) {
      const before = p.cards[0].card.name;
      if (p.name === "Untitled project" || p.name === before)
        p.name = value.trim() || "Untitled project";
    }
    writeTarget(p, target, value);
    const old = pend.get(target);
    if (old)
      clearTimeout(old.timer);
    pend.set(target, { value, projectId: p.id, timer: setTimeout(() => sendEdit(target), 450) });
  }
  function flushEdits() {
    for (const t of [...pend.keys()])
      sendEdit(t);
  }
  let toastTimer;
  function toast(text, bad = false) {
    toastEl.textContent = text;
    toastEl.classList.toggle("bad", bad);
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), bad ? 4200 : 2200);
  }
  const fmtOf = (c) => S.formats.find((f) => f.id === c.formatId);
  const ac = (p) => cardById(p, S.activeCardId) ?? p.cards[0];
  const ab = (p) => bookById(p, S.activeBookId) ?? p.lorebooks[0];
  const wide = () => S.expanded && window.innerWidth >= 1050;
  const proposalFor = (p, target) => p.proposals.find((x) => x.target === target);
  function lastAuthors() {
    const m = new Map;
    for (const c of S.history)
      if (c.kind === "text" && !c.reverted)
        m.set(c.target, c.author);
    return m;
  }
  function armBtn(key, label, act, extra = "", cls = "ls-btn small danger") {
    const on = S.armed === key;
    return `<button class="${cls}${on ? " armed" : ""}" data-act="${on ? act : "arm"}" data-arm="${esc(key)}" ${extra}>${on ? "Sure?" : label}</button>`;
  }
  function autosize(el) {
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight + 2, 4000) + "px";
  }
  function download(name, mime, text, base64) {
    let blob;
    if (base64) {
      const bin = atob(base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0;i < bin.length; i++)
        bytes[i] = bin.charCodeAt(i);
      blob = new Blob([bytes], { type: mime });
    } else
      blob = new Blob([text ?? ""], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast(`Downloaded ${name}`);
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast("Copied");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        toast("Copied");
      } catch {
        toast("Copy was blocked by the browser", true);
      }
      ta.remove();
    }
  }
  async function pick(accept, multiple) {
    const up = ctx.uploads;
    if (up?.pickFile)
      return up.pickFile({ accept, multiple, maxSizeBytes: 40 * 1024 * 1024 });
    return new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = accept.join(",");
      input.multiple = multiple;
      input.onchange = async () => {
        const out = [];
        for (const f of Array.from(input.files ?? []))
          out.push({ name: f.name, mimeType: f.type, sizeBytes: f.size, bytes: new Uint8Array(await f.arrayBuffer()) });
        resolve(out);
      };
      input.click();
    });
  }
  function guessMime(name, mime) {
    if (mime)
      return mime;
    if (/\.png$/i.test(name))
      return "image/png";
    if (/\.jpe?g$/i.test(name))
      return "image/jpeg";
    if (/\.webp$/i.test(name))
      return "image/webp";
    if (/\.gif$/i.test(name))
      return "image/gif";
    if (/\.json$/i.test(name))
      return "application/json";
    if (/\.md$/i.test(name))
      return "text/markdown";
    return "text/plain";
  }
  function snapFocus() {
    const el = document.activeElement;
    if (!el || !root.contains(el))
      return null;
    const key = el.getAttribute("data-fkey");
    if (!key)
      return null;
    let start = null, end = null;
    try {
      start = el.selectionStart;
      end = el.selectionEnd;
    } catch {}
    return { key, start, end, scroll: el.scrollTop };
  }
  function restoreFocus(f) {
    if (!f)
      return;
    const el = root.querySelector(`[data-fkey="${CSS.escape(f.key)}"]`);
    if (!el)
      return;
    el.focus({ preventScroll: true });
    try {
      if (f.start !== null)
        el.setSelectionRange(f.start, f.end ?? f.start);
    } catch {}
    el.scrollTop = f.scroll;
  }
  function render() {
    const f = snapFocus();
    const mainScroll = root.querySelector('[data-pane="main"]')?.scrollTop ?? 0;
    const thread = root.querySelector(".ls-thread-list");
    const threadAtBottom = !thread || stick;
    const threadScroll = thread?.scrollTop ?? 0;
    const overlayScroll = root.querySelector(".ls-obody")?.scrollTop ?? 0;
    root.classList.toggle("expanded", S.expanded);
    root.classList.toggle("wide", wide());
    if (S.tab === "doodle" && wide())
      S.tab = "sheet";
    root.innerHTML = head() + banners() + `<div class="ls-main"><div class="ls-pane" data-pane="main">${S.tab === "doodle" ? doodlePane() : body()}</div>${wide() ? `<div class="ls-side">${doodlePane()}</div>` : ""}</div>` + overlayHtml();
    root.appendChild(toastEl);
    const main = root.querySelector('[data-pane="main"]');
    if (main)
      main.scrollTop = mainScroll;
    const t2 = root.querySelector(".ls-thread-list");
    if (t2)
      t2.scrollTop = threadAtBottom ? t2.scrollHeight : threadScroll;
    const ob = root.querySelector(".ls-obody");
    if (ob)
      ob.scrollTop = overlayScroll;
    root.querySelectorAll("textarea.ls-text, .ls-cbox textarea, .ls-review textarea, textarea.ls-msg-edit").forEach(autosize);
    restoreFocus(f);
    const badge = badgeCount() ? String(badgeCount()) : null;
    if (badge !== lastBadge) {
      lastBadge = badge;
      tab.setBadge(badge);
    }
  }
  let lastBadge = null;
  const vv = window.visualViewport;
  function fitKeyboard() {
    if (!vv)
      return;
    const r = root.getBoundingClientRect();
    const visibleBottom = vv.offsetTop + vv.height;
    const hidden = Math.max(0, Math.round(r.bottom - visibleBottom));
    const kb = hidden > 60 ? hidden : 0;
    if (root.style.getPropertyValue("--ls-kb") !== kb + "px")
      root.style.setProperty("--ls-kb", kb + "px");
    if (kb) {
      const el = document.activeElement;
      if (el && root.contains(el) && el.closest(".ls-composer"))
        requestAnimationFrame(() => el.scrollIntoView({ block: "nearest" }));
    }
  }
  vv?.addEventListener("resize", fitKeyboard);
  vv?.addEventListener("scroll", fitKeyboard);
  root.addEventListener("focusin", () => setTimeout(fitKeyboard, 300));
  root.addEventListener("focusout", () => setTimeout(fitKeyboard, 300));
  let pendingFocus = null;
  let stick = true;
  root.addEventListener("scroll", (e) => {
    const el = e.target;
    if (el?.classList?.contains("ls-thread-list"))
      stick = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  }, true);
  function renderThreadOnly() {
    const lists = root.querySelectorAll(".ls-thread-list");
    if (!lists.length) {
      render();
      return;
    }
    const sess = S.session;
    const last = sess?.messages[sess.messages.length - 1];
    lists.forEach((el) => {
      const keep = el.scrollTop;
      const reason = last ? el.querySelector(`[data-rb="${CSS.escape(last.id)}"]`) : null;
      const reasonAtEnd = !reason || reason.scrollHeight - reason.scrollTop - reason.clientHeight < 30;
      const node = last ? el.querySelector(`[data-mid="${CSS.escape(last.id)}"]`) : null;
      if (node && last && last.role === "assistant" && !S.approvals.length)
        node.outerHTML = doodleMsg(last, true);
      else
        el.innerHTML = threadHtml();
      if (stick)
        el.scrollTop = el.scrollHeight;
      else
        el.scrollTop = keep;
      const rb = last ? el.querySelector(`[data-rb="${CSS.escape(last.id)}"]`) : null;
      if (rb && reasonAtEnd)
        rb.scrollTop = rb.scrollHeight;
    });
    const btn = root.querySelector('[data-act="send"],[data-act="stop"]');
    if (btn) {
      btn.outerHTML = sendBtn();
    }
  }
  function badgeCount() {
    return (S.project?.proposals.length ?? 0) + S.approvals.length + (pendingAsk() ? 1 : 0);
  }
  function pendingAsk() {
    const m = S.session?.messages[S.session.messages.length - 1];
    return m?.ask && !m.ask.answers ? m.ask : null;
  }
  function head() {
    const p = S.project;
    const sub = !p ? "" : p.cards.length > 1 ? `${p.cards.length} cards` : p.cards[0]?.mode === "edit" && p.cards[0].characterName ? `editing ${p.cards[0].characterName}` : "new card";
    const props = p?.proposals.length ?? 0;
    const loreProps = p ? p.proposals.filter((x) => x.target.startsWith("lore:")).length : 0;
    const relProps = p ? p.proposals.filter((x) => x.target.startsWith("rel:") || x.target.startsWith("node:")).length : 0;
    const sheetProps = props - loreProps - relProps;
    const openComments = p ? p.comments.filter((c) => !c.resolved).length : 0;
    const tabs = [
      ["sheet", "Sheet", I.sheet, sheetProps ? `<span class="ls-badge">${sheetProps}</span>` : ""],
      ["lore", "Lore", I.book, loreProps ? `<span class="ls-badge">${loreProps}</span>` : ""],
      ["rel", "Links", I.graph, relProps ? `<span class="ls-badge">${relProps}</span>` : ""],
      ["output", "Output", I.eye, openComments ? `<span class="ls-badge blue">${openComments}</span>` : ""],
      ["doodle", "Doodle", I.paw, S.approvals.length || pendingAsk() ? `<span class="ls-badge">!</span>` : S.running ? '<span class="ls-dot" style="color:var(--ls-doodle)"></span>' : ""],
      ["history", "History", I.clock, ""]
    ];
    return `<div class="ls-head"><div class="ls-headrow">
      <span class="ls-logo">${I.logo}</span>
      <button class="ls-projbtn" data-act="open-projects" title="Switch project">
        <span class="ls-projname">${esc(p ? p.name : "LumiSheet")}</span><span class="ls-projsub">${esc(sub)}</span>${I.down}
      </button>
      <button class="ls-icon" data-act="toggle-expand" title="${S.expanded ? "Back to the sidebar (Esc)" : "Fullscreen"}">${S.expanded ? I.collapse : I.expand}</button>
      <button class="ls-icon" data-act="open-settings" title="Settings">${I.gear}</button>
    </div>
    <div class="ls-tabs" role="tablist">${tabs.filter((t) => !(t[0] === "doodle" && wide())).map(([id, label, icon, badge]) => `<button class="ls-tab${S.tab === id ? " on" : ""}" data-act="tab" data-tab="${id}" role="tab" aria-selected="${S.tab === id}">${icon}<span class="ls-tablabel">${label}</span>${badge}</button>`).join("")}</div>
    </div>`;
  }
  function banners() {
    const out = [];
    if (S.missing.length)
      out.push(`<div class="ls-banner">LumiSheet is missing permissions: <b>${esc(S.missing.join(", "))}</b>. Grant them in the Extensions panel, then reload.</div>`);
    if (S.error)
      out.push(`<div class="ls-banner"><span>${esc(S.error)}</span><button class="ls-btn small ghost" data-act="dismiss-error">${I.x}</button></div>`);
    return out.join("");
  }
  function body() {
    if (!S.ready)
      return `<div class="ls-doc"><p class="ls-empty">Loading…</p></div>`;
    if (!S.project)
      return noProject();
    if (S.tab === "lore")
      return loreTab(S.project);
    if (S.tab === "output")
      return outputTab(S.project);
    if (S.tab === "rel")
      return relTab(S.project);
    if (S.tab === "history")
      return historyTab(S.project);
    return sheetTab(S.project);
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
      ${S.projects.length ? `<p style="margin-top:22px"><button class="ls-btn ghost" data-act="open-projects">Open an existing project (${S.projects.length})</button></p>` : ""}
    </div>`;
  }
  function commentsFor(p, target) {
    const list = p.comments.filter((c) => c.target === target && (S.showResolved || !c.resolved));
    let out = list.map((c) => threadHtml1(c)).join("");
    if (S.commentDraft?.target === target) {
      out += `<div class="ls-thread">${S.commentDraft.quote ? `<div class="ls-quote">${esc(S.commentDraft.quote)}</div>` : ""}
        <div class="ls-cform"><input class="ls-input" data-fkey="cdraft" data-role="comment-draft" placeholder="Comment for you and Doodle…"><button class="ls-btn small primary" data-act="comment-save">Comment</button><button class="ls-btn small ghost" data-act="comment-cancel">Cancel</button></div></div>`;
    }
    return out;
  }
  function threadHtml1(c) {
    return `<div class="ls-thread${c.resolved ? " resolved" : ""}">
      ${c.quote ? `<div class="ls-quote">${esc(c.quote)}</div>` : ""}
      ${c.thread.map((m) => `<div class="ls-cmsg ${m.author}"><b>${m.author === "doodle" ? "Doodle" : "You"}</b> <span class="ls-sub">${timeAgo(m.ts)}</span><div>${esc(m.text)}</div></div>`).join("")}
      <div class="ls-cform"><input class="ls-input" data-fkey="creply-${c.id}" data-role="comment-reply" data-id="${c.id}" placeholder="Reply…">
        <button class="ls-btn small ghost" data-act="comment-resolve" data-id="${c.id}" data-resolved="${!c.resolved}">${c.resolved ? "Reopen" : I.check + " Resolve"}</button>
        ${armBtn("cdel:" + c.id, I.trash, "comment-delete", `data-id="${c.id}"`, "ls-btn small ghost")}</div>
    </div>`;
  }
  function reviewBox(pr) {
    const editing = S.editingProposal.get(pr.id);
    if (editing !== undefined) {
      return `<div class="ls-review"><div class="ls-review-strip">${I.paw} Editing Doodle's suggestion</div>
        <textarea data-fkey="pe-${pr.id}" data-role="proposal-edit" data-id="${pr.id}">${esc(editing)}</textarea>
        <div class="ls-review-actions"><button class="ls-btn small primary" data-act="proposal-keep-edited" data-id="${pr.id}">${I.check} Keep my version</button><button class="ls-btn small ghost" data-act="proposal-edit-cancel" data-id="${pr.id}">Back</button></div></div>`;
    }
    return `<div class="ls-review">
      <div class="ls-review-strip">${I.paw} Doodle suggests${pr.reason ? `: ${esc(pr.reason)}` : ""} <span class="ls-grow"></span><span class="ls-sub">${timeAgo(pr.ts)}</span></div>
      <div class="ls-review-body">${diffHtml(pr.before, pr.after)}</div>
      <div class="ls-review-actions">
        <button class="ls-btn small primary" data-act="proposal-keep" data-id="${pr.id}">${I.check} Keep</button>
        <button class="ls-btn small" data-act="proposal-decline" data-id="${pr.id}">Not this one</button>
        <button class="ls-btn small ghost" data-act="proposal-edit" data-id="${pr.id}">${I.edit} Edit</button>
      </div></div>`;
  }
  function textBlock(p, target, o, authors) {
    const value = readTarget(p, target) ?? "";
    const pr = proposalFor(p, target);
    const who = authors.get(target);
    const chip = !pr ? suggestChip(p, target, S.settings?.tokenBudget ?? null) : null;
    const tok = estTokens(value);
    const title = o.titleTarget ? `<input class="ls-btitle" data-fkey="${o.titleTarget}" data-target="${o.titleTarget}" value="${esc(readTarget(p, o.titleTarget) ?? "")}" placeholder="Section title">` : `<span class="ls-blabel">${esc(o.label ?? targetLabel(p, target))}</span>`;
    return `<div class="ls-block${who ? " by-" + who : ""}" ${o.blockId ? `id="${o.blockId}"` : ""} data-block="${esc(target)}">
      <div class="ls-bhead">${title}
        <span class="ls-tok" data-tok-for="${esc(target)}">${tok ? `~${fmtTok(tok)}` : ""}</span>
        <span class="ls-btools">
          <button class="ls-icon" data-act="ask-doodle" data-for="${esc(target)}" title="Ask Doodle about this">${I.sparkle}</button>
          <button class="ls-icon" data-act="comment" data-for="${esc(target)}" title="Comment (select text first to quote it)">${I.comment}</button>
          ${o.tools ?? ""}
        </span>
      </div>
      ${o.hint ? `<p class="ls-hint">${esc(o.hint)}</p>` : ""}
      ${pr ? reviewBox(pr) : `<textarea class="ls-text" rows="${o.minRows ?? 2}" data-fkey="${esc(target)}" data-target="${esc(target)}" placeholder="${esc(o.placeholder ?? "")}">${esc(value)}</textarea>`}
      ${chip ? `<button class="ls-chip${chip.quiet ? " quiet" : ""}" data-act="chip" data-draft="${esc(chip.draft)}">${I.sparkle} ${esc(chip.label)}</button>` : ""}
      ${commentsFor(p, target)}
    </div>`;
  }
  function group(title, right = "") {
    return `<div class="ls-group"><h3>${esc(title)}</h3><span class="ls-line"></span>${right}</div>`;
  }
  function avatarBg(c) {
    return c.avatar ? `style="background-image:url('${c.avatar.replace(/'/g, "%27")}')"` : "";
  }
  function cardStrip(p, active, act = "card-pick") {
    const props = (c) => p.proposals.filter((x) => cardOfTarget(p, x.target)?.id === c.id).length;
    const pills = p.cards.map((c) => `<button class="ls-cpill${c.id === active.id ? " on" : ""}" data-act="${act}" data-id="${c.id}" title="${esc(cardDisplayName(c))}">
        <span class="ls-cpill-av${c.avatar ? " has" : ""}" ${avatarBg(c)}>${c.avatar ? "" : esc(cardDisplayName(c).slice(0, 1).toUpperCase())}</span>
        <span class="ls-cpill-name">${esc(cardDisplayName(c))}</span>${props(c) ? `<span class="ls-badge">${props(c)}</span>` : ""}</button>`).join("");
    const add = act === "card-pick" ? `<span style="position:relative;flex:none"><button class="ls-cpill add" data-act="menu" data-menu="add-card" title="Add a card to this project">${I.plus}<span class="ls-cpill-name">Card</span></button>
      ${S.menu === "add-card" ? `<div class="ls-menu right">
        <button data-act="card-add">${I.plus} Blank card</button>
        ${S.formats.some((f) => f.id === "side" && f.enabled) ? `<button data-act="card-add" data-format="side">${I.user} Side character</button>` : ""}
        <button data-act="open-picker" data-mode="add">${I.user} From your library</button>
        <button data-act="import-card" data-into="1">${I.upload} From a card file</button>
        <button data-act="card-duplicate" data-id="${active.id}">${I.copy} Copy of ${esc(cardDisplayName(active))}</button>
      </div>` : ""}</span>` : "";
    return `<div class="ls-cstripwrap"><div class="ls-cstrip" role="tablist" aria-label="Cards in this project">${pills}</div>${add}</div>`;
  }
  function sheetTab(p) {
    const card = ac(p);
    const fmt = fmtOf(card);
    const authors = lastAuthors();
    const compiled = compileProjectCard(p, card, S.formats);
    const total = COMPILED_LABELS.reduce((n, [k]) => n + estTokens(compiledValue(compiled, k)), 0);
    const last = [...S.history].reverse().find((c) => c.kind !== "apply");
    const budget = S.settings?.tokenBudget;
    const hints = new Map((fmt?.sections ?? []).map((s) => [s.title.trim().toLowerCase(), s.hint]));
    const props = p.proposals.filter((x) => !x.target.startsWith("lore:") && !x.target.startsWith("rel:") && !x.target.startsWith("node:"));
    const ci = p.cards.indexOf(card);
    const multi = p.cards.length > 1;
    const cid = card.id;
    const relLines = p.rel.output === "cards" ? relLinesFor(p, cid) : [];
    let html = `<div class="ls-toolbar">
        <select class="ls-select" data-change="format" data-card="${cid}" title="Card format">${S.formats.filter((f) => f.enabled || f.id === card.formatId).map((f) => `<option value="${esc(f.id)}"${f.id === card.formatId ? " selected" : ""}>${esc(f.name)}</option>`).join("")}</select>
        <span class="ls-meta" title="Estimated tokens in the finished card" data-role="total-tok">~${fmtTok(total)} tokens${budget ? ` / ${fmtTok(budget)}` : ""}</span>
        <span class="ls-grow"></span>
        <button class="ls-btn small primary" data-act="open-apply" title="Save to your Lumiverse library">${I.apply}<span class="ls-lbl">Apply</span></button>
      </div>
      ${cardStrip(p, card)}
      <div class="ls-doc">
      <div class="ls-cardhead">
        <button class="ls-avatar${card.avatar ? " has" : ""}" data-act="pick-avatar" data-card="${cid}" title="${card.avatar ? "Change avatar" : "Add an avatar image"}" ${avatarBg(card)}>${card.avatar ? "" : I.image}</button>
        <div class="ls-cardhead-main">
          <input class="ls-title" data-fkey="card:${cid}:name" data-target="card:${cid}:name" value="${esc(card.card.name)}" placeholder="Character name">
          <div class="ls-byline">
            ${card.mode === "edit" && card.characterId ? `<span class="ls-meta">${I.link} Editing <b>${esc(card.characterName || card.card.name)}</b></span>
                 <button class="ls-link" data-act="open-picker" data-mode="edit">Change</button>
                 ${S.armed === "unlink:" + cid ? `<button class="ls-link danger" data-act="unlink-character" data-card="${cid}">Sure? Make it a new card</button>` : `<button class="ls-link" data-act="arm" data-arm="unlink:${cid}">Make it new</button>`}` : `<span class="ls-meta">${I.plus} New card</span>
                 <button class="ls-link" data-act="open-picker" data-mode="edit">Load from library</button>`}
            ${card.avatar ? `<button class="ls-link" data-act="remove-avatar" data-card="${cid}">Remove avatar</button>` : ""}
            ${last ? `<span class="ls-meta ${last.author}"><span class="ls-dot"></span>${last.author === "doodle" ? "Doodle" : last.author === "you" ? "You" : "LumiSheet"} · ${timeAgo(last.ts)}</span>` : ""}
          </div>
          ${multi ? `<div class="ls-byline">
            <span class="ls-meta">Card ${ci + 1} of ${p.cards.length}</span>
            <button class="ls-icon" data-act="card-move" data-id="${cid}" data-to="${ci - 1}" title="Move left" ${ci === 0 ? "disabled" : ""}>${I.left}</button>
            <button class="ls-icon" data-act="card-move" data-id="${cid}" data-to="${ci + 1}" title="Move right" ${ci === p.cards.length - 1 ? "disabled" : ""}>${I.right}</button>
            ${S.armed === "card:" + cid ? `<button class="ls-link danger" data-act="card-remove" data-id="${cid}">Sure? Remove this card</button>` : `<button class="ls-link danger" data-act="arm" data-arm="card:${cid}">${I.trash} Remove card</button>`}
          </div>` : ""}
        </div>
      </div>`;
    if (props.length) {
      html += `<div class="ls-waiting"><span class="ls-doodlemark">${I.paw}</span><span class="ls-grow">Doodle has <b>${props.length}</b> suggestion${props.length === 1 ? "" : "s"} waiting${multi ? " across your cards" : " in the fields below"}.</span>
        <button class="ls-btn small" data-act="jump-proposal">Show</button><button class="ls-btn small primary" data-act="proposal-keep-all" data-scope="sheet">Keep all</button></div>`;
    }
    html += group("Description", `${fmt ? `<span class="ls-info" title="${esc(fmt.name)}: ${esc(fmt.doodleNote)}">?</span>` : ""}<span class="ls-seg"><button class="${card.descriptionMode === "sections" ? "on" : ""}" data-act="desc-mode" data-mode="sections" data-card="${cid}">Sections</button><button class="${card.descriptionMode === "raw" ? "on" : ""}" data-act="desc-mode" data-mode="raw" data-card="${cid}">Raw text</button></span>`);
    if (card.descriptionMode === "raw") {
      html += textBlock(p, `raw:${cid}`, { label: "Description", placeholder: "Paste or write the whole description here.", minRows: 6, tools: `<button class="ls-btn small ghost" data-act="split-raw" data-card="${cid}" title="Split by its tags or headers">Sort into sections</button>` }, authors);
    } else {
      card.sections.forEach((s, i) => {
        const tools = `<button class="ls-icon" data-act="sec-up" data-id="${s.id}" title="Move up" ${i === 0 ? "disabled" : ""}>${I.up}</button>
          <button class="ls-icon" data-act="sec-down" data-id="${s.id}" title="Move down" ${i === card.sections.length - 1 ? "disabled" : ""}>${I.down}</button>
          ${armBtn("sec:" + s.id, I.trash, "sec-remove", `data-id="${s.id}" title="Delete section"`, "ls-icon")}`;
        html += textBlock(p, `section:${s.id}:body`, { titleTarget: `section:${s.id}:title`, placeholder: hints.get(s.title.trim().toLowerCase()) || "Write this section…", tools, blockId: `blk-${s.id}` }, authors);
      });
      html += `<button class="ls-add" data-act="sec-add" data-card="${cid}">${I.plus} Add section</button>`;
    }
    if (relLines.length) {
      html += `<div class="ls-relnote">${I.graph}<div><b>Relationships</b> <span class="ls-sub">added from the Links tab</span>
        <ul>${relLines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>
        <button class="ls-btn small ghost" data-act="tab" data-tab="rel">Edit</button></div>`;
    }
    html += group("Greetings");
    html += textBlock(p, `card:${cid}:first_mes`, { label: "First message", placeholder: "The opening message of the chat.", minRows: 4 }, authors);
    card.card.greetings.forEach((g, i) => {
      html += textBlock(p, `greeting:${g.id}`, { label: `Alternate greeting ${i + 1}`, minRows: 3, tools: armBtn("gr:" + g.id, I.trash, "greeting-remove", `data-id="${g.id}" title="Delete greeting"`, "ls-icon") }, authors);
    });
    html += `<button class="ls-add" data-act="greeting-add" data-card="${cid}">${I.plus} Add alternate greeting</button>`;
    html += group("Card details");
    const f = card.card;
    html += `<details class="ls-details" ${f.personality || f.scenario || f.mes_example ? "open" : ""}><summary>Personality, scenario and example dialogue</summary>
      ${textBlock(p, `card:${cid}:personality`, { label: "Personality summary", placeholder: "A short summary. Many cards leave this empty and keep it in the description." }, authors)}
      ${textBlock(p, `card:${cid}:scenario`, { label: "Scenario", placeholder: "The situation the chat starts in." }, authors)}
      ${textBlock(p, `card:${cid}:mes_example`, { label: "Example dialogue", placeholder: `<START>
{{user}}: …
{{char}}: …`, minRows: 3 }, authors)}
    </details>
    <details class="ls-details"><summary>Tags, creator and advanced fields</summary>
      ${textBlock(p, `card:${cid}:tags`, { label: "Tags", placeholder: "Comma-separated", minRows: 1 }, authors)}
      ${textBlock(p, `card:${cid}:creator`, { label: "Creator", minRows: 1 }, authors)}
      ${textBlock(p, `card:${cid}:character_version`, { label: "Version", minRows: 1 }, authors)}
      ${textBlock(p, `card:${cid}:creator_notes`, { label: "Creator notes", placeholder: "Shown to people browsing the card. Not sent to the model." }, authors)}
      ${textBlock(p, `card:${cid}:system_prompt`, { label: "System prompt", placeholder: "Overrides the main prompt when allowed." }, authors)}
      ${textBlock(p, `card:${cid}:post_history_instructions`, { label: "Post-history instructions", placeholder: "Sent after the chat history." }, authors)}
    </details>
    <p class="ls-sub" style="margin-top:20px"><label class="ls-check"><input type="checkbox" data-change="show-resolved" ${S.showResolved ? "checked" : ""}> Show resolved comments</label></p>
    </div>`;
    return html;
  }
  function bookStrip(p, active) {
    const pills = p.lorebooks.map((b) => {
      const props = p.proposals.filter((x) => x.target.startsWith("lore:") && b.entries.some((e) => e.id === x.target.split(":")[1])).length;
      return `<button class="ls-cpill${b.id === active.id ? " on" : ""}" data-act="book-pick" data-id="${b.id}" title="${esc(bookDisplayName(p, b))}">
        <span class="ls-cpill-av">${I.book}</span><span class="ls-cpill-name">${esc(bookDisplayName(p, b))}</span><span class="ls-sub">${b.entries.length}</span>${props ? `<span class="ls-badge">${props}</span>` : ""}</button>`;
    }).join("");
    const add = `<span style="position:relative;flex:none"><button class="ls-cpill add" data-act="menu" data-menu="add-book" title="Add a lorebook to this project">${I.plus}<span class="ls-cpill-name">Book</span></button>
      ${S.menu === "add-book" ? `<div class="ls-menu right">
        <button data-act="book-add">${I.plus} Blank lorebook</button>
        <button data-act="open-books" data-new="1">${I.folder} From your library</button>
      </div>` : ""}</span>`;
    return `<div class="ls-cstripwrap"><div class="ls-cstrip" role="tablist" aria-label="Lorebooks in this project">${pills}</div>${add}</div>`;
  }
  function loreTab(p) {
    const authors = lastAuthors();
    const book = ab(p);
    const bid = book.id;
    const entries = book.entries;
    const multi = p.lorebooks.length > 1;
    let html = `<div class="ls-toolbar">
        <button class="ls-btn small" data-act="open-books" title="Replace this book's entries with a lorebook from your library">${I.folder}<span class="ls-lbl">Load</span></button>
        <label class="ls-check small" title="Attach this lorebook to every character you apply"><input type="checkbox" data-change="lore-link" data-book="${bid}" ${book.linkToCharacter ? "checked" : ""}> Attach</label>
        <span class="ls-meta">${entries.length} entr${entries.length === 1 ? "y" : "ies"} · ~${fmtTok(entries.reduce((n, e) => n + estTokens(e.content), 0))}</span>
        <span class="ls-grow"></span>
        <button class="ls-btn small primary" data-act="open-apply">${I.apply}<span class="ls-lbl">Apply</span></button>
      </div>
      ${bookStrip(p, book)}
      <div class="ls-doc">
      <input class="ls-title" data-fkey="lorebook:${bid}:name" data-target="lorebook:${bid}:name" value="${esc(book.name)}" placeholder="${esc(bookDisplayName(p, { ...book, name: "" }))}">
      <div class="ls-byline">
        ${book.worldBookId ? `<span class="ls-meta">${I.link} Synced with a library lorebook</span>${S.armed === "detach:" + bid ? `<button class="ls-link danger" data-act="unlink-lorebook" data-book="${bid}">Sure? Detach</button>` : `<button class="ls-link" data-act="arm" data-arm="detach:${bid}">Detach</button>`}` : `<span class="ls-meta">${I.plus} A new lorebook is made when you apply</span>`}
        ${multi ? S.armed === "book:" + bid ? `<button class="ls-link danger" data-act="book-remove" data-book="${bid}">Sure? Remove this lorebook and its ${entries.length} entr${entries.length === 1 ? "y" : "ies"}</button>` : `<button class="ls-link danger" data-act="arm" data-arm="book:${bid}">${I.trash} Remove lorebook</button>` : ""}
      </div>`;
    const props = p.proposals.filter((x) => x.target.startsWith("lore:") && entries.some((e) => e.id === x.target.split(":")[1]));
    if (props.length)
      html += `<div class="ls-waiting"><span class="ls-doodlemark">${I.paw}</span><span class="ls-grow">Doodle has <b>${props.length}</b> lore suggestion${props.length === 1 ? "" : "s"} waiting.</span><button class="ls-btn small primary" data-act="proposal-keep-all" data-scope="lore">Keep all</button></div>`;
    if (!entries.length)
      html += `<div class="ls-callout">${I.book}<div>No entries yet. Entries load into the prompt when their keywords come up in chat, or always if you make them constant.</div></div>`;
    entries.forEach((e, i) => {
      const open = S.openEntries.has(e.id);
      const keys = splitKeys(e.keys);
      const hasProp = p.proposals.some((x) => x.target.startsWith(`lore:${e.id}:`));
      html += `<div class="ls-entry${e.disabled ? " disabled" : ""}" id="ent-${e.id}">
        <div class="ls-ehead" data-act="entry-toggle" data-id="${e.id}">
          <span style="color:var(--ls-dim)">${open ? I.down : '<span style="display:inline-block;transform:rotate(-90deg)">' + I.down + "</span>"}</span>
          <span class="ls-etitle">${esc(e.title || "Untitled entry")}</span>
          ${hasProp ? `<span class="ls-badge">${I.paw}</span>` : ""}
          <span class="ls-status${e.constant ? " const" : ""}">${e.disabled ? "Off" : e.constant ? "Always" : "Keywords"}</span>
          <span class="ls-tok">~${fmtTok(estTokens(e.content))}</span>
        </div>
        ${!open && keys.length ? `<div class="ls-ekeys">${keys.slice(0, 8).map((k) => `<span class="ls-key">${esc(k)}</span>`).join("")}${keys.length > 8 ? `<span class="ls-sub">+${keys.length - 8}</span>` : ""}</div>` : ""}
        ${open ? `<div class="ls-ebody">
          <div class="ls-grid" style="grid-template-columns:1fr">
            <label class="ls-field">Title<input class="ls-input" data-fkey="lore:${e.id}:title" data-target="lore:${e.id}:title" value="${esc(e.title)}" placeholder="What this entry is about"></label>
          </div>
          ${textBlock(p, `lore:${e.id}:keys`, { label: "Keywords", placeholder: "Comma-separated words that trigger this entry", minRows: 1 }, authors)}
          ${textBlock(p, `lore:${e.id}:secondary`, { label: "Secondary keywords (optional)", placeholder: "Comma-separated", minRows: 1 }, authors)}
          ${textBlock(p, `lore:${e.id}:content`, { label: "Content", placeholder: "What the model should know when this triggers.", minRows: 4 }, authors)}
          <details class="ls-details"><summary>Activation and placement</summary><div class="ls-grid">
            <label class="ls-check"><input type="checkbox" data-change="entry-opt" data-id="${e.id}" data-key="constant" ${e.constant ? "checked" : ""}> Always active</label>
            <label class="ls-check"><input type="checkbox" data-change="entry-opt" data-id="${e.id}" data-key="disabled" ${e.disabled ? "checked" : ""}> Disabled</label>
            <label class="ls-check"><input type="checkbox" data-change="entry-opt" data-id="${e.id}" data-key="caseSensitive" ${e.caseSensitive ? "checked" : ""}> Case sensitive</label>
            <label class="ls-check"><input type="checkbox" data-change="entry-opt" data-id="${e.id}" data-key="wholeWords" ${e.wholeWords ? "checked" : ""}> Whole words only</label>
            <label class="ls-field">Insert<select class="ls-input" data-change="entry-opt" data-id="${e.id}" data-key="position">${LORE_POSITIONS.map(([v, l]) => `<option value="${v}"${e.position === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
            <label class="ls-field">Chat depth<input class="ls-input" type="number" min="0" data-change="entry-opt" data-id="${e.id}" data-key="depth" value="${e.depth}" ${e.position === 4 ? "" : "disabled"}></label>
            <label class="ls-field">Order<input class="ls-input" type="number" data-change="entry-opt" data-id="${e.id}" data-key="order" value="${e.order}"></label>
            <label class="ls-field">Chance %<input class="ls-input" type="number" min="0" max="100" data-change="entry-opt" data-id="${e.id}" data-key="probability" value="${e.probability}"></label>
            <label class="ls-field">Secondary logic<select class="ls-input" data-change="entry-opt" data-id="${e.id}" data-key="selectiveLogic">${SELECTIVE_LOGIC.map(([v, l]) => `<option value="${v}"${e.selectiveLogic === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
          </div></details>
          <div class="ls-row" style="margin-top:8px">
            <span class="ls-sub">Template: ${esc(LORE_TEMPLATES.find((t) => t.id === e.template)?.label ?? "Blank")}${e.remoteId ? " · synced" : ""}</span>
            <span class="ls-grow"></span>
            <button class="ls-btn small ghost" data-act="entry-up" data-id="${e.id}" ${i === 0 ? "disabled" : ""}>${I.up}</button>
            <button class="ls-btn small ghost" data-act="entry-down" data-id="${e.id}" ${i === entries.length - 1 ? "disabled" : ""}>${I.down}</button>
            ${multi ? `<select class="ls-select" style="max-width:130px" data-change="entry-book" data-id="${e.id}" title="Move to another lorebook"><option value="">Move to…</option>${p.lorebooks.filter((b) => b.id !== bid).map((b) => `<option value="${b.id}">${esc(bookDisplayName(p, b))}</option>`).join("")}</select>` : ""}
            ${armBtn("ent:" + e.id, `${I.trash} Delete`, "entry-remove", `data-id="${e.id}"`)}
          </div>
        </div>` : ""}
      </div>`;
    });
    html += `<div style="position:relative"><button class="ls-add" data-act="menu" data-menu="add-entry">${I.plus} Add entry</button>
      ${S.menu === "add-entry" ? `<div class="ls-menu">${LORE_TEMPLATES.map((t) => `<button data-act="entry-add" data-template="${t.id}">${esc(t.label)}</button>`).join("")}</div>` : ""}</div>
    </div>`;
    return html;
  }
  const GW = 640, GH = 420;
  function relIds(p) {
    return [...p.cards.map((c) => c.id), ...p.rel.nodes.map((n) => n.id)];
  }
  function autoLayout(p, force = false) {
    const ids = relIds(p);
    const out = {};
    const n = ids.length;
    const slot = (i, m) => {
      const a = -Math.PI / 2 + 2 * Math.PI * i / m + (m === 2 ? Math.PI / 2 : 0);
      return { x: Math.round(GW / 2 + Math.cos(a) * 240), y: Math.round(GH / 2 - 12 + Math.sin(a) * 150) };
    };
    const fresh = [];
    ids.forEach((id, i) => {
      const keep = !force && p.rel.pos[id];
      if (keep)
        out[id] = keep;
      else if (n === 1)
        out[id] = { x: GW / 2, y: GH / 2 - 10 };
      else if (force || !Object.keys(p.rel.pos).length)
        out[id] = slot(i, n);
      else
        fresh.push(id);
    });
    for (const id of fresh) {
      let best = slot(0, 24), bestD = -1;
      for (let k = 0;k < 24; k++) {
        const c = slot(k, 24);
        const d = Math.min(...Object.values(out).map((o) => Math.hypot(o.x - c.x, o.y - c.y)), 9999);
        if (d > bestD) {
          bestD = d;
          best = c;
        }
      }
      out[id] = best;
    }
    return out;
  }
  function graphScale() {
    const w = root.querySelector(".ls-doc")?.clientWidth || root.clientWidth || GW;
    return Math.min(2, Math.max(1, GW / Math.max(w, 200)));
  }
  function graphView() {
    const w = Math.max(220, (root.querySelector(".ls-doc")?.clientWidth || root.clientWidth || GW) - (S.expanded ? 48 : 24));
    const h = S.relView.tall ? Math.max(320, Math.round((root.clientHeight || window.innerHeight) - 210)) : Math.round(Math.min(w * 0.72, 470));
    const v = S.relView;
    const vbW = (GW + 100) / v.z * Math.max(1, w / h / ((GW + 100) / (GH + 40)));
    const vbH = vbW * h / w;
    return { w, h, x: v.cx - vbW / 2, y: v.cy - vbH / 2, vbW, vbH };
  }
  function relSvg(p) {
    const pos = autoLayout(p);
    const k = graphScale();
    const gv = graphView();
    const nodeR = Math.round(26 * k);
    const lines = p.rel.links.map((l) => {
      const a = pos[l.from], b = pos[l.to];
      if (!a || !b)
        return "";
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const twin = p.rel.links.some((o) => o !== l && o.from === l.to && o.to === l.from);
      const bend = twin ? 28 : 0;
      const x1 = a.x + ux * (nodeR + 2), y1 = a.y + uy * (nodeR + 2);
      const x2 = b.x - ux * (nodeR + 6), y2 = b.y - uy * (nodeR + 6);
      const cx = (x1 + x2) / 2 - uy * bend, cy = (y1 + y2) / 2 + ux * bend;
      const mx = (x1 + 2 * cx + x2) / 4, my = (y1 + 2 * cy + y2) / 4;
      const label = l.label.trim() || "related";
      const short = label.length > 22 ? label.slice(0, 21) + "…" : label;
      const w = (short.length * 6.4 + 14) * k;
      return `<g class="ls-gl" data-act="rel-focus" data-id="${l.id}">
        <path d="M${x1},${y1} Q${cx},${cy} ${x2},${y2}" class="ls-gline${l.reciprocal ? " two" : ""}" marker-end="url(#ls-arrow)" ${l.reciprocal ? 'marker-start="url(#ls-arrow-s)"' : ""}/>
        <rect x="${mx - w / 2}" y="${my - 10 * k}" width="${w}" height="${20 * k}" rx="${10 * k}" class="ls-glbg"/>
        <text x="${mx}" y="${my + 4 * k}" text-anchor="middle" class="ls-gltext" data-lbl="${l.id}">${esc(short)}</text>
      </g>`;
    }).join("");
    const nodes = relIds(p).map((id) => {
      const c = cardById(p, id);
      const q = pos[id];
      const name = nodeName(p, id);
      const short = name.length > 16 ? name.slice(0, 15) + "…" : name;
      const sel = S.relSel === id || S.relDraft.from === id || S.relDraft.to === id;
      const clip = `ls-clip-${id}`;
      return `<g class="ls-gn${c ? " card" : " person"}${sel ? " sel" : ""}" data-node="${id}" transform="translate(${q.x},${q.y})" tabindex="0" role="button" aria-label="${esc(name)}">
        <circle r="${nodeR}" class="ls-gcirc"/>
        ${c?.avatar ? `<clipPath id="${clip}"><circle r="${nodeR - 3}"/></clipPath><image href="${esc(c.avatar)}" x="${-nodeR + 3}" y="${-nodeR + 3}" width="${(nodeR - 3) * 2}" height="${(nodeR - 3) * 2}" clip-path="url(#${clip})" preserveAspectRatio="xMidYMid slice"/>` : `<text y="${6 * k}" text-anchor="middle" class="ls-ginit">${esc(name.slice(0, 1).toUpperCase())}</text>`}
        <text y="${nodeR + 16 * k}" text-anchor="middle" class="ls-gname" data-nm="${id}">${esc(short)}</text>
      </g>`;
    }).join("");
    return `<svg class="ls-graph" viewBox="${gv.x.toFixed(1)} ${gv.y.toFixed(1)} ${gv.vbW.toFixed(1)} ${gv.vbH.toFixed(1)}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Relationship map" style="--k:${k.toFixed(2)};height:${gv.h}px">
      <defs>
        <marker id="ls-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="ls-garrow"/></marker>
        <marker id="ls-arrow-s" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="ls-garrow"/></marker>
      </defs>
      ${lines}${nodes}
    </svg>`;
  }
  function relTab(p) {
    const ids = relIds(p);
    const opt = (sel) => `<option value="">Pick someone</option>${ids.map((id) => `<option value="${id}"${id === sel ? " selected" : ""}>${esc(nodeName(p, id))}${cardById(p, id) ? "" : " (person)"}</option>`).join("")}`;
    const d = S.relDraft;
    const props = p.proposals.filter((x) => x.target.startsWith("rel:") || x.target.startsWith("node:"));
    const authors = lastAuthors();
    let html = `<div class="ls-toolbar">
        <label class="ls-field inline" title="How the map ends up in what you apply"><span class="ls-lbl">Export to</span>
          <select class="ls-select" data-change="rel-output">
            <option value="cards"${p.rel.output === "cards" ? " selected" : ""}>Each card</option>
            <option value="lore"${p.rel.output === "lore" ? " selected" : ""}>Lorebook entry</option>
            <option value="none"${p.rel.output === "none" ? " selected" : ""}>Planning only</option>
          </select></label>
        <span class="ls-grow"></span>
        <button class="ls-btn small ghost" data-act="rel-arrange" title="Lay everyone out in a circle again">${I.graph}<span class="ls-lbl">Tidy</span></button>
        <button class="ls-btn small" data-act="rel-ask" title="Have Doodle ask about missing links">${I.paw}<span class="ls-lbl">Ask Doodle</span></button>
      </div>
      <div class="ls-doc">
      <h1 class="ls-title">Relationships</h1>
      <div class="ls-byline"><span class="ls-meta">${p.cards.length} card${p.cards.length === 1 ? "" : "s"} · ${p.rel.nodes.length} other ${p.rel.nodes.length === 1 ? "person" : "people"} · ${p.rel.links.length} link${p.rel.links.length === 1 ? "" : "s"}</span></div>`;
    if (props.length)
      html += `<div class="ls-waiting"><span class="ls-doodlemark">${I.paw}</span><span class="ls-grow">Doodle has <b>${props.length}</b> suggestion${props.length === 1 ? "" : "s"} on the map.</span><button class="ls-btn small primary" data-act="proposal-keep-all" data-scope="rel">Keep all</button></div>`;
    html += `<div class="ls-graphwrap${S.relView.tall ? " tall" : ""}">${relSvg(p)}
      <div class="ls-gzoom">
        <button class="ls-icon" data-act="g-zoom" data-d="1.25" title="Zoom in">${I.plus}</button>
        <button class="ls-icon" data-act="g-zoom" data-d="0.8" title="Zoom out"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 12h14"/></svg></button>
        <button class="ls-icon" data-act="g-fit" title="Fit everyone in view">${I.graph}</button>
        <button class="ls-icon" data-act="g-tall" title="${S.relView.tall ? "Smaller map" : "Bigger map"}">${S.relView.tall ? I.collapse : I.expand}</button>
      </div>
      <p class="ls-gnote">${S.relSel ? `<b>${esc(nodeName(p, S.relSel))}</b> picked. Tap someone else to link them.` : `Tap two people to link them. Drag people to move them, drag empty space to pan, ${window.matchMedia?.("(pointer: coarse)").matches ? "pinch" : "Ctrl+scroll"} or the buttons to zoom.`}</p></div>`;
    html += `<div class="ls-relbuild">
        <select class="ls-select" data-change="rel-from" aria-label="From">${opt(d.from)}</select>
        <button class="ls-icon" data-act="rel-swapdraft" title="Swap">${I.swap}</button>
        <select class="ls-select" data-change="rel-to" aria-label="To">${opt(d.to)}</select>
        <input class="ls-input" data-fkey="rel-label" data-role="rel-label" placeholder="How they relate, e.g. older sister" value="${esc(d.label)}">
        <label class="ls-check small" title="Both ways, like siblings or rivals. Untick for one-sided feelings."><input type="checkbox" data-change="rel-recip-draft" ${d.reciprocal ? "checked" : ""}> Both ways</label>
        <button class="ls-btn small primary" data-act="rel-add">${I.plus} Link</button>
        ${d.from || d.to ? `<button class="ls-btn small ghost" data-act="rel-clear">Clear</button>` : ""}
      </div>`;
    html += group("Links");
    if (!p.rel.links.length)
      html += `<p class="ls-empty">No links yet. ${p.cards.length < 2 && !p.rel.nodes.length ? "Add another card or a person below, then link them." : "Pick two people above."}</p>`;
    for (const l of p.rel.links) {
      const target = `rel:${l.id}:label`;
      const pr = proposalFor(p, target);
      html += `<div class="ls-rlink${authors.get(target) ? " by-" + authors.get(target) : ""}" id="rl-${l.id}" data-block="${target}">
        <div class="ls-rlhead"><b>${esc(nodeName(p, l.from))}</b><span class="ls-rarrow" title="${l.reciprocal ? "Both ways" : "One way"}">${l.reciprocal ? "↔" : "→"}</span><b>${esc(nodeName(p, l.to))}</b>
          <span class="ls-grow"></span>
          <button class="ls-icon" data-act="rel-recip" data-id="${l.id}" data-value="${!l.reciprocal}" title="${l.reciprocal ? "Make it one-way" : "Make it both ways"}">${l.reciprocal ? "⇄" : "→"}</button>
          <button class="ls-icon" data-act="rel-flip" data-id="${l.id}" title="Flip direction" ${l.reciprocal ? "disabled" : ""}>${I.swap}</button>
          <button class="ls-icon" data-act="comment" data-for="${target}" title="Comment">${I.comment}</button>
          ${armBtn("rl:" + l.id, I.trash, "rel-remove", `data-id="${l.id}" title="Delete link"`, "ls-icon")}
        </div>
        ${pr ? reviewBox(pr) : `<input class="ls-input" data-fkey="${target}" data-target="${target}" value="${esc(l.label)}" placeholder="related">`}
        ${commentsFor(p, target)}
      </div>`;
    }
    html += group("Other people", '<span class="ls-sub">not full cards</span>');
    for (const n of p.rel.nodes) {
      html += `<div class="ls-rperson">
        <input class="ls-input" style="flex:0 1 150px" data-fkey="node:${n.id}:name" data-target="node:${n.id}:name" value="${esc(n.name)}" placeholder="Name">
        <input class="ls-input" style="flex:1" data-fkey="node:${n.id}:note" data-target="node:${n.id}:note" value="${esc(n.note)}" placeholder="Who they are">
        ${armBtn("rn:" + n.id, I.trash, "rel-person-remove", `data-id="${n.id}" title="Remove from the map"`, "ls-icon")}
      </div>`;
    }
    html += `<div class="ls-rperson"><input class="ls-input" style="flex:1" data-fkey="rel-person" data-role="rel-person" placeholder="Add someone (a parent, an ex, a boss…)"><button class="ls-btn small" data-act="rel-person-add">${I.plus} Add</button></div>`;
    const preview = p.rel.output === "lore" ? relText(p) : p.rel.output === "cards" ? p.cards.map((c) => {
      const ls = relLinesFor(p, c.id);
      return ls.length ? `${cardDisplayName(c)}
${ls.map((x) => "- " + x).join(`
`)}` : "";
    }).filter(Boolean).join(`

`) : "";
    if (preview)
      html += group("What gets exported") + `<div class="ls-otext">${esc(preview)}</div>`;
    html += `</div>`;
    return html;
  }
  function fitGraph(p) {
    const pos = Object.values(autoLayout(p));
    if (!pos.length) {
      S.relView = { ...S.relView, z: 1, cx: GW / 2, cy: GH / 2 };
      return;
    }
    const xs = pos.map((q) => q.x), ys = pos.map((q) => q.y);
    const minX = Math.min(...xs) - 70, maxX = Math.max(...xs) + 70, minY = Math.min(...ys) - 60, maxY = Math.max(...ys) + 80;
    S.relView = { ...S.relView, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, z: 1 };
    const gv = graphView();
    S.relView.z = Math.max(0.3, Math.min(3, Math.min(gv.vbW / (maxX - minX), gv.vbH / (maxY - minY))));
  }
  function redrawGraph(p) {
    const old = root.querySelector("svg.ls-graph");
    if (!old) {
      render();
      return;
    }
    const holder = document.createElement("div");
    holder.innerHTML = relSvg(p);
    old.replaceWith(holder.firstElementChild);
  }
  function zoomGraph(p, factor, clientX, clientY) {
    const svg = root.querySelector("svg.ls-graph");
    const v = S.relView;
    const nz = Math.max(0.3, Math.min(4, v.z * factor));
    if (svg && clientX !== undefined && clientY !== undefined) {
      const r = svg.getBoundingClientRect();
      const gv = graphView();
      const ux = gv.x + (clientX - r.left) / r.width * gv.vbW;
      const uy = gv.y + (clientY - r.top) / r.height * gv.vbH;
      const f = v.z / nz;
      v.cx = ux + (v.cx - ux) * f;
      v.cy = uy + (v.cy - uy) * f;
    }
    v.z = nz;
    redrawGraph(p);
  }
  root.addEventListener("wheel", (e) => {
    const svg = e.target.closest?.("svg.ls-graph");
    if (!svg || !S.project || !(e.ctrlKey || e.metaKey))
      return;
    e.preventDefault();
    zoomGraph(S.project, Math.exp(-e.deltaY * 0.0025), e.clientX, e.clientY);
  }, { passive: false });
  const touches = new Map;
  let pan = null;
  let pinch = null;
  root.addEventListener("pointerdown", (e) => {
    const svg = e.target.closest?.("svg.ls-graph");
    if (!svg || !S.project)
      return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) {
      const [a, b] = [...touches.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: S.relView.z };
      drag = null;
      pan = null;
      return;
    }
    if (!e.target.closest("[data-node]") && !e.target.closest(".ls-gl")) {
      pan = { sx: e.clientX, sy: e.clientY, cx: S.relView.cx, cy: S.relView.cy, moved: false };
      svg.setPointerCapture?.(e.pointerId);
    }
  });
  root.addEventListener("pointermove", (e) => {
    if (!S.project)
      return;
    if (touches.has(e.pointerId))
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size === 2) {
      const [a, b] = [...touches.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const target = Math.max(0.3, Math.min(4, pinch.z * d / Math.max(pinch.d, 1)));
      zoomGraph(S.project, target / S.relView.z, (a.x + b.x) / 2, (a.y + b.y) / 2);
      return;
    }
    if (!pan)
      return;
    const svg = root.querySelector("svg.ls-graph");
    if (!svg)
      return;
    const r = svg.getBoundingClientRect();
    const gv = graphView();
    const dx = (e.clientX - pan.sx) * gv.vbW / r.width, dy = (e.clientY - pan.sy) * gv.vbH / r.height;
    if (!pan.moved && Math.hypot(e.clientX - pan.sx, e.clientY - pan.sy) < 4)
      return;
    pan.moved = true;
    S.relView.cx = pan.cx - dx;
    S.relView.cy = pan.cy - dy;
    redrawGraph(S.project);
  });
  const endPointer = (e) => {
    touches.delete(e.pointerId);
    if (touches.size < 2)
      pinch = null;
    if (pan) {
      const tap = !pan.moved;
      pan = null;
      if (tap && S.relSel) {
        S.relSel = null;
        render();
      }
    }
  };
  root.addEventListener("pointerup", endPointer);
  root.addEventListener("pointercancel", endPointer);
  let drag = null;
  root.addEventListener("pointerdown", (e) => {
    const g = e.target.closest?.("[data-node]");
    const p = S.project;
    if (!g || !p)
      return;
    const svg = g.ownerSVGElement;
    const pos = autoLayout(p)[g.dataset.node];
    drag = { id: g.dataset.node, sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y, moved: false, svg, g };
    g.setPointerCapture?.(e.pointerId);
  });
  root.addEventListener("pointermove", (e) => {
    if (!drag || !S.project)
      return;
    if (pinch)
      return;
    const r = drag.svg.getBoundingClientRect();
    const scale = graphView().vbW / r.width;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5)
      return;
    const dx = (e.clientX - drag.sx) * scale, dy = (e.clientY - drag.sy) * scale;
    drag.moved = true;
    const x = Math.round(Math.min(GW + 600, Math.max(-600, drag.ox + dx)));
    const y = Math.round(Math.min(GH + 500, Math.max(-500, drag.oy + dy)));
    const p = S.project;
    p.rel.pos = { ...autoLayout(p), [drag.id]: { x, y } };
    const wrap = drag.svg.parentElement;
    if (wrap) {
      const holder = document.createElement("div");
      holder.innerHTML = relSvg(p);
      const fresh = holder.firstElementChild;
      wrap.replaceChild(fresh, drag.svg);
      drag.svg = fresh;
    }
  });
  root.addEventListener("pointerup", () => {
    if (!drag)
      return;
    const d = drag;
    drag = null;
    const p = S.project;
    if (!p)
      return;
    if (d.moved) {
      suppressClick = true;
      setTimeout(() => {
        suppressClick = false;
      }, 0);
      op({ kind: "rel_positions", pos: p.rel.pos });
      return;
    }
    nodeTap(d.id);
  });
  let suppressClick = false;
  function nodeTap(id) {
    if (!S.relSel) {
      S.relSel = id;
      render();
      return;
    }
    if (S.relSel === id) {
      S.relSel = null;
      render();
      return;
    }
    S.relDraft = { ...S.relDraft, from: S.relSel, to: id };
    S.relSel = null;
    render();
    root.querySelector('[data-role="rel-label"]')?.focus();
  }
  function outputTab(p) {
    const card = cardById(p, S.outCardId) ?? ac(p);
    const fmt = fmtOf(card);
    const c = compileProjectCard(p, card, S.formats);
    const cid = card.id;
    const blocks = COMPILED_LABELS.filter(([k]) => k !== "name").map(([k, label]) => ({ k, label, text: compiledValue(c, k) })).filter((b) => b.text.trim());
    const total = blocks.reduce((n, b) => n + estTokens(b.text), 0);
    const loreAll = allEntries(p);
    const loreTok = loreAll.reduce((n, e) => n + estTokens(e.content), 0);
    const relLore = p.rel.output === "lore" && p.rel.links.length ? relText(p) : "";
    let html = `<div class="ls-toolbar">
        <button class="ls-btn small" data-act="copy-all">${I.copy}<span class="ls-lbl">Copy</span></button>
        <button class="ls-btn small" data-act="open-export">${I.download}<span class="ls-lbl">Export</span></button>
        <span class="ls-grow"></span>
        <button class="ls-btn small primary" data-act="open-apply">${I.apply}<span class="ls-lbl">Apply</span></button>
      </div>
      ${p.cards.length > 1 ? cardStrip(p, card, "out-card") : ""}
      <div class="ls-doc">
      <h1 class="ls-title">${esc(c.name || cardDisplayName(card))}</h1>
      <div class="ls-byline">
        <span class="ls-meta">${esc(fmt?.name ?? card.formatId)}</span>
        <span class="ls-meta">~${fmtTok(total)} tokens${loreTok ? ` + ${fmtTok(loreTok)} lore` : ""}</span>
        <span class="ls-meta ${card.lastApplied ? "you" : ""}">${card.lastApplied ? `<span class="ls-dot"></span>Applied ${timeAgo(card.lastApplied.at)}` : "Not applied yet"}</span>
      </div>`;
    if (p.proposals.length)
      html += `<div class="ls-callout warn">${I.paw}<div>${p.proposals.length} suggestion${p.proposals.length === 1 ? " is" : "s are"} not kept yet. This page shows the text as it is now.</div></div>`;
    const openC = p.comments.filter((x) => !x.resolved && x.target.startsWith("out:"));
    if (blocks.length)
      html += `<div class="ls-outline">${blocks.map((b) => `<button class="ls-pill" data-act="jump" data-id="out-${b.k}">${esc(b.label)}</button>`).join("")}${loreAll.length || relLore ? `<button class="ls-pill" data-act="jump" data-id="out-lore">${p.lorebooks.length > 1 ? "Lorebooks" : "Lorebook"}</button>` : ""}</div>`;
    else
      html += `<p class="ls-empty">Nothing written yet. The finished card appears here as you fill in the Sheet.</p>`;
    for (const b of blocks) {
      const target = `out:${cid}:${b.k}`;
      html += `<div class="ls-oblock" id="out-${b.k}">
        <h2>${esc(b.label)} <span class="ls-tok">~${fmtTok(estTokens(b.text))}</span><span class="ls-grow"></span>
          <button class="ls-icon" data-act="comment" data-for="${target}" title="Comment">${I.comment}</button>
          <button class="ls-icon" data-act="copy-field" data-key="${b.k}" data-card="${cid}" title="Copy">${I.copy}</button></h2>
        <div class="ls-otext${b.k === "description" && fmt?.style === "xml" ? " mono" : ""}" data-quote-src="${target}">${esc(b.text)}</div>
        ${commentsFor(p, target)}
      </div>`;
    }
    if (loreAll.length || relLore) {
      const entryCard = (e) => `<div class="ls-card"><h4>${esc(e.title || "Untitled entry")} <span class="ls-status${e.constant ? " const" : ""}">${e.disabled ? "Off" : e.constant ? "Always" : "Keywords"}</span></h4>
          ${splitKeys(e.keys).length ? `<div class="ls-ekeys" style="padding:0 0 6px;margin:0">${splitKeys(e.keys).map((k) => `<span class="ls-key">${esc(k)}</span>`).join("")}</div>` : ""}
          <div style="white-space:pre-wrap;font-size:13px">${esc(e.content) || '<span class="ls-empty">Empty</span>'}</div></div>`;
      html += `<div id="out-lore">`;
      p.lorebooks.forEach((lb, i) => {
        const rel = i === 0 ? relLore : "";
        if (!lb.entries.length && !rel)
          return;
        const tok = lb.entries.reduce((n, e) => n + estTokens(e.content), 0) + estTokens(rel);
        html += `<div class="ls-oblock"><h2>Lorebook: ${esc(bookDisplayName(p, lb))} <span class="ls-tok">~${fmtTok(tok)}</span><span class="ls-grow"></span>${i === 0 ? `<button class="ls-icon" data-act="comment" data-for="out:lore" title="Comment">${I.comment}</button>` : ""}</h2>
          <p class="ls-sub" style="margin:0 0 8px">${lb.linkToCharacter ? p.cards.length > 1 ? `Attached to all ${p.cards.length} cards.` : "Attached to the character." : "Not attached to the characters."}</p>
          ${rel ? `<div class="ls-card"><h4>Relationships <span class="ls-status const">Always</span></h4><div style="white-space:pre-wrap;font-size:13px">${esc(rel)}</div></div>` : ""}
          ${lb.entries.map(entryCard).join("")}
          ${i === 0 ? commentsFor(p, "out:lore") : ""}</div>`;
      });
      html += `</div>`;
    }
    if (openC.length === 0 && blocks.length)
      html += `<p class="ls-sub">Tip: select text in any block and press the comment button to quote it. Doodle reads open comments and can reply or fix them.</p>`;
    html += `</div>`;
    return html;
  }
  function historyTab(p) {
    const q = S.hSearch.trim().toLowerCase();
    const list = [...S.history].reverse().filter((c) => (S.hFilter === "all" || (S.hFilter === "apply" ? c.kind === "apply" : c.author === S.hFilter)) && (!q || c.label.toLowerCase().includes(q) || c.before.toLowerCase().includes(q) || c.after.toLowerCase().includes(q)));
    const seenAt = S.session?.lastSeenChange?.[p.id] ?? 0;
    let html = `<div class="ls-toolbar">
        <span class="ls-seg">${["all", "you", "doodle", "apply"].map((f) => `<button class="${S.hFilter === f ? "on" : ""}" data-act="hfilter" data-f="${f}">${f === "all" ? "All" : f === "you" ? "You" : f === "doodle" ? "Doodle" : "Applied"}</button>`).join("")}</span>
        <input class="ls-select" style="flex:1;min-width:90px" data-fkey="hsearch" data-role="hsearch" placeholder="Search…" value="${esc(S.hSearch)}">
      </div>
      <div class="ls-doc">
      <h1 class="ls-title">History</h1>
      <div class="ls-byline"><span class="ls-meta">${S.history.length} change${S.history.length === 1 ? "" : "s"}</span><span class="ls-meta">Every edit by you and Doodle, newest first</span></div>`;
    if (!list.length)
      html += `<p class="ls-empty">No changes match.</p>`;
    let day = "";
    let seenDrawn = false;
    for (const c of list) {
      const d = dayLabel(c.ts);
      if (d !== day) {
        day = d;
        html += `<div class="ls-hday">${esc(d)}</div>`;
      }
      if (!seenDrawn && seenAt && c.ts <= seenAt && S.session) {
        seenDrawn = true;
        html += `<div class="ls-seen">Doodle last read the sheet here</div>`;
      }
      const open = S.openChanges.has(c.id);
      const canUndo = !c.reverted && ["text", "add", "remove", "move", "import"].includes(c.kind) && !["project:avatar", "project:new", "project:file", "project:apply"].includes(c.target);
      html += `<div class="ls-hrow${c.reverted ? " reverted" : ""}">
        <div class="ls-hmain" data-act="change-toggle" data-id="${c.id}">
          <span class="ls-hwho ${c.author}">${c.author === "doodle" ? I.paw : c.author === "you" ? "Y" : "•"}</span>
          <span class="ls-hlabel">${esc(c.label)}${c.reverted ? ' <span class="ls-sub">(undone)</span>' : ""}</span>
          <span class="ls-htime">${clockTime(c.ts)}</span>
          ${canUndo ? `<button class="ls-btn small ghost" data-act="revert" data-id="${c.id}" title="Undo this change">${I.undo}</button>` : ""}
        </div>
        ${open ? `<div class="ls-hdiff">${changeDetail(c)}</div>` : ""}
      </div>`;
    }
    html += `</div>`;
    return html;
  }
  function pretty(s) {
    try {
      const v = JSON.parse(s);
      if (v && typeof v === "object") {
        if ("body" in v && "title" in v)
          return `${v.title}

${v.body}`;
        if ("content" in v && "keys" in v)
          return `${v.title || "Untitled"}
Keywords: ${v.keys}

${v.content}`;
        if ("text" in v)
          return v.text;
        if ("sections" in v)
          return (v.descriptionMode === "raw" ? v.rawDescription : v.sections.map((x) => `## ${x.title}
${x.body}`).join(`

`)) + `

(format: ${v.formatId})`;
        if ("card" in v)
          return `Card: ${v.card.name}

` + (v.descriptionMode === "raw" ? v.rawDescription : v.sections.map((x) => `## ${x.title}
${x.body}`).join(`

`));
        if ("lore" in v)
          return `Lorebook: ${v.lore.name}
` + v.lore.entries.map((e) => `- ${e.title || "Untitled"}`).join(`
`);
      }
      return String(v);
    } catch {
      return s;
    }
  }
  function changeDetail(c) {
    if (c.kind === "apply" || c.target === "project:new" || c.target === "project:file" || c.target === "project:avatar")
      return `<span class="ls-sub">${esc(c.label)}</span>`;
    if (c.kind === "add")
      return `<ins>${esc(pretty(c.after))}</ins>`;
    if (c.kind === "remove")
      return `<del>${esc(pretty(c.before))}</del>`;
    if (c.kind === "move")
      return `<span class="ls-sub">From position ${Number(c.before) + 1} to ${Number(c.after) + 1}</span>`;
    return diffHtml(pretty(c.before), pretty(c.after));
  }
  function sessionOptions() {
    const p = S.project;
    const mine = S.sessions.filter((s) => p && s.projectIds.includes(p.id));
    const others = S.sessions.filter((s) => !p || !s.projectIds.includes(p.id));
    const opt = (s) => `<option value="${s.id}"${S.session?.id === s.id ? " selected" : ""}>${esc(s.title)}${p?.defaultSessionId === s.id ? " ★" : ""} (${s.messageCount})</option>`;
    let html = `<option value="">${S.session ? "Start a new chat…" : "New chat"}</option>`;
    if (mine.length)
      html += `<optgroup label="This project">${mine.map(opt).join("")}</optgroup>`;
    if (others.length)
      html += `<optgroup label="Other chats">${others.map(opt).join("")}</optgroup>`;
    return html;
  }
  function doodlePane() {
    const p = S.project;
    if (!p)
      return `<div class="ls-dd"><div class="ls-thread-list"><div class="ls-ddempty"><div class="ls-ddmark">${I.doodle}</div><p>Open a project and Doodle can help with it.</p></div></div></div>`;
    const s = S.session;
    const linked = s ? s.projectIds.map((id) => S.projects.find((x) => x.id === id)).filter(Boolean) : [];
    const linkedHere = !!s && s.projectIds.includes(p.id);
    const metaBits = [];
    if (s) {
      if (linked.length > 1 || !linkedHere)
        metaBits.push(...linked.map((x) => `<span class="ls-chipmeta${x.id === p.id ? " on" : ""}" title="Linked project">${I.link}${esc(x.name)}</span>`));
      if (s.pinnedChat)
        metaBits.push(`<span class="ls-chipmeta doodle" title="Doodle reads these roleplay messages">${I.pin}${esc(s.pinnedChat.chatName)} · ${s.pinnedChat.from}–${s.pinnedChat.to}<button class="ls-x" data-act="unpin" title="Unpin">${I.x}</button></span>`);
      if (s.summary)
        metaBits.push(`<span class="ls-chipmeta" title="${esc(s.summary)}">Summary of ${s.summarizedCount} older messages</span>`);
    }
    return `<div class="ls-dd">
      <div class="ls-ddhead">
        <div class="ls-ddrow">
          <span class="ls-ddmark sm" title="Doodle">${I.doodle}</span>
          ${S.renaming?.kind === "session" && S.renaming.id === S.session?.id ? `<input class="ls-input ls-grow" style="min-width:0" data-fkey="rename" data-role="rename" value="${esc(S.session?.title ?? "")}" aria-label="Chat name">
               <button class="ls-icon" data-act="rename-save" title="Save">${I.check}</button><button class="ls-icon" data-act="rename-cancel" title="Cancel">${I.x}</button>` : `<select class="ls-select ls-grow" data-change="session" title="Doodle chats">${sessionOptions()}</select>`}
          <button class="ls-icon" data-act="session-new" title="New chat">${I.plus}</button>
          <div style="position:relative"><button class="ls-icon" data-act="menu" data-menu="session" title="Chat options">${I.more}</button>
          ${S.menu === "session" ? `<div class="ls-menu" style="right:0;top:34px">
            ${s ? `<button data-act="session-rename">${I.edit} Rename chat</button>
            <button data-act="open-pin">${I.pin} ${s.pinnedChat ? "Change pinned roleplay chat" : "Pin a roleplay chat"}</button>
            <button data-act="session-link" data-linked="${!linkedHere}">${I.link} ${linkedHere ? "Unlink from this project" : "Link to this project"}</button>
            ${linkedHere && p.defaultSessionId !== s.id ? `<button data-act="session-default">★ Open with this project</button>` : ""}
            <button data-act="compact-now">Summarize older messages</button>
            ${s.summary ? `<button data-act="clear-summary">Forget the summary</button>` : ""}
            <hr>` : ""}
            <button data-act="open-instructions">${I.edit} Instructions for Doodle</button>
            <button data-act="prompt-preview">${I.eye} See what Doodle sees</button>
            <button data-act="open-settings" data-section="doodle">${I.gear} Doodle's settings</button>
            ${s ? `<hr><button data-act="session-delete" style="color:var(--ls-danger)">${I.trash} ${S.armed === "sdel" ? "Tap again to delete" : "Delete this chat"}</button>` : ""}
          </div>` : ""}</div>
        </div>
        ${metaBits.length ? `<div class="ls-ddrow wrap">${metaBits.join("")}</div>` : ""}
      </div>
      <div class="ls-thread-list">${threadHtml()}</div>
      <div class="ls-composer"><div class="ls-composer-inner">
        ${S.composer.files.length ? `<div class="ls-atts">${S.composer.files.map((f, i) => `<span class="ls-att">${f.preview ? `<img src="${f.preview}" alt="">` : I.clip}<span>${esc(f.name)}</span><button class="ls-x" data-act="unattach" data-i="${i}" title="Remove">${I.x}</button></span>`).join("")}</div>` : ""}
        <div class="ls-cbox">
          <textarea rows="1" data-fkey="composer" data-role="composer" placeholder="Ask Doodle…">${esc(S.composer.text)}</textarea>
          <button class="ls-icon" data-act="attach" title="Attach files or images">${I.clip}</button>
          ${sendBtn()}
        </div>
        ${planning() ? `<div class="ls-planbar">${I.edit}<span class="ls-grow"><b>Planning</b>: Doodle talks it through and writes a plan. Nothing in the project changes.</span></div>` : ""}
        <div class="ls-chint">${contextRing()}<button class="ls-plantog${planning() ? " on" : ""}" data-act="plan-toggle" title="${planning() ? "Switch back to building" : "Plan first: Doodle can read but not change anything"}">${planning() ? "Planning on" : "Plan"}</button><span class="ls-grow">${s ? `${fmtTok(s.tokensSpent)} tokens used${S.settings?.spendCapTokens ? ` of ${fmtTok(S.settings.spendCapTokens)}` : ""}` : ""}</span><span>${esc(sendHint())}</span></div>
      </div></div>
    </div>`;
  }
  function sendBtn() {
    return S.running ? `<button class="ls-send stop" data-act="stop" title="Stop">${I.stop}</button>` : `<button class="ls-send" data-act="send" title="Send">${I.send}</button>`;
  }
  function threadHtml() {
    const s = S.session;
    let html = "";
    if (!s || !s.messages.length) {
      html += `<div class="ls-ddempty"><div class="ls-ddmark">${I.doodle}</div>
        <h3>Hi, I'm Doodle!</h3>
        <p>Tell me about the character you've got in your head, even if it's just a vibe. I'll ask a lot of questions, and I'll start building lore as we go.</p>
        <div class="ls-suggests">
          ${["I have a character idea. Interview me about them.", "Read the sheet and ask me about anything that feels thin.", "Build out the world around this card. What places and people should exist?"].map((t) => `<button class="ls-suggest" data-act="chip" data-draft="${esc(t)}">${esc(t)}</button>`).join("")}
        </div></div>`;
    } else {
      for (const m of s.messages)
        html += m.role === "user" ? userMsg(m) : doodleMsg(m, m === s.messages[s.messages.length - 1]);
    }
    for (const a of S.approvals.filter((x) => !s || x.sessionId === s.id)) {
      html += `<div class="ls-toolcard attn"><div class="ls-toolhead static">${I.paw}<span class="ls-grow"><b>Doodle needs your OK</b><br>${esc(a.summary)}</span></div>
        <div class="ls-toolbody"><div class="ls-row"><button class="ls-btn small primary" data-act="approve" data-id="${a.id}" data-ok="true">Allow</button><button class="ls-btn small" data-act="approve" data-id="${a.id}" data-ok="false">Don't</button></div></div></div>`;
    }
    return html;
  }
  function attChips(m) {
    if (!m.attachments.length)
      return "";
    return `<div class="ls-atts">${m.attachments.map((a) => `<span class="ls-att" title="${esc(a.name)} · ${fmtBytes(a.size)}">${a.kind === "image" ? I.image : I.clip}<span>${esc(a.name)}</span></span>`).join("")}</div>`;
  }
  function msgActions(m) {
    if (S.running)
      return "";
    return `<div class="ls-msg-actions">${m.role === "user" && m.text ? `<button class="ls-icon xs" data-act="msg-edit" data-id="${m.id}" title="Edit and resend">${I.edit}</button>` : ""}<button class="ls-icon xs" data-act="copy-msg" data-id="${m.id}" title="Copy">${I.copy}</button><button class="ls-icon xs" data-act="msg-delete" data-id="${m.id}" title="Delete message">${I.trash}</button></div>`;
  }
  function userMsg(m) {
    if (S.editingMsg?.id === m.id) {
      const after = S.session ? S.session.messages.length - 1 - S.session.messages.findIndex((x) => x.id === m.id) : 0;
      return `<div class="ls-msg user editing">
        <textarea class="ls-msg-edit" data-fkey="msg-edit" data-role="msg-edit" rows="3">${esc(S.editingMsg.text)}</textarea>
        ${after ? `<p class="ls-sub ls-msg-editnote">Doodle answers again from here. The ${after} message${after === 1 ? "" : "s"} after this one go away. Changes she already made to the sheet stay, and you can undo them in History.</p>` : ""}
        <div class="ls-msg-editbar"><button class="ls-btn small ghost" data-act="msg-edit-cancel">Cancel</button><button class="ls-btn small primary" data-act="msg-edit-save">Save and resend</button></div>
      </div>`;
    }
    return `<div class="ls-msg user" data-mid="${m.id}">
      ${m.text ? `<div class="ls-bubble">${esc(m.text)}</div>` : ""}${attChips(m)}
      <div class="ls-msg-foot"><span class="ls-msg-meta">${clockTime(m.ts)}</span>${msgActions(m)}</div>
    </div>`;
  }
  function toolCard(m) {
    if (!m.tools.length)
      return "";
    const open = S.openTools.has(m.id);
    const done = m.tools.filter((t) => t.status === "done").length;
    const proposed = m.tools.filter((t) => t.status === "proposed").length;
    const bad = m.tools.filter((t) => t.status === "denied" || t.status === "error").length;
    const parts = [`${m.tools.length} action${m.tools.length === 1 ? "" : "s"}`];
    if (proposed)
      parts.push(`${proposed} waiting for you`);
    if (bad)
      parts.push(`${bad} didn't go through`);
    const state = bad ? "is-error" : proposed ? "is-waiting" : "is-done";
    return `<div class="ls-toolcard ${state}">
      <button class="ls-toolhead" data-act="tool-toggle" data-id="${m.id}"><span class="ls-caret${open ? " open" : ""}">${I.down}</span><span class="ls-grow">${parts.join(" · ")}</span>${!open ? `<span class="ls-toolpeek">${esc(m.tools[m.tools.length - 1].summary)}</span>` : ""}</button>
      ${open ? `<div class="ls-toolbody">${m.tools.map((t) => `<div class="ls-toolev ${t.status}"><span class="ls-dot"></span><span>${esc(t.summary)}</span></div>`).join("")}
        ${proposed ? `<button class="ls-link" data-act="tab" data-tab="sheet">Review suggestions in the Sheet →</button>` : ""}</div>` : ""}
    </div>`;
  }
  function doodleMsg(m, last) {
    const live = last && S.running;
    const ask = m.ask;
    let askHtml = "";
    if (ask) {
      const picks = S.askPicks.get(ask.id) ?? ask.questions.map(() => new Set);
      const answered = !!ask.answers;
      askHtml = `<div class="ls-toolcard attn"><div class="ls-toolbody">${ask.questions.map((q, qi) => `
        ${q.header ? `<div class="ls-askhead">${esc(q.header)}</div>` : ""}
        <div class="ls-askq">${esc(q.question)}</div>
        <div class="ls-opts">${q.options.map((o) => {
        const on = answered ? (ask.answers[qi] ?? []).includes(o) : picks[qi]?.has(o);
        return `<button class="ls-opt${on ? " on" : ""}" ${answered ? "disabled" : `data-act="ask-pick" data-id="${ask.id}" data-q="${qi}" data-o="${esc(o)}" data-multi="${q.multi}"`}>${esc(o)}</button>`;
      }).join("")}</div>
        ${!answered ? `<input class="ls-select" style="width:100%" data-fkey="ask-${ask.id}-${qi}" data-role="ask-other" data-id="${ask.id}" data-q="${qi}" placeholder="Or type your own answer">` : ""}`).join("")}
        ${!answered ? `<div class="ls-row" style="margin-top:10px"><button class="ls-btn small primary" data-act="ask-send" data-id="${ask.id}">Answer</button><button class="ls-btn small ghost" data-act="ask-skip" data-id="${ask.id}">Skip</button></div>` : `<div class="ls-msg-meta" style="margin-top:6px">Answered</div>`}
      </div></div>`;
    }
    const usage = m.usage && (m.usage.prompt || m.usage.completion) ? ` · ${fmtTok(m.usage.prompt)} in / ${fmtTok(m.usage.completion)} out` : "";
    const reasonOpen = S.openReasoning.has(m.id) || live && !m.text && !S.closedReasoning.has(m.id);
    return `<div class="ls-msg doodle" data-mid="${m.id}">
      <div class="ls-msg-meta"><b>Doodle</b> · ${clockTime(m.ts)}${usage}</div>
      ${m.reasoning ? `<div class="ls-reasoning"><button class="ls-reasoning-toggle" data-act="reason-toggle" data-id="${m.id}"><span class="ls-caret${reasonOpen ? " open" : ""}">${I.down}</span>Thinking</button>${reasonOpen ? `<div class="ls-reasoning-body" data-rb="${m.id}">${esc(m.reasoning)}</div>` : ""}</div>` : ""}
      ${m.text ? `<div class="ls-dtext">${md(m.text)}</div>` : ""}
      ${toolCard(m)}
      ${askHtml}
      ${live && !(ask && !ask.answers) ? `<div class="ls-thinking"><span class="ls-thinking-word">${m.text || m.tools.length ? "Doodle is working" : "Doodle is thinking"}</span><span class="ls-thinking-dots"><span>.</span><span>.</span><span>.</span></span></div>` : ""}
      ${m.error ? `<div class="ls-err">${esc(m.error)}</div>` : ""}
      ${!live && last && m.planned && S.session?.mode === "plan" && m.text ? `<div class="ls-buildit"><button class="ls-btn small primary" data-act="build-plan">${I.check} Build it</button><span class="ls-sub">Switches off planning and has Doodle carry out this plan.</span></div>` : ""}
      ${!live ? `<div class="ls-msg-foot">${msgActions(m)}</div>` : ""}
    </div>`;
  }
  function overlayHtml() {
    const o = S.overlay;
    if (!o)
      return "";
    const frame = (title, bodyHtml, foot = "") => `<div class="ls-overlay" role="dialog" aria-label="${esc(title)}">
      <div class="ls-ohead"><h2>${esc(title)}</h2><button class="ls-icon" data-act="close-overlay" title="Close">${I.x}</button></div>
      <div class="ls-obody"><div class="ls-inner">${bodyHtml}</div></div>${foot ? `<div class="ls-ofoot">${foot}</div>` : ""}</div>`;
    switch (o.kind) {
      case "projects":
        return frame("Projects", projectsOverlay());
      case "picker":
        return frame(o.mode === "edit" ? "Pick a card to edit" : "Start from a library card", pickerOverlay(o));
      case "books":
        return frame("Load a lorebook", booksOverlay(o));
      case "pin":
        return frame("Pin a roleplay chat", pinOverlay(o), o.chat ? `<button class="ls-btn" data-act="pin-back">Back</button><button class="ls-btn primary" data-act="pin-save">Pin these messages</button>` : "");
      case "apply":
        return frame("Apply to your library", applyOverlay(o), o.preview ? `<button class="ls-btn" data-act="close-overlay">Cancel</button><button class="ls-btn primary" data-act="apply-commit" ${o.busy ? "disabled" : ""}>${o.busy ? "Applying…" : "Apply"}</button>` : "");
      case "settings":
        return frame("Settings", settingsOverlay(o), `<button class="ls-btn" data-act="close-overlay">Close</button><button class="ls-btn primary" data-act="settings-save">Save settings</button>`);
      case "format":
        return frame(o.draft.builtin ? "Format" : "Edit format", formatOverlay(o), o.draft.builtin ? "" : `<button class="ls-btn" data-act="open-settings" data-section="formats">Cancel</button><button class="ls-btn primary" data-act="format-save">Save format</button>`);
      case "prompt":
        return frame("What Doodle sees", o.text === null ? '<p class="ls-empty">Loading…</p>' : `<p class="ls-sub">This is the system prompt for the next message, built from Doodle's settings, the project and recent changes. Chat messages follow it.</p><div class="ls-pre">${esc(o.text)}</div>`);
      case "instructions":
        return frame("Instructions for Doodle", instructionsOverlay(), `<button class="ls-btn" data-act="close-overlay">Close</button><button class="ls-btn primary" data-act="instructions-save">Save</button>`);
      case "export":
        return frame("Export", exportOverlay());
    }
  }
  function projectsOverlay() {
    const cur = S.project?.id;
    return `<div class="ls-row" style="margin-bottom:14px">
        <input class="ls-input" style="flex:1;min-width:160px" data-fkey="newproj" data-role="newproj-name" placeholder="New project name">
        <select class="ls-input" style="width:auto" data-role="newproj-format">${S.formats.filter((f) => f.enabled).map((f) => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join("")}</select>
        <button class="ls-btn primary" data-act="new-project">${I.plus} New</button>
      </div>
      <div class="ls-row" style="margin-bottom:16px">
        <button class="ls-btn" data-act="open-picker" data-mode="new">${I.user} From a library card</button>
        <button class="ls-btn" data-act="import-card">${I.upload} Import a card file</button>
      </div>
      <div class="ls-list">${S.projects.length ? S.projects.map((p) => S.renaming?.kind === "project" && S.renaming.id === p.id ? `<div class="ls-litem on">
        <input class="ls-input" style="flex:1;min-width:0" data-fkey="rename" data-role="rename" value="${esc(p.name)}" aria-label="Project name">
        <button class="ls-btn small primary" data-act="rename-save">${I.check} Save</button>
        <button class="ls-btn small ghost" data-act="rename-cancel">Cancel</button>
      </div>` : `<div class="ls-litem${p.id === cur ? " on" : ""}">
        <button class="ls-btn ghost ls-lmain" style="justify-content:flex-start;text-align:left;padding:0" data-act="open-project" data-id="${p.id}">
          <span style="display:flex;flex-direction:column;min-width:0"><span class="ls-lname">${esc(p.name)}</span>
          <span class="ls-sub">${esc(p.cardNames.length > 1 ? `${p.cardNames.length} cards: ${p.cardNames.join(", ")}` : p.editingCount ? `Editing ${p.cardNames[0] ?? ""}` : "New card")} · ${p.entryCount} lore${p.linkCount ? ` · ${p.linkCount} links` : ""} · ${timeAgo(p.updatedAt)}</span></span></button>
        <button class="ls-btn small ghost" data-act="rename-project" data-id="${p.id}" title="Rename">${I.edit}</button>
        <button class="ls-btn small ghost" data-act="dup-project" data-id="${p.id}" title="Duplicate">${I.copy}</button>
        ${armBtn("pdel:" + p.id, I.trash, "delete-project", `data-id="${p.id}" title="Delete project"`, "ls-btn small ghost")}
      </div>`).join("") : '<p class="ls-empty">No projects yet.</p>'}</div>`;
  }
  function pickerOverlay(o) {
    return `<input class="ls-input" data-fkey="picker-search" data-role="picker-search" placeholder="Search your characters…" value="${esc(o.search)}">
      ${o.mode === "new" ? `<label class="ls-check" style="margin-top:8px"><input type="checkbox" data-change="picker-lore" ${o.withLore ? "checked" : ""}> Also load its first attached lorebook</label>` : o.mode === "add" ? `<p class="ls-sub" style="margin:8px 0 0">The character joins this project as another card. Applying updates it in your library.</p>` : `<p class="ls-sub" style="margin:8px 0 0">The character's fields replace what's in ${esc(S.project ? cardDisplayName(ac(S.project)) : "this card")}. You can undo it from History.</p>`}
      ${o.results === null ? '<p class="ls-empty">Loading…</p>' : !o.results.length ? '<p class="ls-empty">No characters found.</p>' : `<div class="ls-picker">${o.results.map((c) => {
      const url = c.avatar_url || characterAvatarUrl(c.id, c.image_id);
      return `<button class="ls-pick" data-act="pick-character" data-id="${c.id}"><img src="${esc(url)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span>${esc(c.name)}</span>${c.books ? `<span class="ls-sub">${I.book} ${c.books}</span>` : ""}</button>`;
    }).join("")}</div>${o.total > o.results.length ? `<p class="ls-sub">Showing ${o.results.length} of ${o.total}. Search to narrow it down.</p>` : ""}`}`;
  }
  function booksOverlay(o) {
    const cur = S.project ? bookDisplayName(S.project, ab(S.project)) : "this lorebook";
    return `<p class="ls-sub" style="margin-top:0">${o.asNew ? "The lorebook is added to this project as a new book." : `Loading replaces the entries in <b>${esc(cur)}</b> with the library lorebook's.`} Apply then updates that lorebook in your library. You can undo it from History.</p>
      ${o.results === null ? '<p class="ls-empty">Loading…</p>' : !o.results.length ? '<p class="ls-empty">No lorebooks in your library.</p>' : `<div class="ls-list">${o.results.map((b) => `<button class="ls-litem" data-act="pick-book" data-id="${b.id}">${I.book}<span class="ls-lmain"><span class="ls-lname">${esc(b.name)}</span><span class="ls-sub">${timeAgo(b.updated_at)}</span></span></button>`).join("")}</div>`}`;
  }
  function pinOverlay(o) {
    if (o.chat) {
      return `<p><b>${esc(o.chat.name)}</b> with ${esc(o.chat.characterName)}</p>
        <p class="ls-sub">${o.length === null ? "Counting messages…" : `${o.length} messages. Doodle reads up to ${S.settings?.chatReadLimit ?? 60} at a time (change that in settings) and can read other ranges when asked.`}</p>
        <div class="ls-grid"><label class="ls-field">From message<input class="ls-input" type="number" min="0" data-role="pin-from" value="${o.from}"></label>
        <label class="ls-field">To message<input class="ls-input" type="number" min="0" data-role="pin-to" value="${o.to}"></label></div>`;
    }
    const pc = S.project ? ac(S.project) : null;
    return `${pc?.characterId ? `<label class="ls-check" style="margin-bottom:10px"><input type="checkbox" data-change="pin-only" ${o.onlyCard ? "checked" : ""}> Only chats with ${esc(pc.characterName)}</label>` : ""}
      ${o.results === null ? '<p class="ls-empty">Loading…</p>' : !o.results.length ? '<p class="ls-empty">No chats found.</p>' : `<div class="ls-list">${o.results.map((c) => `<button class="ls-litem" data-act="pin-pick" data-id="${c.id}"><span class="ls-lmain"><span class="ls-lname">${esc(c.name || "Chat")}</span><span class="ls-sub">${esc(c.characterName)} · ${timeAgo(c.updated_at)}</span></span></button>`).join("")}</div>`}`;
  }
  function applyOverlay(o) {
    const pv = o.preview;
    if (!pv)
      return '<p class="ls-empty">Checking your library…</p>';
    let html = "";
    if (o.note)
      html += `<div class="ls-callout warn">${I.paw}<div>${esc(o.note)}</div></div>`;
    if (S.project?.proposals.length)
      html += `<div class="ls-callout warn">${I.paw}<div>${S.project.proposals.length} Doodle suggestion${S.project.proposals.length === 1 ? " is" : "s are"} not kept yet and won't be applied.</div></div>`;
    html += `<p class="ls-sub" style="margin-top:0">Only ticked items are written to your library.</p>`;
    for (const cp of pv.cards) {
      const ch = o.cards.get(cp.cardId);
      if (!ch)
        continue;
      const changed = cp.fields.filter((f) => f.changed);
      const same = cp.fields.filter((f) => !f.changed && f.before).length;
      html += `<div class="ls-set${ch.on ? "" : " off"}"><h3 class="ls-row" style="gap:8px">
        <input type="checkbox" data-change="apply-card" data-card="${cp.cardId}" ${ch.on ? "checked" : ""} ${pv.cards.length === 1 ? "hidden" : ""}>
        <span class="ls-grow">${esc(cp.name)}</span>
        <span class="ls-tag ${cp.target.kind === "update" ? "chg" : "new"}">${cp.target.kind === "update" ? "update" : "new"}</span></h3>
        ${cp.missingCharacter ? `<div class="ls-callout warn">The library card this was editing is gone. Applying creates a new one.</div>` : ""}
        <p class="ls-sub">${cp.target.kind === "update" ? `Updates <b>${esc(cp.target.name)}</b>.` : `Creates <b>${esc(cp.target.name || "Untitled")}</b>.`}${same ? ` ${same} field${same === 1 ? "" : "s"} already match.` : ""}</p>`;
      if (ch.on) {
        if (!changed.length)
          html += `<p class="ls-sub">No field differs from the library card.</p>`;
        for (const f of changed) {
          html += `<details class="ls-afield"><summary>
            <input type="checkbox" data-change="apply-field" data-card="${cp.cardId}" data-key="${f.key}" ${ch.fields.has(f.key) ? "checked" : ""} onclick="event.stopPropagation()">
            <b class="ls-grow">${esc(f.label)}</b>
            ${f.clears ? '<span class="ls-tag warn">clears it</span>' : f.before ? '<span class="ls-tag chg">changed</span>' : '<span class="ls-tag new">new</span>'}</summary>
            <div class="ls-hdiff">${diffHtml(f.before, f.after)}</div></details>`;
        }
        if (cp.avatar)
          html += `<label class="ls-check" style="margin-top:6px"><input type="checkbox" data-change="apply-avatar" data-card="${cp.cardId}" ${ch.avatar ? "checked" : ""}> Set the avatar image</label>`;
      }
      html += `</div>`;
    }
    for (const bk of pv.books ?? []) {
      const counts = { create: 0, update: 0, same: 0 };
      for (const e of bk.entries)
        counts[e.action]++;
      const n = pv.cards.length;
      const on = o.books.has(bk.bookId);
      html += `<div class="ls-set${on ? "" : " off"}"><h3>Lorebook: ${esc(bk.bookName)}</h3>
        <label class="ls-check"><input type="checkbox" data-change="apply-book" data-book="${bk.bookId}" ${on ? "checked" : ""}> ${bk.book ? `Update <b>${esc(bk.book.name)}</b>` : `Create <b>${esc(bk.bookName)}</b>`}${bk.link ? ` and attach it to ${n > 1 ? "each applied character" : "the character"}` : ""}</label>
        <p class="ls-sub">${counts.create} new · ${counts.update} changed · ${counts.same} unchanged</p>
        <div class="ls-list">${bk.entries.filter((e) => e.action !== "same").map((e) => `<div class="ls-row"><span class="ls-tag ${e.action === "create" ? "new" : "chg"}">${e.action === "create" ? "new" : "changed"}</span>${esc(e.title)}</div>`).join("")}</div>
        ${bk.remoteOnly.length ? `<p class="ls-sub" style="margin-top:10px">These entries are in the library lorebook but not in this project. Tick any you want deleted:</p>
          ${bk.remoteOnly.map((e) => `<label class="ls-check"><input type="checkbox" data-change="apply-delremote" data-id="${e.id}" ${o.deleteRemote.has(e.id) ? "checked" : ""}> ${esc(e.title)}</label>`).join("")}` : ""}
      </div>`;
    }
    return html;
  }
  function settingsOverlay(o) {
    const s = S.settings;
    const d = S.defaults;
    const sec = (id, title, html) => `<details class="ls-details ls-set" ${o.section === id ? "open" : ""} data-section="${id}"><summary>${esc(title)}</summary><div style="padding:6px 0 4px">${html}</div></details>`;
    const num = (key, label, value, hint, min = 0) => `<label class="ls-field">${esc(label)}<input class="ls-input" type="number" min="${min}" data-s="${key}" value="${value ?? ""}" placeholder="${esc(hint)}"></label>`;
    const check = (key, label, on, hint = "") => `<label class="ls-check" style="margin:6px 0"><input type="checkbox" data-s="${key}" ${on ? "checked" : ""}> ${esc(label)}</label>${hint ? `<p class="ls-sub" style="margin:0 0 8px 22px">${esc(hint)}</p>` : ""}`;
    const select = (key, label, value, options) => `<label class="ls-field">${esc(label)}<select class="ls-input" data-s="${key}">${options.map(([v, l]) => `<option value="${esc(v)}"${v === value ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
    return [
      sec("doodle", "Doodle", `
        <label class="ls-field">Persona<textarea class="ls-input" data-s="persona" rows="10">${esc(s.persona)}</textarea></label>
        <div class="ls-row"><button class="ls-btn small ghost" data-act="reset-persona">Reset to the default Doodle</button></div>
        <label class="ls-field" style="margin-top:12px">Core instructions <span class="ls-sub">(how she edits; leave as is unless you know you want to change it)</span>
          <textarea class="ls-input" data-s="systemPromptOverride" rows="10">${esc(s.systemPromptOverride ?? d.body)}</textarea></label>
        <div class="ls-row"><button class="ls-btn small ghost" data-act="reset-body">Reset core instructions</button></div>
        <label class="ls-field" style="margin-top:12px">Standing instructions <span class="ls-sub">(apply to every project)</span><textarea class="ls-input" data-s="standingInstructions" rows="4" placeholder="e.g. Always write in third person. Never use the word 'smirk'.">${esc(s.standingInstructions)}</textarea></label>`),
      sec("model", "Connection and model", `
        ${select("connectionId", "Connection", s.connectionId ?? "", [["", "Lumiverse default connection"], ...S.connections.map((c) => [c.id, `${c.name} (${c.model})${c.isDefault ? " · default" : ""}`])])}
        ${select("reasoningEffort", "Reasoning", s.reasoningEffort, [["inherit", "Use the connection's setting"], ["off", "Off"], ["minimal", "Minimal"], ["low", "Low"], ["medium", "Medium"], ["high", "High"], ["max", "Max"]])}
        ${check("showReasoning", "Show Doodle's thinking in the chat", s.showReasoning)}
        <p class="ls-sub">Samplers left blank use the connection's own values.</p>
        <div class="ls-grid">${SAMPLER_DEFS.map((def) => `<label class="ls-field">${esc(def.label)}<input class="ls-input" type="number" step="${def.step}" min="${def.min}" max="${def.max}" data-sampler="${def.key}" value="${s.samplers[def.key] ?? ""}" placeholder="${def.hint}"></label>`).join("")}</div>`),
      sec("behaviour", "How Doodle edits", `
        ${check("requireChangeApproval", "Doodle's edits wait for me to keep them", s.requireChangeApproval, "On: her text changes appear as suggestions inside each field, and deletions ask first. Off: she edits directly and you undo from History.")}
        ${check("parallelToolCalls", "Let her do several edits in one step", s.parallelToolCalls)}
        <div class="ls-grid">
          ${num("maxToolRounds", "Max steps per reply", s.maxToolRounds, "12", 1)}
          ${num("chatReadLimit", "Chat messages per read", s.chatReadLimit, "60", 5)}
          ${num("askMaxQuestions", "Max questions per ask", s.askMaxQuestions, "4", 1)}
          ${num("askMaxOptions", "Max options per question", s.askMaxOptions, "4", 2)}
          ${num("askHeaderMaxChars", "Question label length", s.askHeaderMaxChars, "12", 4)}
          ${num("askTimeoutMinutes", "Minutes to wait for answers", s.askTimeoutMinutes, "10 (0 = forever)")}
        </div>
        <label class="ls-field">Tool rules <span class="ls-sub">(JSON list. "deny" blocks a tool, "approve" asks you first. * works as a wildcard.)</span>
          <textarea class="ls-input mono" data-s="hooks" rows="5" style="font-family:var(--ls-mono);font-size:12px" placeholder='[{"tool":"remove_*","effect":"approve"},{"tool":"set_format","effect":"deny","message":"Ask me in chat instead"}]'>${esc(s.hooks.length ? JSON.stringify(s.hooks, null, 2) : "")}</textarea></label>
        <p class="ls-sub">Tools: view_sheet, edit_field, replace_text, append_text, add_section, rename_section, move_section, remove_section, add_greeting, remove_greeting, add_lore_entry, set_lore_entry_options, remove_lore_entry, set_format, sort_raw_description, reply_comment, resolve_comment, ask_user, list_library_characters, read_library_character, list_world_books, read_world_book, read_chat, open_apply_review.</p>`),
      sec("prompt", "Jailbreak and caching", `
        <label class="ls-field">Jailbreak text<textarea class="ls-input" data-s="jailbreak" rows="4">${esc(s.jailbreak)}</textarea></label>
        ${select("jailbreakPlacement", "Where it goes", s.jailbreakPlacement, [["system_suffix", "End of the system prompt"], ["user_suffix", "End of your latest message"], ["assistant_prefill", "Doodle's reply prefill"]])}
        ${select("cacheMode", "Prompt caching", s.cacheMode, [["off", "Off"], ["system_only", "Cache the system prompt"], ["full", "Cache the system prompt and history"]])}
        <p class="ls-sub">Caching only helps on providers that support it, like Claude.</p>`),
      sec("context", "Context and limits", `
        ${check("autoCompaction", "Summarize older messages automatically when the chat gets long", s.autoCompaction)}
        <div class="ls-grid">
          ${num("toolOutputCapTokens", "Tool output cap (tokens)", s.toolOutputCapTokens, "No cap", 1)}
          ${num("autoRetries", "Retries on errors", s.autoRetries, "2")}
          ${num("rpmLimit", "Requests per minute", s.rpmLimit, "No limit", 1)}
          ${num("tpmLimit", "Tokens per minute", s.tpmLimit, "No limit", 1)}
          ${num("spendCapTokens", "Spend cap per chat (tokens)", s.spendCapTokens, "No cap", 1)}
          ${num("tokenBudget", "Card token budget", s.tokenBudget, "None", 1)}
        </div>
        <label class="ls-field">Attachment storage cap (MB)<input class="ls-input" type="number" min="1" data-s="attachmentCapMB" value="${s.attachmentCapBytes ? Math.round(s.attachmentCapBytes / 1048576) : ""}" placeholder="No cap"></label>
        <p class="ls-sub">Images you attach are stored with the chat. ${S.storageUsed === null ? `<button class="ls-btn small ghost" data-act="storage-check">Check usage</button>` : `Using ${fmtBytes(S.storageUsed)}.`}</p>`),
      sec("formats", "Card formats", `
        <p class="ls-sub">Turn on the formats you want to choose from. Doodle only uses enabled ones. Built-in formats are placeholders until we tune them to how you write.</p>
        <div class="ls-list">${S.formats.map((f) => `<div class="ls-litem"><label class="ls-check ls-lmain"><input type="checkbox" data-act="format-toggle" data-id="${esc(f.id)}" ${f.enabled ? "checked" : ""}> <span><b>${esc(f.name)}</b><br><span class="ls-sub">${esc(f.style)} · ${f.sections.length} sections${f.builtin ? " · built in" : ""}</span></span></label>
          <button class="ls-btn small ghost" data-act="format-open" data-id="${esc(f.id)}">${f.builtin ? "View" : "Edit"}</button>
          <button class="ls-btn small ghost" data-act="format-dup" data-id="${esc(f.id)}" title="Make an editable copy">${I.copy}</button>
          ${f.builtin ? "" : armBtn("fdel:" + f.id, I.trash, "format-delete", `data-id="${esc(f.id)}"`, "ls-btn small ghost")}</div>`).join("")}</div>
        <button class="ls-add" data-act="format-new">${I.plus} New format</button>`),
      sec("debug", "Debugging", `
        ${check("debugLogging", "Log Doodle's requests to the Lumiverse log", s.debugLogging)}
        <div class="ls-row"><button class="ls-btn small" data-act="prompt-preview">${I.eye} See what Doodle sees</button></div>
        <p class="ls-sub">LumiSheet ${esc(S.version)}</p>`)
    ].join("");
  }
  function formatOverlay(o) {
    const f = o.draft;
    const ro = f.builtin ? "disabled" : "";
    return `${f.builtin ? `<div class="ls-callout">Built-in formats can't be edited. Use the copy button in settings to make your own version.</div>` : ""}
      <label class="ls-field">Name<input class="ls-input" data-f="name" value="${esc(f.name)}" ${ro}></label>
      <div class="ls-grid">
        <label class="ls-field">Style<select class="ls-input" data-f="style" ${ro}>${[["xml", "XML-style tags"], ["markdown", "Markdown headers"], ["plain", "Plain prose"], ["brackets", "Bracketed lines"]].map(([v, l]) => `<option value="${v}"${f.style === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="ls-check"><input type="checkbox" data-f="wrapInName" ${f.wrapInName ? "checked" : ""} ${ro}> Wrap everything in the character's name</label>
      </div>
      <label class="ls-field">Note for Doodle<textarea class="ls-input" data-f="doodleNote" rows="3" ${ro}>${esc(f.doodleNote)}</textarea></label>
      <h3 style="font-size:13px;margin:16px 0 6px">Default sections</h3>
      <p class="ls-sub">New projects in this format start with these. The hint shows in empty sections.</p>
      ${f.sections.map((s, i) => `<div class="ls-row" style="margin:6px 0;flex-wrap:nowrap">
        <input class="ls-input" style="flex:1" data-fsec="${i}" data-fk="title" value="${esc(s.title)}" placeholder="Title" ${ro}>
        <input class="ls-input" style="flex:2" data-fsec="${i}" data-fk="hint" value="${esc(s.hint)}" placeholder="Hint" ${ro}>
        ${f.builtin ? "" : `<button class="ls-btn small ghost" data-act="fsec-remove" data-i="${i}">${I.x}</button>`}</div>`).join("")}
      ${f.builtin ? "" : `<button class="ls-add" data-act="fsec-add">${I.plus} Add section</button>`}`;
  }
  function instructionsOverlay() {
    const p = S.project;
    return `${p ? `<label class="ls-field">For this project <span class="ls-sub">(${esc(p.name)})</span><textarea class="ls-input" data-role="instr-project" rows="7" placeholder="e.g. This is a slow-burn romance card. Keep her guarded for the first few scenes.">${esc(p.instructions)}</textarea></label>` : ""}
      <label class="ls-field" style="margin-top:12px">For every project<textarea class="ls-input" data-role="instr-standing" rows="7" placeholder="e.g. Write in third person present. British spelling.">${esc(S.settings?.standingInstructions ?? "")}</textarea></label>
      <p class="ls-sub">Doodle reads both before every reply. Her persona and how she edits live in Settings → Doodle.</p>`;
  }
  function exportOverlay() {
    const p = S.project;
    const c = ac(p);
    return `${p.cards.length > 1 ? `<p class="ls-sub" style="margin-top:0">Card files are for <b>${esc(cardDisplayName(c))}</b>. Switch cards on the Sheet to export another one. The text file has every card.</p>` : ""}<div class="ls-list">
      <button class="ls-litem" data-act="export" data-kind="card_json">${I.download}<span class="ls-lmain"><span class="ls-lname">Character card (.json)</span><span class="ls-sub">Card V2 with the lorebook embedded. Imports into Lumiverse, SillyTavern and most frontends.</span></span></button>
      <button class="ls-litem" data-act="export" data-kind="card_png" ${c.avatar ? "" : "disabled"}>${I.image}<span class="ls-lmain"><span class="ls-lname">Character card (.png)</span><span class="ls-sub">${c.avatar ? "Your avatar with the card data inside." : "Needs a PNG avatar. Add one on the Sheet."}</span></span></button>
      ${p.lorebooks.map((b) => `<button class="ls-litem" data-act="export" data-kind="lore_json" data-book="${b.id}" ${b.entries.length || b === p.lorebooks[0] && p.rel.output === "lore" && p.rel.links.length ? "" : "disabled"}>${I.book}<span class="ls-lmain"><span class="ls-lname">${p.lorebooks.length > 1 ? `${esc(bookDisplayName(p, b))} (.json)` : "Lorebook (.json)"}</span><span class="ls-sub">World Info format, on its own.</span></span></button>`).join("")}
      <button class="ls-litem" data-act="export" data-kind="md">${I.sheet}<span class="ls-lmain"><span class="ls-lname">Readable text (.md)</span><span class="ls-sub">Everything as one document, for sharing or backup.</span></span></button>
    </div>`;
  }
  function openProject(id) {
    flushEdits();
    S.menu = null;
    S.overlay = null;
    S.session = null;
    S.approvals = [];
    send({ type: "project_open", id });
  }
  function setTab(t) {
    S.tab = t;
    S.menu = null;
    render();
  }
  function toDoodle(draft) {
    S.composer.text = draft;
    if (!wide())
      S.tab = "doodle";
    S.menu = null;
    render();
    const ta = root.querySelector('[data-role="composer"]');
    if (ta) {
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }
  }
  function enterSends() {
    const mobile = window.matchMedia?.("(pointer: coarse)").matches === true || window.innerWidth <= 600;
    let pref = { desktop: true, mobile: false };
    try {
      const prefix = "lumiverse:device:input-bar-enter-to-send";
      for (let i = 0;i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k !== prefix && !k.startsWith(prefix + ":"))
          continue;
        const raw = localStorage.getItem(k);
        if (raw === "true" || raw === "false") {
          pref = { desktop: raw === "true", mobile: raw === "true" };
          break;
        }
        const v = raw ? JSON.parse(raw) : null;
        if (v && typeof v === "object") {
          pref = { desktop: v.desktop !== false, mobile: v.mobile === true };
          break;
        }
      }
    } catch {}
    return mobile ? pref.mobile : pref.desktop;
  }
  const modKey = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘" : "Ctrl";
  function sendHint() {
    const touch = window.matchMedia?.("(pointer: coarse)").matches === true;
    if (enterSends())
      return "Enter to send · Shift+Enter for a new line";
    return touch ? "Tap send to send" : `${modKey()}+Enter to send · Enter for a new line`;
  }
  function contextUse() {
    const sess = S.session;
    if (!sess)
      return 0;
    const ctxSize = S.settings?.samplers.contextSize ?? 128000;
    const live = sess.messages.slice(sess.summarizedCount);
    const last = [...live].reverse().find((m) => m.role === "assistant" && m.usage?.prompt);
    const est = estTokens(sess.summary || "") + live.reduce((n, m) => n + estTokens(m.text) + m.attachments.reduce((k, a) => k + (a.kind === "text" ? estTokens(a.text ?? "") : 1200), 0), 0);
    return Math.max(0, Math.min(1, Math.max(last?.usage?.prompt ?? 0, est) / ctxSize));
  }
  const planning = () => S.session ? S.session.mode === "plan" : S.planNext;
  function contextRing() {
    const sess = S.session;
    const used = contextUse();
    const left = Math.round((1 - used) * 100);
    const C = 94.2;
    const cls = used >= 0.84 ? " at-limit" : used >= 0.6 ? " near-limit" : "";
    const auto = S.settings?.autoCompaction !== false;
    const main = S.compacting ? "Summarizing…" : !sess || used === 0 ? "Memory fully available." : `${left}% of Doodle's memory left.`;
    const sub = S.compacting ? "Folding older messages into a summary." : sess?.summary ? `Older messages are summarized. ${auto ? "Summarizes again at 84% used." : "Automatic summaries are off."} Click to summarize now.` : auto ? "Summarizes automatically at 84% used. Click to summarize now." : "Automatic summaries are off. Click to summarize now.";
    const can = !!sess && !S.running && !S.compacting;
    return `<button class="ls-ring${cls}${S.compacting ? " busy" : ""}" data-act="ring-compact" ${can ? "" : "disabled"} aria-label="${esc(main)} ${esc(sub)}">
      <svg viewBox="0 0 36 36"><circle class="ls-ring-track" cx="18" cy="18" r="15" fill="none" stroke-width="3.2"/><circle class="ls-ring-fill" cx="18" cy="18" r="15" fill="none" stroke-width="3.2" stroke-dasharray="${C} ${C}" stroke-dashoffset="${(C * (1 - used)).toFixed(1)}" transform="rotate(-90 18 18)" stroke-linecap="round"/></svg>
      <span class="ls-ring-tip"><b>${esc(main)}</b><span>${esc(sub)}</span></span>
    </button>`;
  }
  function saveMsgEdit() {
    const e = S.editingMsg;
    const p = S.project;
    if (!e || !p || !S.session || S.running)
      return;
    const ta = root.querySelector('[data-role="msg-edit"]');
    const text = (ta?.value ?? e.text).trim();
    if (!text) {
      toast("The message is empty.", true);
      return;
    }
    flushEdits();
    S.editingMsg = null;
    S.running = true;
    send({ type: "message_edit", projectId: p.id, sessionId: S.session.id, messageId: e.id, text });
    render();
  }
  function doSend() {
    const p = S.project;
    if (!p || S.running)
      return;
    const text = S.composer.text.trim();
    if (!text && !S.composer.files.length)
      return;
    flushEdits();
    send({ type: "doodle_send", projectId: p.id, sessionId: S.session?.id ?? null, mode: !S.session && S.planNext ? "plan" : null, text, attachments: S.composer.files.map((f) => ({ name: f.name, mime: f.mime, data: f.data })) });
    S.composer = { text: "", files: [] };
    S.running = true;
    stick = true;
    render();
  }
  function startRename(kind, id) {
    S.renaming = { kind, id };
    render();
    const el = root.querySelector('[data-role="rename"]');
    el?.focus();
    el?.select();
  }
  function saveRename() {
    const r = S.renaming;
    const el = root.querySelector('[data-role="rename"]');
    S.renaming = null;
    const v = el?.value.trim() ?? "";
    if (r && v) {
      if (r.kind === "project")
        send({ type: "rename_project", id: r.id, name: v });
      else
        send({ type: "session_rename", id: r.id, title: v });
    }
    render();
  }
  function op(o) {
    if (!S.project)
      return;
    flushEdits();
    if (!("cardId" in o))
      o.cardId = ac(S.project).id;
    send({ type: "op", projectId: S.project.id, op: o });
  }
  function collectSettings() {
    const s = { ...S.settings };
    root.querySelectorAll("[data-s]").forEach((el) => {
      const key = el.dataset.s;
      if (el instanceof HTMLInputElement && el.type === "checkbox")
        s[key] = el.checked;
      else if (el instanceof HTMLInputElement && el.type === "number")
        s[key] = el.value === "" ? null : Number(el.value);
      else
        s[key] = el.value;
    });
    s.samplers = { ...S.settings.samplers };
    root.querySelectorAll("[data-sampler]").forEach((el) => {
      s.samplers[el.dataset.sampler] = el.value === "" ? null : Number(el.value);
    });
    if (s.systemPromptOverride === S.defaults.body)
      s.systemPromptOverride = null;
    s.attachmentCapBytes = typeof s.attachmentCapMB === "number" && s.attachmentCapMB > 0 ? Math.round(s.attachmentCapMB * 1048576) : null;
    delete s.attachmentCapMB;
    const hooksText = String(s.hooks ?? "").trim();
    if (!hooksText)
      s.hooks = [];
    else {
      try {
        const parsed = JSON.parse(hooksText);
        if (!Array.isArray(parsed))
          throw new Error("Tool rules must be a JSON list.");
        for (const r of parsed)
          if (!r || typeof r.tool !== "string" || r.effect !== "deny" && r.effect !== "approve")
            throw new Error('Each tool rule needs "tool" and "effect" ("deny" or "approve").');
        s.hooks = parsed;
      } catch (e) {
        toast(e?.message || "Tool rules are not valid JSON.", true);
        return null;
      }
    }
    return s;
  }
  function collectFormat() {
    const o = S.overlay;
    if (!o || o.kind !== "format")
      return null;
    const f = { ...o.draft, sections: o.draft.sections.map((x) => ({ ...x })) };
    root.querySelectorAll("[data-f]").forEach((el) => {
      const k = el.dataset.f;
      f[k] = el instanceof HTMLInputElement && el.type === "checkbox" ? el.checked : el.value;
    });
    root.querySelectorAll("[data-fsec]").forEach((el) => {
      const i = Number(el.dataset.fsec);
      if (f.sections[i])
        f.sections[i][el.dataset.fk] = el.value;
    });
    return f;
  }
  function selectionQuote(target) {
    const ta = root.querySelector(`textarea[data-target="${CSS.escape(target)}"]`);
    if (ta && ta.selectionStart !== ta.selectionEnd)
      return ta.value.slice(ta.selectionStart, ta.selectionEnd);
    const sel = window.getSelection();
    const src = root.querySelector(`[data-quote-src="${CSS.escape(target)}"]`);
    if (sel && src && sel.toString().trim() && src.contains(sel.anchorNode))
      return sel.toString();
    return "";
  }
  async function loadPicker() {
    const o = S.overlay;
    if (!o || o.kind !== "picker")
      return;
    const q = o.search;
    const res = await request("list_characters", { search: q });
    if (S.overlay !== o || o.search !== q)
      return;
    o.results = res.data;
    o.total = res.total;
    render();
  }
  async function loadChats() {
    const o = S.overlay;
    if (!o || o.kind !== "pin")
      return;
    const pc = S.project ? ac(S.project) : null;
    const res = await request("list_chats", o.onlyCard && pc?.characterId ? { characterId: pc.characterId } : {});
    if (S.overlay !== o)
      return;
    o.results = res.data;
    render();
  }
  let pickerTimer;
  let armTimer;
  root.addEventListener("click", async (e) => {
    if (suppressClick)
      return;
    const t = e.target.closest("[data-act]");
    if (!t || !root.contains(t)) {
      if (S.menu && !e.target.closest(".ls-menu")) {
        S.menu = null;
        render();
      }
      return;
    }
    const act = t.dataset.act;
    const id = t.dataset.id ?? "";
    const p = S.project;
    if (act !== "arm" && act !== "menu" && S.armed && !t.closest(".ls-menu"))
      S.armed = null;
    switch (act) {
      case "arm":
        S.armed = t.dataset.arm ?? null;
        clearTimeout(armTimer);
        armTimer = setTimeout(() => {
          S.armed = null;
          render();
        }, 3500);
        render();
        return;
      case "menu":
        S.menu = S.menu === t.dataset.menu ? null : t.dataset.menu ?? null;
        render();
        return;
      case "tab": {
        const was = S.tab;
        if (t.dataset.tab === "rel" && was !== "rel" && S.project) {
          S.tab = "rel";
          render();
          fitGraph(S.project);
        }
        setTab(t.dataset.tab);
        return;
      }
      case "toggle-expand":
        setExpanded(!S.expanded);
        return;
      case "dismiss-error":
        S.error = "";
        render();
        return;
      case "close-overlay":
        S.overlay = null;
        render();
        return;
      case "open-projects":
        S.overlay = { kind: "projects" };
        S.menu = null;
        render();
        return;
      case "open-project":
        openProject(id);
        return;
      case "new-blank":
      case "new-project": {
        flushEdits();
        const name = root.querySelector('[data-role="newproj-name"]')?.value ?? "";
        const formatId = root.querySelector('[data-role="newproj-format"]')?.value ?? S.formats.find((f) => f.enabled)?.id;
        S.session = null;
        send({ type: "project_new", name, formatId });
        S.overlay = null;
        S.tab = "sheet";
        render();
        return;
      }
      case "rename-project":
        startRename("project", id);
        return;
      case "rename-cancel":
        S.renaming = null;
        render();
        return;
      case "rename-save":
        saveRename();
        return;
      case "dup-project":
        send({ type: "project_duplicate", id });
        S.overlay = null;
        render();
        return;
      case "delete-project":
        S.armed = null;
        send({ type: "project_delete", id });
        if (p?.id === id) {
          S.project = null;
          S.history = [];
          S.session = null;
        }
        render();
        return;
      case "import-card": {
        const files = await pick([".png", ".json", ".txt", ".md", "image/png", "application/json"], false);
        const f = files[0];
        if (!f)
          return;
        const into = t.dataset.into && p ? p.id : null;
        flushEdits();
        send({ type: "import_card_file", name: f.name, data: bytesToBase64(f.bytes), intoProjectId: into });
        S.overlay = null;
        S.menu = null;
        S.tab = "sheet";
        if (!into)
          S.session = null;
        render();
        return;
      }
      case "open-settings":
        S.overlay = { kind: "settings", section: t.dataset.section ?? "doodle" };
        S.menu = null;
        render();
        return;
      case "settings-save": {
        const s = collectSettings();
        if (!s)
          return;
        send({ type: "save_settings", settings: s });
        return;
      }
      case "reset-persona": {
        const ta = root.querySelector('[data-s="persona"]');
        ta.value = S.defaults.persona;
        toast("Reset. Save to keep it.");
        return;
      }
      case "reset-body": {
        const ta = root.querySelector('[data-s="systemPromptOverride"]');
        ta.value = S.defaults.body;
        toast("Reset. Save to keep it.");
        return;
      }
      case "storage-check":
        send({ type: "storage_usage" });
        return;
      case "format-toggle": {
        const formats = S.formats.map((f) => f.id === id ? { ...f, enabled: t.checked } : f);
        if (!formats.some((f) => f.enabled)) {
          toast("Keep at least one format on.", true);
          render();
          return;
        }
        send({ type: "save_formats", formats });
        return;
      }
      case "format-open": {
        const f = S.formats.find((x) => x.id === id);
        if (f) {
          S.overlay = { kind: "format", draft: JSON.parse(JSON.stringify(f)) };
          render();
        }
        return;
      }
      case "format-dup": {
        const f = S.formats.find((x) => x.id === id);
        if (!f)
          return;
        S.overlay = { kind: "format", draft: { ...JSON.parse(JSON.stringify(f)), id: uid("fmt"), name: `${f.name} (mine)`, builtin: false, enabled: true } };
        render();
        return;
      }
      case "format-new":
        S.overlay = { kind: "format", draft: { id: uid("fmt"), name: "My format", builtin: false, enabled: true, style: "markdown", wrapInName: false, sections: [{ title: "Description", hint: "" }], doodleNote: "" } };
        render();
        return;
      case "format-delete":
        S.armed = null;
        send({ type: "save_formats", formats: S.formats.filter((f) => f.id !== id) });
        return;
      case "fsec-add": {
        const f = collectFormat();
        if (!f || S.overlay?.kind !== "format")
          return;
        f.sections.push({ title: "", hint: "" });
        S.overlay.draft = f;
        render();
        return;
      }
      case "fsec-remove": {
        const f = collectFormat();
        if (!f || S.overlay?.kind !== "format")
          return;
        f.sections.splice(Number(t.dataset.i), 1);
        S.overlay.draft = f;
        render();
        return;
      }
      case "format-save": {
        const f = collectFormat();
        if (!f)
          return;
        f.sections = f.sections.filter((s) => s.title.trim());
        const exists = S.formats.some((x) => x.id === f.id);
        send({ type: "save_formats", formats: exists ? S.formats.map((x) => x.id === f.id ? f : x) : [...S.formats, f] });
        S.overlay = { kind: "settings", section: "formats" };
        render();
        return;
      }
      case "prompt-preview":
        if (!p) {
          toast("Open a project first.", true);
          return;
        }
        S.overlay = { kind: "prompt", text: null };
        S.menu = null;
        render();
        send({ type: "prompt_preview", projectId: p.id, sessionId: S.session?.id ?? null });
        return;
      case "open-picker":
        S.overlay = { kind: "picker", mode: p ? t.dataset.mode ?? "edit" : "new", search: "", results: null, withLore: true, total: 0 };
        S.menu = null;
        render();
        loadPicker();
        return;
      case "pick-character": {
        const o = S.overlay;
        if (!o || o.kind !== "picker")
          return;
        if (o.mode === "edit" && p)
          op({ kind: "load_character", characterId: id });
        else if (o.mode === "add" && p)
          op({ kind: "load_character", characterId: id, asNewCard: true });
        else {
          flushEdits();
          S.session = null;
          send({ type: "project_new", name: "", characterId: id, withLore: o.withLore });
        }
        S.overlay = null;
        S.tab = "sheet";
        render();
        return;
      }
      case "open-instructions":
        S.overlay = { kind: "instructions" };
        S.menu = null;
        render();
        return;
      case "instructions-save": {
        const pi = root.querySelector('[data-role="instr-project"]');
        const si = root.querySelector('[data-role="instr-standing"]');
        if (pi && p && pi.value !== p.instructions) {
          editText("project:instructions", pi.value);
          sendEdit("project:instructions");
        }
        if (si && S.settings && si.value !== S.settings.standingInstructions)
          send({ type: "save_settings", settings: { ...S.settings, standingInstructions: si.value }, quiet: true });
        S.overlay = null;
        toast("Saved.");
        render();
        return;
      }
    }
    if (!p)
      return;
    switch (act) {
      case "pick-avatar": {
        const files = await pick(["image/png", "image/jpeg", "image/webp", "image/gif"], false);
        const f = files[0];
        if (!f)
          return;
        const mime = guessMime(f.name, f.mimeType);
        op({ kind: "set_avatar", cardId: t.dataset.card ?? ac(p).id, dataUrl: `data:${mime};base64,${bytesToBase64(f.bytes)}` });
        return;
      }
      case "remove-avatar":
        op({ kind: "set_avatar", cardId: t.dataset.card ?? ac(p).id, dataUrl: null });
        return;
      case "unlink-character":
        S.armed = null;
        op({ kind: "unlink_character", cardId: t.dataset.card ?? ac(p).id });
        return;
      case "card-pick":
        S.activeCardId = id;
        S.outCardId = id;
        S.menu = null;
        render();
        root.querySelector('[data-pane="main"]')?.scrollTo({ top: 0 });
        return;
      case "out-card":
        S.outCardId = id;
        S.activeCardId = id;
        render();
        return;
      case "card-add":
        S.menu = null;
        op({ kind: "add_card", name: "", formatId: t.dataset.format ?? null });
        return;
      case "card-duplicate":
        S.menu = null;
        op({ kind: "duplicate_card", cardId: id });
        return;
      case "card-move":
        op({ kind: "move_card", cardId: id, to: Number(t.dataset.to) });
        return;
      case "card-remove": {
        S.armed = null;
        const i = p.cards.findIndex((c) => c.id === id);
        const next = p.cards[i + 1] ?? p.cards[i - 1];
        S.activeCardId = next?.id ?? null;
        op({ kind: "remove_card", cardId: id });
        return;
      }
      case "rel-swapdraft": {
        const lbl = root.querySelector('[data-role="rel-label"]')?.value ?? "";
        S.relDraft = { ...S.relDraft, from: S.relDraft.to, to: S.relDraft.from, label: lbl };
        render();
        return;
      }
      case "rel-focus": {
        const el = root.querySelector("#rl-" + CSS.escape(id));
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.querySelector("input")?.focus({ preventScroll: true });
        return;
      }
      case "rel-add": {
        const d = S.relDraft;
        const label = root.querySelector('[data-role="rel-label"]')?.value.trim() ?? d.label;
        if (!d.from || !d.to) {
          S.relDraft.label = label;
          toast("Pick two people first.", true);
          return;
        }
        if (d.from === d.to) {
          toast("Pick two different people.", true);
          return;
        }
        op({ kind: "add_link", from: d.from, to: d.to, label, reciprocal: d.reciprocal });
        S.relDraft = { from: "", to: "", label: "", reciprocal: d.reciprocal };
        return;
      }
      case "rel-clear":
        S.relDraft = { from: "", to: "", label: "", reciprocal: S.relDraft.reciprocal };
        S.relSel = null;
        render();
        return;
      case "rel-person-add": {
        const input = root.querySelector('[data-role="rel-person"]');
        const name = input?.value.trim();
        if (!name)
          return;
        op({ kind: "add_node", name, note: "" });
        return;
      }
      case "rel-person-remove":
        S.armed = null;
        op({ kind: "remove_node", id });
        return;
      case "rel-remove":
        S.armed = null;
        op({ kind: "remove_link", id });
        return;
      case "rel-flip":
        op({ kind: "link_opt", id, key: "reverse", value: true });
        return;
      case "rel-recip":
        op({ kind: "link_opt", id, key: "reciprocal", value: t.dataset.value === "true" });
        return;
      case "rel-arrange": {
        const pos = autoLayout(p, true);
        p.rel.pos = pos;
        op({ kind: "rel_positions", pos });
        fitGraph(p);
        render();
        return;
      }
      case "g-zoom":
        zoomGraph(p, Number(t.dataset.d) || 1);
        return;
      case "g-fit":
        fitGraph(p);
        redrawGraph(p);
        return;
      case "g-tall":
        S.relView.tall = !S.relView.tall;
        fitGraph(p);
        render();
        if (S.relView.tall)
          root.querySelector(".ls-graphwrap")?.scrollIntoView({ block: "start" });
        return;
      case "rel-ask":
        toDoodle("Look at the relationship map and ask me about the connections that are missing or vague.");
        return;
      case "unlink-lorebook":
        S.armed = null;
        op({ kind: "unlink_lorebook", bookId: t.dataset.book ?? ab(p).id });
        return;
      case "open-books": {
        S.menu = null;
        const o = { kind: "books", results: null, asNew: !!t.dataset.new };
        S.overlay = o;
        render();
        const res = await request("list_world_books");
        if (S.overlay === o) {
          o.results = res.data;
          render();
        }
        return;
      }
      case "pick-book": {
        const o = S.overlay;
        op({ kind: "load_world_book", worldBookId: id, bookId: ab(p).id, asNewBook: o?.kind === "books" && o.asNew });
        S.overlay = null;
        render();
        return;
      }
      case "desc-mode":
        op({ kind: "description_mode", mode: t.dataset.mode, cardId: t.dataset.card ?? ac(p).id });
        return;
      case "split-raw":
        op({ kind: "split_raw", cardId: t.dataset.card ?? ac(p).id });
        return;
      case "sec-add":
        op({ kind: "add_section", title: "New section", cardId: t.dataset.card ?? ac(p).id });
        return;
      case "sec-up":
      case "sec-down": {
        const hit = findSection(p, id);
        if (!hit)
          return;
        op({ kind: "move_section", id, cardId: hit[0].id, to: hit[0].sections.indexOf(hit[1]) + (act === "sec-up" ? -1 : 1) });
        return;
      }
      case "sec-remove":
        S.armed = null;
        op({ kind: "remove_section", id });
        return;
      case "greeting-add":
        op({ kind: "add_greeting", cardId: t.dataset.card ?? ac(p).id });
        return;
      case "greeting-remove":
        S.armed = null;
        op({ kind: "remove_greeting", id });
        return;
      case "entry-toggle":
        if (S.openEntries.has(id))
          S.openEntries.delete(id);
        else
          S.openEntries.add(id);
        render();
        return;
      case "entry-add":
        S.menu = null;
        pendingOpenEntry = true;
        op({ kind: "add_entry", template: t.dataset.template, title: "", bookId: ab(p).id });
        return;
      case "entry-up":
      case "entry-down": {
        const hit = findEntry(p, id);
        if (hit)
          op({ kind: "move_entry", id, to: hit[0].entries.indexOf(hit[1]) + (act === "entry-up" ? -1 : 1) });
        return;
      }
      case "book-pick":
        S.activeBookId = id;
        S.menu = null;
        render();
        return;
      case "book-add":
        S.menu = null;
        op({ kind: "add_book", name: "" });
        return;
      case "book-remove": {
        S.armed = null;
        const i = p.lorebooks.findIndex((b) => b.id === t.dataset.book);
        S.activeBookId = (p.lorebooks[i + 1] ?? p.lorebooks[i - 1])?.id ?? null;
        op({ kind: "remove_book", bookId: t.dataset.book });
        return;
      }
      case "entry-remove":
        S.armed = null;
        op({ kind: "remove_entry", id });
        return;
      case "proposal-keep":
        send({ type: "proposal_keep", projectId: p.id, id });
        return;
      case "proposal-keep-all":
        send({ type: "proposal_keep_all", projectId: p.id, scope: t.dataset.scope ?? "all" });
        return;
      case "proposal-decline":
        send({ type: "proposal_decline", projectId: p.id, id });
        return;
      case "proposal-edit": {
        const pr = p.proposals.find((x) => x.id === id);
        if (pr) {
          S.editingProposal.set(id, pr.after);
          render();
        }
        return;
      }
      case "proposal-edit-cancel":
        S.editingProposal.delete(id);
        render();
        return;
      case "proposal-keep-edited": {
        const v = S.editingProposal.get(id);
        S.editingProposal.delete(id);
        send({ type: "proposal_keep", projectId: p.id, id, edited: v ?? null });
        return;
      }
      case "jump-proposal": {
        const cur = ac(p);
        const sheetProps = p.proposals.filter((x) => cardOfTarget(p, x.target));
        const pr = sheetProps.find((x) => cardOfTarget(p, x.target)?.id === cur.id) ?? sheetProps[0];
        if (!pr)
          return;
        const owner = cardOfTarget(p, pr.target);
        if (owner && owner.id !== cur.id) {
          S.activeCardId = owner.id;
          render();
        }
        const el = root.querySelector(`[data-block="${CSS.escape(pr.target)}"]`);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      case "jump":
        root.querySelector("#" + CSS.escape(id))?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      case "chip":
        toDoodle(t.dataset.draft ?? "");
        return;
      case "ask-doodle":
        toDoodle(`About ${targetLabel(p, t.dataset.for)}: `);
        return;
      case "comment": {
        const target = t.dataset.for;
        S.commentDraft = { target, quote: selectionQuote(target) };
        render();
        root.querySelector('[data-role="comment-draft"]')?.focus();
        return;
      }
      case "comment-cancel":
        S.commentDraft = null;
        render();
        return;
      case "comment-save": {
        const input = root.querySelector('[data-role="comment-draft"]');
        if (!input?.value.trim() || !S.commentDraft)
          return;
        send({ type: "comment_add", projectId: p.id, target: S.commentDraft.target, quote: S.commentDraft.quote, text: input.value.trim() });
        S.commentDraft = null;
        return;
      }
      case "comment-resolve":
        send({ type: "comment_resolve", projectId: p.id, id, resolved: t.dataset.resolved === "true" });
        return;
      case "comment-delete":
        S.armed = null;
        send({ type: "comment_delete", projectId: p.id, id });
        return;
      case "copy-all": {
        const c = compileProjectCard(p, cardById(p, S.outCardId) ?? ac(p), S.formats);
        await copy(COMPILED_LABELS.filter(([k]) => compiledValue(c, k).trim()).map(([k, l]) => `## ${l}

${compiledValue(c, k)}`).join(`

`));
        return;
      }
      case "copy-field":
        await copy(compiledValue(compileProjectCard(p, cardById(p, t.dataset.card) ?? ac(p), S.formats), t.dataset.key));
        return;
      case "open-export":
        S.overlay = { kind: "export" };
        render();
        return;
      case "export":
        send({ type: "export", projectId: p.id, cardId: t.dataset.card ?? ac(p).id, bookId: t.dataset.book ?? null, kind: t.dataset.kind });
        return;
      case "open-apply":
        flushEdits();
        S.overlay = { kind: "apply", preview: null, busy: false, cards: new Map, books: new Set, deleteRemote: new Set, note: "" };
        render();
        setTimeout(() => send({ type: "apply_preview", projectId: p.id }), 80);
        return;
      case "apply-commit": {
        const o = S.overlay;
        if (!o || o.kind !== "apply" || !o.preview)
          return;
        o.busy = true;
        render();
        const cards = [...o.cards].filter(([, c]) => c.on).map(([cardId, c]) => ({ cardId, fields: [...c.fields], avatar: c.avatar }));
        send({ type: "apply_commit", projectId: p.id, cards, books: [...o.books], deleteRemote: [...o.deleteRemote] });
        return;
      }
      case "hfilter":
        S.hFilter = t.dataset.f;
        render();
        return;
      case "change-toggle":
        if (e.target.closest('[data-act="revert"]'))
          return;
        if (S.openChanges.has(id))
          S.openChanges.delete(id);
        else
          S.openChanges.add(id);
        render();
        return;
      case "revert":
        send({ type: "revert", projectId: p.id, changeId: id });
        return;
      case "send":
        doSend();
        return;
      case "stop":
        if (S.session)
          send({ type: "doodle_stop", sessionId: S.session.id });
        return;
      case "attach": {
        const files = await pick(["image/*", ".txt", ".md", ".json", ".png", ".csv", ".html"], true);
        for (const f of files) {
          const mime = guessMime(f.name, f.mimeType);
          const data = bytesToBase64(f.bytes);
          S.composer.files.push({ name: f.name, mime, data, preview: mime.startsWith("image/") ? `data:${mime};base64,${data}` : undefined });
        }
        render();
        return;
      }
      case "unattach":
        S.composer.files.splice(Number(t.dataset.i), 1);
        render();
        return;
      case "session-new":
        S.menu = null;
        send({ type: "session_new", projectId: p.id });
        return;
      case "session-rename": {
        S.menu = null;
        if (S.session)
          startRename("session", S.session.id);
        return;
      }
      case "session-link":
        S.menu = null;
        if (S.session)
          send({ type: "session_link", id: S.session.id, projectId: p.id, linked: t.dataset.linked === "true" });
        return;
      case "session-default":
        S.menu = null;
        if (S.session)
          send({ type: "session_default", projectId: p.id, id: S.session.id });
        return;
      case "session-delete":
        if (S.armed !== "sdel") {
          S.armed = "sdel";
          clearTimeout(armTimer);
          armTimer = setTimeout(() => {
            S.armed = null;
            render();
          }, 3500);
          render();
          return;
        }
        S.armed = null;
        S.menu = null;
        if (S.session)
          send({ type: "session_delete", id: S.session.id });
        S.session = null;
        render();
        return;
      case "compact-now":
        S.menu = null;
        if (S.session && !S.running) {
          S.compacting = true;
          send({ type: "compact_now", id: S.session.id });
        }
        render();
        return;
      case "clear-summary":
        S.menu = null;
        if (S.session)
          send({ type: "session_clear_summary", id: S.session.id });
        return;
      case "unpin":
        if (S.session)
          send({ type: "session_pin_chat", id: S.session.id, chatId: null });
        return;
      case "open-pin": {
        S.menu = null;
        if (!S.session) {
          toast("Send Doodle a message first, then pin a chat to that conversation.", true);
          render();
          return;
        }
        S.overlay = { kind: "pin", results: null, chat: null, length: null, from: 0, to: 0, onlyCard: !!ac(p).characterId };
        render();
        loadChats();
        return;
      }
      case "pin-pick": {
        const o = S.overlay;
        if (!o || o.kind !== "pin")
          return;
        o.chat = o.results?.find((c) => c.id === id) ?? null;
        o.length = null;
        render();
        const res = await request("chat_length", { chatId: id });
        if (S.overlay !== o)
          return;
        o.length = res.length;
        const lim = S.settings?.chatReadLimit ?? 60;
        o.to = Math.max(0, res.length - 1);
        o.from = Math.max(0, res.length - lim);
        render();
        return;
      }
      case "pin-back": {
        const o = S.overlay;
        if (o?.kind === "pin") {
          o.chat = null;
          render();
        }
        return;
      }
      case "pin-save": {
        const o = S.overlay;
        if (!o || o.kind !== "pin" || !o.chat || !S.session)
          return;
        const from = Number(root.querySelector('[data-role="pin-from"]').value) || 0;
        const to = Number(root.querySelector('[data-role="pin-to"]').value) || 0;
        send({ type: "session_pin_chat", id: S.session.id, chatId: o.chat.id, chatName: o.chat.name, characterName: o.chat.characterName, from: Math.min(from, to), to: Math.max(from, to) });
        S.overlay = null;
        render();
        return;
      }
      case "approve":
        send({ type: "doodle_approve", id, approved: t.dataset.ok === "true" });
        S.approvals = S.approvals.filter((a) => a.id !== id);
        render();
        return;
      case "ask-pick": {
        const qi = Number(t.dataset.q);
        const ask = S.session?.messages.find((m) => m.ask?.id === id)?.ask;
        if (!ask)
          return;
        const picks = S.askPicks.get(id) ?? ask.questions.map(() => new Set);
        const o = t.dataset.o;
        const set = picks[qi];
        if (t.dataset.multi === "true") {
          if (set.has(o))
            set.delete(o);
          else
            set.add(o);
        } else {
          const had = set.has(o);
          set.clear();
          if (!had)
            set.add(o);
        }
        S.askPicks.set(id, picks);
        renderThreadOnly();
        return;
      }
      case "ask-send":
      case "ask-skip": {
        const ask = S.session?.messages.find((m) => m.ask?.id === id)?.ask;
        if (!ask)
          return;
        const picks = S.askPicks.get(id) ?? ask.questions.map(() => new Set);
        const answers = act === "ask-skip" ? ask.questions.map(() => []) : ask.questions.map((_, qi) => {
          const other = root.querySelector(`[data-role="ask-other"][data-id="${id}"][data-q="${qi}"]`)?.value.trim();
          return [...picks[qi], ...other ? [other] : []];
        });
        ask.answers = answers;
        send({ type: "doodle_answer", id, answers });
        renderThreadOnly();
        return;
      }
      case "tool-toggle":
        if (S.openTools.has(id))
          S.openTools.delete(id);
        else
          S.openTools.add(id);
        renderThreadOnly();
        return;
      case "reason-toggle": {
        const body = root.querySelector(`[data-rb="${CSS.escape(id)}"]`);
        if (body) {
          S.openReasoning.delete(id);
          S.closedReasoning.add(id);
        } else {
          S.openReasoning.add(id);
          S.closedReasoning.delete(id);
        }
        renderThreadOnly();
        return;
      }
      case "copy-msg": {
        const m = S.session?.messages.find((x) => x.id === id);
        if (m)
          await copy(m.text);
        return;
      }
      case "msg-delete":
        if (S.session)
          send({ type: "message_delete", sessionId: S.session.id, messageId: id });
        return;
      case "msg-edit": {
        const m = S.session?.messages.find((x) => x.id === id);
        if (!m || S.running)
          return;
        S.editingMsg = { id, text: m.text };
        render();
        const ta = root.querySelector('[data-role="msg-edit"]');
        if (ta) {
          autosize(ta);
          ta.focus();
          ta.setSelectionRange(ta.value.length, ta.value.length);
        }
        return;
      }
      case "msg-edit-cancel":
        S.editingMsg = null;
        render();
        return;
      case "plan-toggle": {
        if (S.running) {
          toast("Wait for Doodle to finish first.", true);
          return;
        }
        if (!S.session) {
          S.planNext = !S.planNext;
          render();
          return;
        }
        const next = S.session.mode === "plan" ? "build" : "plan";
        S.session.mode = next;
        send({ type: "session_mode", id: S.session.id, mode: next });
        render();
        return;
      }
      case "build-plan": {
        if (!S.session || S.running)
          return;
        S.session.mode = "build";
        send({ type: "session_mode", id: S.session.id, mode: "build" });
        S.composer.text = "Go ahead and build the plan.";
        doSend();
        return;
      }
      case "msg-edit-save":
        saveMsgEdit();
        return;
      case "ring-compact":
        if (!S.session || S.running || S.compacting)
          return;
        S.compacting = true;
        send({ type: "compact_now", id: S.session.id });
        render();
        return;
    }
  });
  let pendingOpenEntry = false;
  function liveCounts(target, value) {
    const p = S.project;
    if (!p)
      return;
    const t = root.querySelector(`[data-tok-for="${CSS.escape(target)}"]`);
    if (t) {
      const n = estTokens(value);
      t.textContent = n ? `~${fmtTok(n)}` : "";
    }
    const total = root.querySelector('[data-role="total-tok"]');
    if (total) {
      const c = compileProjectCard(p, ac(p), S.formats);
      const n = COMPILED_LABELS.reduce((k, [key]) => k + estTokens(compiledValue(c, key)), 0);
      const budget = S.settings?.tokenBudget;
      total.textContent = `~${fmtTok(n)} tokens${budget ? ` / ${fmtTok(budget)}` : ""}`;
    }
    const rl = /^rel:([^:]+):label$/.exec(target);
    if (rl) {
      const el = root.querySelector(`[data-lbl="${CSS.escape(rl[1])}"]`);
      if (el)
        el.textContent = value.length > 22 ? value.slice(0, 21) + "…" : value || "related";
    }
    const nn = /^node:([^:]+):name$/.exec(target);
    if (nn) {
      const el = root.querySelector(`[data-nm="${CSS.escape(nn[1])}"]`);
      if (el)
        el.textContent = value.length > 16 ? value.slice(0, 15) + "…" : value;
    }
    if (/^lorebook:[^:]+:name$/.test(target)) {
      const pill = root.querySelector(`.ls-cpill.on .ls-cpill-name`);
      if (pill && S.project) {
        const b = ab(S.project);
        pill.textContent = bookDisplayName(S.project, b);
      }
    }
    if (/^card:[^:]+:name$/.test(target)) {
      const pill = root.querySelector(`.ls-cpill.on .ls-cpill-name`);
      if (pill)
        pill.textContent = value.trim() || "Unnamed card";
      const nameEl = root.querySelector(".ls-projname");
      if (nameEl)
        nameEl.textContent = p.name;
    }
  }
  root.addEventListener("input", (e) => {
    const el = e.target;
    const target = el.dataset.target;
    if (target) {
      editText(target, el.value);
      if (el instanceof HTMLTextAreaElement)
        autosize(el);
      liveCounts(target, el.value);
      return;
    }
    const role = el.dataset.role;
    if (role === "composer") {
      S.composer.text = el.value;
      autosize(el);
      return;
    }
    if (role === "msg-edit") {
      if (S.editingMsg)
        S.editingMsg.text = el.value;
      autosize(el);
      return;
    }
    if (role === "proposal-edit") {
      S.editingProposal.set(el.dataset.id, el.value);
      autosize(el);
      return;
    }
    if (role === "hsearch") {
      S.hSearch = el.value;
      clearTimeout(pickerTimer);
      pickerTimer = setTimeout(render, 250);
      return;
    }
    if (role === "picker-search") {
      const o = S.overlay;
      if (o?.kind !== "picker")
        return;
      o.search = el.value;
      clearTimeout(pickerTimer);
      pickerTimer = setTimeout(() => {
        o.results = null;
        render();
        loadPicker();
      }, 300);
    }
  });
  root.addEventListener("change", (e) => {
    const el = e.target;
    const kind = el.dataset.change;
    if (!kind)
      return;
    const p = S.project;
    const o = S.overlay;
    switch (kind) {
      case "format": {
        const f = S.formats.find((x) => x.id === el.value);
        const card = p ? cardById(p, el.dataset.card) ?? ac(p) : null;
        if (f && card)
          op({ kind: "set_format", cardId: card.id, formatId: f.id, addMissing: card.sections.every((s) => !s.body.trim()) });
        return;
      }
      case "show-resolved":
        S.showResolved = el.checked;
        render();
        return;
      case "lore-link":
        op({ kind: "lore_opt", key: "linkToCharacter", value: el.checked, bookId: el.dataset.book ?? null });
        return;
      case "entry-book":
        if (el.value)
          op({ kind: "entry_to_book", id: el.dataset.id, bookId: el.value });
        return;
      case "entry-opt": {
        const v = el instanceof HTMLInputElement && el.type === "checkbox" ? el.checked : Number(el.value);
        op({ kind: "entry_opt", id: el.dataset.id, key: el.dataset.key, value: v });
        return;
      }
      case "session": {
        flushEdits();
        if (!el.value) {
          S.session = null;
          render();
          return;
        }
        send({ type: "session_open", id: el.value });
        return;
      }
      case "picker-lore":
        if (o?.kind === "picker")
          o.withLore = el.checked;
        return;
      case "pin-only":
        if (o?.kind === "pin") {
          o.onlyCard = el.checked;
          o.results = null;
          render();
          loadChats();
        }
        return;
      case "apply-field":
        if (o?.kind === "apply") {
          const c = o.cards.get(el.dataset.card);
          const k = el.dataset.key;
          if (c)
            el.checked ? c.fields.add(k) : c.fields.delete(k);
        }
        return;
      case "apply-card":
        if (o?.kind === "apply") {
          const c = o.cards.get(el.dataset.card);
          if (c) {
            c.on = el.checked;
            render();
          }
        }
        return;
      case "apply-book":
        if (o?.kind === "apply") {
          const k = el.dataset.book;
          el.checked ? o.books.add(k) : o.books.delete(k);
          render();
        }
        return;
      case "apply-avatar":
        if (o?.kind === "apply") {
          const c = o.cards.get(el.dataset.card);
          if (c)
            c.avatar = el.checked;
        }
        return;
      case "rel-output":
        op({ kind: "rel_output", output: el.value });
        return;
      case "rel-recip-draft":
        S.relDraft.reciprocal = el.checked;
        return;
      case "rel-from":
        S.relDraft.from = el.value;
        return;
      case "rel-to":
        S.relDraft.to = el.value;
        return;
      case "apply-delremote":
        if (o?.kind === "apply") {
          const k = el.dataset.id;
          el.checked ? o.deleteRemote.add(k) : o.deleteRemote.delete(k);
        }
        return;
    }
  });
  root.addEventListener("keydown", (e) => {
    const el = e.target;
    if (el.dataset?.role === "rename" && e.key === "Escape") {
      e.preventDefault();
      S.renaming = null;
      render();
      return;
    }
    if (el.dataset?.role === "msg-edit" && e.key === "Escape") {
      e.preventDefault();
      S.editingMsg = null;
      render();
      return;
    }
    if (e.key === "Escape") {
      if (S.menu) {
        S.menu = null;
        render();
        return;
      }
      if (S.overlay) {
        S.overlay = null;
        render();
        return;
      }
      if (S.expanded) {
        setExpanded(false);
        return;
      }
    }
    if (el.dataset?.role === "composer" && e.key === "Enter" && !e.isComposing) {
      const mod = e.ctrlKey || e.metaKey;
      if (mod || !e.shiftKey && !e.altKey && enterSends()) {
        e.preventDefault();
        doSend();
      }
      return;
    }
    if (el.dataset?.role === "msg-edit") {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        S.editingMsg = null;
        render();
        return;
      }
      if (e.key === "Enter" && !e.isComposing && (e.ctrlKey || e.metaKey || !e.shiftKey && enterSends())) {
        e.preventDefault();
        saveMsgEdit();
        return;
      }
    }
    if (el.dataset?.role === "comment-draft" && e.key === "Enter") {
      e.preventDefault();
      root.querySelector('[data-act="comment-save"]')?.click();
      return;
    }
    if (el.dataset?.role === "comment-reply" && e.key === "Enter") {
      e.preventDefault();
      const v = el.value.trim();
      if (v && S.project)
        send({ type: "comment_reply", projectId: S.project.id, id: el.dataset.id, text: v });
      return;
    }
    if (el.dataset?.role === "picker-search" && e.key === "Enter")
      e.preventDefault();
    if (el.dataset?.role === "rename" && e.key === "Enter") {
      e.preventDefault();
      saveRename();
      return;
    }
    if (el.dataset?.role === "rename" && e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      S.renaming = null;
      render();
      return;
    }
  });
  root.addEventListener("focusout", (e) => {
    const el = e.target;
    const target = el.dataset?.target;
    if (target && pend.has(target))
      sendEdit(target);
  });
  function setExpanded(next) {
    if (S.expanded === next)
      return;
    S.expanded = next;
    if (next)
      document.body.appendChild(root);
    else
      host.appendChild(root);
    render();
  }
  const onDocKey = (e) => {
    if (e.key !== "Escape" || !S.expanded || root.contains(e.target))
      return;
    if (S.overlay) {
      S.overlay = null;
      render();
      return;
    }
    setExpanded(false);
  };
  document.addEventListener("keydown", onDocKey);
  let resizeTimer;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (S.expanded)
        render();
    }, 150);
  };
  window.addEventListener("resize", onResize);
  const unsub = ctx.onBackendMessage((msg) => {
    if (msg?.requestId && waiting.has(msg.requestId)) {
      const cb = waiting.get(msg.requestId);
      waiting.delete(msg.requestId);
      cb(msg);
      return;
    }
    switch (msg?.type) {
      case "init": {
        S.ready = true;
        S.version = msg.version;
        S.settings = msg.settings;
        S.defaults = msg.defaults;
        S.formats = msg.formats;
        S.projects = msg.projects;
        S.sessions = msg.sessions;
        S.connections = msg.connections;
        S.missing = msg.missing ?? [];
        const last = msg.ui?.lastProjectId;
        if (last && S.projects.some((p) => p.id === last))
          send({ type: "project_open", id: last });
        else if (S.projects[0])
          send({ type: "project_open", id: S.projects[0].id });
        render();
        return;
      }
      case "lists":
        S.projects = msg.projects;
        S.sessions = msg.sessions;
        render();
        return;
      case "project": {
        const incoming = msg.project;
        const switched = S.project?.id !== incoming.id;
        if (!switched) {
          for (const [target, e] of pend)
            if (e.projectId === incoming.id)
              writeTarget(incoming, target, e.value);
        }
        for (const id of [...S.editingProposal.keys()])
          if (!incoming.proposals.some((x) => x.id === id))
            S.editingProposal.delete(id);
        if (pendingOpenEntry && S.project && allEntries(incoming).length > allEntries(S.project).length) {
          const added = allEntries(incoming).find((e) => !findEntry(S.project, e.id));
          if (added)
            S.openEntries.add(added.id);
          pendingOpenEntry = false;
        }
        S.project = incoming;
        if (pendingFocus && cardById(incoming, pendingFocus)) {
          S.activeCardId = pendingFocus;
          pendingFocus = null;
        } else if (switched || !cardById(incoming, S.activeCardId)) {
          S.activeCardId = incoming.cards[0]?.id ?? null;
          S.outCardId = null;
        }
        if (S.relSel && !incoming.cards.some((c) => c.id === S.relSel) && !incoming.rel.nodes.some((n) => n.id === S.relSel))
          S.relSel = null;
        if (msg.history)
          S.history = msg.history;
        if (switched) {
          S.openChanges.clear();
          S.commentDraft = null;
          send({ type: "save_ui", lastProjectId: incoming.id, lastSessionId: null });
          const sid = incoming.defaultSessionId;
          if (sid && (!S.session || !incoming.sessionIds.includes(S.session.id)))
            send({ type: "session_open", id: sid });
          else if (!sid)
            S.session = null;
        }
        render();
        return;
      }
      case "history":
        if (S.project?.id === msg.projectId) {
          S.history = msg.history;
          if (S.tab === "history")
            render();
        }
        return;
      case "session":
        S.compacting = false;
        if (S.editingMsg && !msg.session?.messages?.some((x) => x.id === S.editingMsg.id))
          S.editingMsg = null;
        S.session = msg.session;
        S.running = !!msg.running;
        render();
        return;
      case "doodle_progress": {
        if (!S.session || S.session.id !== msg.sessionId)
          return;
        const m = msg.message;
        const i = S.session.messages.findIndex((x) => x.id === m.id);
        if (i >= 0)
          S.session.messages[i] = m;
        else
          S.session.messages.push(m);
        S.running = true;
        renderThreadOnly();
        return;
      }
      case "doodle_done":
        if (S.session && S.session.id === msg.session.id) {
          S.session = msg.session;
          S.running = false;
          S.approvals = S.approvals.filter((a) => a.sessionId !== msg.session.id);
          render();
        }
        return;
      case "doodle_approval":
        S.approvals.push({ id: msg.id, sessionId: msg.sessionId, tool: msg.tool, summary: msg.summary });
        render();
        return;
      case "doodle_approval_closed":
        S.approvals = S.approvals.filter((a) => a.id !== msg.id);
        render();
        return;
      case "focus_book":
        if (S.project?.id === msg.projectId) {
          S.activeBookId = msg.bookId;
          if (S.tab !== "doodle")
            S.tab = "lore";
          render();
        }
        return;
      case "focus_card":
        if (S.project && S.project.id === msg.projectId && cardById(S.project, msg.cardId)) {
          S.activeCardId = msg.cardId;
          S.outCardId = msg.cardId;
          if (S.tab !== "doodle")
            S.tab = "sheet";
          render();
        } else
          pendingFocus = msg.cardId;
        return;
      case "open_apply":
        if (S.project?.id !== msg.projectId)
          return;
        S.overlay = { kind: "apply", preview: null, busy: false, cards: new Map, books: new Set, deleteRemote: new Set, note: msg.note || "" };
        render();
        send({ type: "apply_preview", projectId: msg.projectId });
        return;
      case "apply_preview": {
        const o = S.overlay;
        if (o?.kind !== "apply")
          return;
        o.preview = msg.preview;
        o.cards = new Map(msg.preview.cards.map((c) => [c.cardId, {
          on: c.fields.some((f) => f.changed) || c.avatar && c.target.kind === "create",
          fields: new Set(c.fields.filter((f) => f.changed && !f.clears).map((f) => f.key)),
          avatar: c.avatar
        }]));
        o.books = new Set((msg.preview.books ?? []).filter((b) => b.entries.length).map((b) => b.bookId));
        render();
        return;
      }
      case "applied":
        toast(`Applied: ${msg.summary}`);
        if (S.overlay?.kind === "apply")
          S.overlay = null;
        render();
        return;
      case "download":
        download(msg.name, msg.mime, msg.text, msg.base64);
        return;
      case "settings":
        S.settings = msg.settings;
        render();
        return;
      case "formats":
        S.formats = msg.formats;
        render();
        return;
      case "storage_usage":
        S.storageUsed = msg.attachments;
        render();
        return;
      case "prompt_preview":
        if (S.overlay?.kind === "prompt") {
          S.overlay.text = msg.text;
          render();
        }
        return;
      case "toast":
        toast(msg.text);
        return;
      case "error":
        toast(msg.message, true);
        if (S.overlay?.kind === "apply") {
          S.overlay.busy = false;
          render();
        }
        if (msg.requestType === "doodle_send" || msg.requestType === "message_edit") {
          S.running = false;
          render();
        }
        if (msg.requestType === "compact_now" && S.compacting) {
          S.compacting = false;
          render();
        }
        return;
    }
  });
  render();
  send({ type: "init" });
  return () => {
    flushEdits();
    unsub();
    window.removeEventListener("resize", onResize);
    vv?.removeEventListener("resize", fitKeyboard);
    vv?.removeEventListener("scroll", fitKeyboard);
    document.removeEventListener("keydown", onDocKey);
    removeStyle();
    if (S.expanded)
      setExpanded(false);
    root.remove();
    host.classList.remove("ls-host");
    tab.destroy();
  };
}
export {
  setup
};
