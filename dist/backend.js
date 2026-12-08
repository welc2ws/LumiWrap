// @bun
// src/shared.ts
var VERSION = "0.1.1";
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
var ASK_LIMITS = {
  maxQuestions: { def: 4, min: 1, max: 20 },
  maxOptions: { def: 4, min: 2, max: 12 },
  headerMaxChars: { def: 12, min: 4, max: 40 },
  timeoutMinutes: { def: 10, min: 0, max: 1440 }
};
var DEFAULT_PERSONA = `Your name is Doodle. You are the LumiSheet helper: a scruffy, sunny puppy girl who lives in the user's character-sheet studio. Lore-building is your specialty, and you are inquisitive as hell.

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
- She puts the work in the sheet and the lorebook through her tools, not in chat. Chat is for talking about it.`;
function defaultSettings() {
  const samplers = {};
  for (const d of SAMPLER_DEFS)
    samplers[d.key] = null;
  return {
    persona: DEFAULT_PERSONA,
    systemPromptOverride: null,
    standingInstructions: "",
    connectionId: null,
    samplers,
    jailbreak: "",
    jailbreakPlacement: "system_suffix",
    reasoningEffort: "inherit",
    showReasoning: true,
    cacheMode: "off",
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
    tokenBudget: null
  };
}
var num = (v, min, max, def) => typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
var posOrNull = (v) => typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : null;
var pick = (v, allowed, def) => typeof v === "string" && allowed.includes(v) ? v : def;
function normalizeSettings(raw) {
  const d = defaultSettings();
  const s = raw && typeof raw === "object" ? raw : {};
  const samplers = { ...d.samplers };
  if (s.samplers && typeof s.samplers === "object") {
    for (const def of SAMPLER_DEFS) {
      const v = s.samplers[def.key];
      samplers[def.key] = typeof v === "number" && Number.isFinite(v) ? Math.min(def.max, Math.max(def.min, v)) : null;
    }
  }
  const hooks = Array.isArray(s.hooks) ? s.hooks.filter((h) => h && typeof h.tool === "string" && h.tool.trim() && (h.effect === "deny" || h.effect === "approve")).slice(0, 64).map((h) => ({ tool: h.tool.trim(), effect: h.effect, ...typeof h.message === "string" && h.message.trim() ? { message: h.message.trim() } : {} })) : [];
  return {
    persona: typeof s.persona === "string" && s.persona.trim() ? s.persona : d.persona,
    systemPromptOverride: typeof s.systemPromptOverride === "string" && s.systemPromptOverride.trim() ? s.systemPromptOverride : null,
    standingInstructions: typeof s.standingInstructions === "string" ? s.standingInstructions : "",
    connectionId: typeof s.connectionId === "string" && s.connectionId ? s.connectionId : null,
    samplers,
    jailbreak: typeof s.jailbreak === "string" ? s.jailbreak : "",
    jailbreakPlacement: pick(s.jailbreakPlacement, ["system_suffix", "user_suffix", "assistant_prefill"], "system_suffix"),
    reasoningEffort: pick(s.reasoningEffort, ["inherit", "off", "minimal", "low", "medium", "high", "max"], "inherit"),
    showReasoning: s.showReasoning !== false,
    cacheMode: pick(s.cacheMode, ["off", "system_only", "full"], "off"),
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
    tokenBudget: posOrNull(s.tokenBudget)
  };
}
var CHARACTER_SECTIONS = [
  { title: "Identity", hint: "Name, age, role, what they are. The facts the story leans on." },
  { title: "Appearance", hint: "What someone notices first, then the details that come up in scenes." },
  { title: "Personality", hint: "How they behave, especially under pressure. Behaviour beats adjectives." },
  { title: "Backstory", hint: "Only the history that explains who they are now." },
  { title: "Relationships", hint: "Who matters to them and what the dynamic is." },
  { title: "Speech", hint: "How they talk: rhythm, words they lean on, what they avoid saying." },
  { title: "Notes", hint: "Anything that does not fit above." }
];
var BUILTIN_FORMATS = [
  {
    id: "xml",
    name: "Tagged sections",
    builtin: true,
    enabled: true,
    style: "xml",
    wrapInName: true,
    sections: CHARACTER_SECTIONS,
    doodleNote: "Each section is wrapped in an XML-style tag named after the character and section. Keep section bodies as plain prose or short lists, no nested tags."
  },
  {
    id: "markdown",
    name: "Markdown headers",
    builtin: true,
    enabled: true,
    style: "markdown",
    wrapInName: false,
    sections: CHARACTER_SECTIONS,
    doodleNote: 'Sections become "## Title" headers. Bodies can use short bullet lists.'
  },
  {
    id: "plain",
    name: "Plain prose",
    builtin: true,
    enabled: true,
    style: "plain",
    wrapInName: false,
    sections: [
      { title: "Who they are", hint: "A paragraph or two of natural prose." },
      { title: "How they act", hint: "Behaviour, habits and voice, in prose." },
      { title: "Their world", hint: "History and people, in prose." }
    ],
    doodleNote: "Write flowing prose paragraphs. Section titles are only labels for organising and are not printed."
  },
  {
    id: "brackets",
    name: "Bracketed traits",
    builtin: true,
    enabled: false,
    style: "brackets",
    wrapInName: false,
    sections: CHARACTER_SECTIONS,
    doodleNote: "Each section becomes one bracketed line like [Title: trait; trait; trait]. Keep items short and separated by semicolons."
  }
];
function mergeFormats(stored) {
  const list = Array.isArray(stored) ? stored : [];
  const byId = new Map(list.filter((f) => f && typeof f.id === "string").map((f) => [f.id, f]));
  const out = BUILTIN_FORMATS.map((b) => {
    const s = byId.get(b.id);
    return s ? { ...b, enabled: s.enabled !== false } : { ...b };
  });
  for (const f of list) {
    if (!f || typeof f.id !== "string" || BUILTIN_FORMATS.some((b) => b.id === f.id))
      continue;
    out.push({
      id: f.id,
      name: typeof f.name === "string" && f.name.trim() ? f.name : "Custom format",
      builtin: false,
      enabled: f.enabled !== false,
      style: pick(f.style, ["xml", "markdown", "plain", "brackets"], "markdown"),
      wrapInName: !!f.wrapInName,
      sections: Array.isArray(f.sections) ? f.sections.filter((s) => s && typeof s.title === "string").map((s) => ({ title: s.title, hint: typeof s.hint === "string" ? s.hint : "" })) : [],
      doodleNote: typeof f.doodleNote === "string" ? f.doodleNote : ""
    });
  }
  return out;
}
function slugTag(s) {
  return s.trim().replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase() || "section";
}
function compileDescription(p, format) {
  if (p.descriptionMode === "raw")
    return p.rawDescription.trim();
  const style = format?.style ?? "markdown";
  const name = p.card.name.trim();
  const filled = p.sections.filter((s) => s.body.trim());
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
function splitDescription(text, newId) {
  const t = text.replace(/\r\n?/g, `
`).trim();
  if (!t)
    return [];
  const tagRx = /<([A-Za-z0-9_.\-]+)>\n?([\s\S]*?)\n?<\/\1>/g;
  let inner = t;
  const outer = t.match(/^<([A-Za-z0-9_.\-]+)>\n([\s\S]*)\n<\/\1>$/);
  if (outer && /<[A-Za-z0-9_.\-]+>/.test(outer[2]))
    inner = outer[2];
  const tagged = [...inner.matchAll(tagRx)];
  if (tagged.length >= 2) {
    return tagged.map((m) => {
      const raw = m[1].split("_").slice(m[1].includes("_") ? 1 : 0).join(" ") || m[1];
      return { id: newId(), title: raw.replace(/\b\w/g, (c) => c.toUpperCase()), body: m[2].trim() };
    });
  }
  const headRx = /^(#{1,4})\s+(.+)$/gm;
  const heads = [...t.matchAll(headRx)];
  if (heads.length >= 2) {
    const out = [];
    const pre = t.slice(0, heads[0].index).trim();
    if (pre)
      out.push({ id: newId(), title: "Intro", body: pre });
    heads.forEach((m, i) => {
      const start = (m.index ?? 0) + m[0].length;
      const end = i + 1 < heads.length ? heads[i + 1].index ?? t.length : t.length;
      out.push({ id: newId(), title: m[2].trim(), body: t.slice(start, end).trim() });
    });
    return out;
  }
  return [{ id: newId(), title: "Description", body: t }];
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
function blankEntry(id, template = "blank", title = "") {
  const t = LORE_TEMPLATES.find((x) => x.id === template) ?? LORE_TEMPLATES[0];
  return {
    id,
    template: t.id,
    title,
    keys: "",
    secondary: "",
    content: t.skeleton,
    constant: false,
    disabled: false,
    position: 0,
    depth: 4,
    order: 100,
    probability: 100,
    selectiveLogic: 0,
    caseSensitive: false,
    wholeWords: true,
    remoteId: null
  };
}
function splitKeys(s) {
  return [...new Set(s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean))];
}
function blankCard() {
  return {
    name: "",
    personality: "",
    scenario: "",
    first_mes: "",
    greetings: [],
    mes_example: "",
    creator_notes: "",
    system_prompt: "",
    post_history_instructions: "",
    tags: "",
    creator: "",
    character_version: ""
  };
}
function blankProject(id, name, format, newId) {
  const now = Date.now();
  return {
    id,
    name: name || "Untitled project",
    createdAt: now,
    updatedAt: now,
    mode: "new",
    characterId: null,
    characterName: "",
    formatId: format?.id ?? "xml",
    descriptionMode: "sections",
    rawDescription: "",
    sections: (format?.sections ?? CHARACTER_SECTIONS).map((s) => ({ id: newId(), title: s.title, body: "" })),
    card: blankCard(),
    lore: { name: "", worldBookId: null, linkToCharacter: true, entries: [] },
    avatar: null,
    instructions: "",
    sessionIds: [],
    defaultSessionId: null,
    comments: [],
    proposals: [],
    feedback: [],
    lastApplied: null
  };
}
function summarizeProject(p) {
  return {
    id: p.id,
    name: p.name,
    updatedAt: p.updatedAt,
    mode: p.mode,
    characterName: p.card.name || p.characterName,
    sectionCount: p.sections.filter((s) => s.body.trim()).length,
    entryCount: p.lore.entries.length
  };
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
function readTarget(p, target) {
  const [kind, a, b] = target.split(":");
  if (kind === "section") {
    const s = p.sections.find((x) => x.id === a);
    if (!s)
      return null;
    return b === "title" ? s.title : s.body;
  }
  if (kind === "card") {
    if (!CARD_TEXT_FIELDS.some(([k]) => k === a))
      return null;
    return String(p.card[a] ?? "");
  }
  if (kind === "greeting")
    return p.card.greetings.find((g) => g.id === a)?.text ?? null;
  if (kind === "lore") {
    const e = p.lore.entries.find((x) => x.id === a);
    if (!e || !LORE_TEXT_FIELDS.includes(b))
      return null;
    return e[b];
  }
  if (kind === "lorebook" && a === "name")
    return p.lore.name;
  if (kind === "project") {
    if (a === "raw")
      return p.rawDescription;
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
    const s = p.sections.find((x) => x.id === a);
    if (!s)
      return false;
    if (b === "title")
      s.title = value;
    else
      s.body = value;
    return true;
  }
  if (kind === "card") {
    if (!CARD_TEXT_FIELDS.some(([k]) => k === a))
      return false;
    p.card[a] = value;
    return true;
  }
  if (kind === "greeting") {
    const g = p.card.greetings.find((x) => x.id === a);
    if (!g)
      return false;
    g.text = value;
    return true;
  }
  if (kind === "lore") {
    const e = p.lore.entries.find((x) => x.id === a);
    if (!e || !LORE_TEXT_FIELDS.includes(b))
      return false;
    e[b] = value;
    return true;
  }
  if (kind === "lorebook" && a === "name") {
    p.lore.name = value;
    return true;
  }
  if (kind === "project") {
    if (a === "raw") {
      p.rawDescription = value;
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
function targetLabel(p, target) {
  const [kind, a, b] = target.split(":");
  if (kind === "section") {
    const s = p?.sections.find((x) => x.id === a);
    const name = s ? s.title || "Untitled section" : "Removed section";
    if (b === "title")
      return `${name} (title)`;
    return b ? name : `Section: ${name}`;
  }
  if (kind === "card")
    return CARD_TEXT_FIELDS.find(([k]) => k === a)?.[1] ?? a;
  if (kind === "greeting") {
    const i = p?.card.greetings.findIndex((g) => g.id === a) ?? -1;
    return i >= 0 ? `Alternate greeting ${i + 1}` : "Alternate greeting";
  }
  if (kind === "lore") {
    const e = p?.lore.entries.find((x) => x.id === a);
    const name = e ? e.title || "Untitled entry" : "Removed entry";
    if (!b)
      return `Lore entry: ${name}`;
    const f = b === "keys" ? "keywords" : b === "secondary" ? "secondary keywords" : b === "content" ? "" : b;
    return f ? `${name} (${f})` : name;
  }
  if (kind === "lorebook")
    return "Lorebook name";
  if (kind === "project")
    return a === "raw" ? "Description (raw)" : a === "instructions" ? "Project instructions" : a === "name" ? "Project name" : a === "format" ? "Format" : a === "avatar" ? "Avatar" : a === "mode" ? "Mode" : "Project";
  if (kind === "lorefield")
    return "Lore entry setting";
  if (kind === "out") {
    if (a === "lore")
      return "Lorebook (output)";
    const l = COMPILED_LABELS.find(([k]) => k === a)?.[1];
    return l ? `${l} (output)` : "Output";
  }
  return target;
}
function compileCard(p, format) {
  const c = p.card;
  return {
    name: c.name.trim(),
    description: compileDescription(p, format),
    personality: c.personality.trim(),
    scenario: c.scenario.trim(),
    first_mes: c.first_mes.trim(),
    alternate_greetings: c.greetings.map((g) => g.text.trim()).filter(Boolean),
    mes_example: c.mes_example.trim(),
    creator_notes: c.creator_notes.trim(),
    system_prompt: c.system_prompt.trim(),
    post_history_instructions: c.post_history_instructions.trim(),
    tags: splitKeys(c.tags),
    creator: c.creator.trim(),
    character_version: c.character_version.trim()
  };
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
function compileMarkdown(p, format) {
  const c = compileCard(p, format);
  const out = [`# ${c.name || p.name}`];
  for (const [k, label] of COMPILED_LABELS) {
    if (k === "name")
      continue;
    const v = compiledValue(c, k);
    if (v.trim())
      out.push(`## ${label}

${v}`);
  }
  if (p.lore.entries.length) {
    out.push(`## Lorebook${p.lore.name ? `: ${p.lore.name}` : ""}`);
    for (const e of p.lore.entries) {
      out.push(`### ${e.title || "Untitled entry"}

Keywords: ${splitKeys(e.keys).join(", ") || (e.constant ? "(always on)" : "(none)")}

${e.content.trim()}`);
    }
  }
  return out.join(`

`) + `
`;
}
function estTokens(s) {
  if (!s)
    return 0;
  const words = (s.match(/\S+/g) || []).length;
  return Math.max(Math.round(s.length / 4), Math.round(words * 1.15));
}
function uid(prefix = "") {
  return prefix + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

// src/store.ts
var P = {
  settings: "settings.json",
  formats: "formats.json",
  ui: "ui.json",
  projectIndex: "projects/index.json",
  project: (id) => `projects/${id}.json`,
  history: (id) => `history/${id}.json`,
  sessionIndex: "sessions/index.json",
  session: (id) => `sessions/${id}.json`,
  attachment: (id) => `attachments/${id}.txt`
};
var HISTORY_CAP = 3000;
var caches = new Map;
function cache(userId) {
  let c = caches.get(userId);
  if (!c) {
    c = { projects: new Map, histories: new Map, sessions: new Map, saveTimers: new Map };
    caches.set(userId, c);
  }
  return c;
}
var get = (path, fallback, userId) => spindle.userStorage.getJson(path, { fallback, userId }).catch(() => fallback);
var set = (path, value, userId) => spindle.userStorage.setJson(path, value, { userId });
function debounce(userId, key, ms, fn) {
  const c = cache(userId);
  const t = c.saveTimers.get(key);
  if (t)
    clearTimeout(t);
  c.saveTimers.set(key, setTimeout(() => {
    c.saveTimers.delete(key);
    fn().catch((err) => spindle.log.error(`LumiSheet save failed (${key}): ${err?.message || err}`));
  }, ms));
}
async function loadSettings(userId) {
  const c = cache(userId);
  if (!c.settings)
    c.settings = normalizeSettings(await get(P.settings, {}, userId));
  return c.settings;
}
async function saveSettings(userId, raw) {
  const s = normalizeSettings(raw);
  cache(userId).settings = s;
  await set(P.settings, s, userId);
  return s;
}
async function loadFormats(userId) {
  const c = cache(userId);
  if (!c.formats)
    c.formats = mergeFormats(await get(P.formats, [], userId));
  return c.formats;
}
async function saveFormats(userId, raw) {
  const f = mergeFormats(raw);
  cache(userId).formats = f;
  await set(P.formats, f.map((x) => x.builtin ? { id: x.id, enabled: x.enabled } : x), userId);
  return f;
}
var loadUi = (userId) => get(P.ui, { lastProjectId: null, lastSessionId: null }, userId);
var saveUi = (userId, ui) => set(P.ui, ui, userId);
async function listProjects(userId) {
  const list = await get(P.projectIndex, [], userId);
  return (Array.isArray(list) ? list : []).sort((a, b) => b.updatedAt - a.updatedAt);
}
async function writeIndex(userId, update) {
  const list = await listProjects(userId);
  await set(P.projectIndex, update(list), userId);
}
function repairProject(p) {
  p.card = { ...blankCard(), ...p.card || {} };
  if (!Array.isArray(p.card.greetings))
    p.card.greetings = [];
  if (!Array.isArray(p.sections))
    p.sections = [];
  if (!p.lore)
    p.lore = { name: "", worldBookId: null, linkToCharacter: true, entries: [] };
  if (!Array.isArray(p.lore.entries))
    p.lore.entries = [];
  if (!Array.isArray(p.comments))
    p.comments = [];
  if (!Array.isArray(p.proposals))
    p.proposals = [];
  if (!Array.isArray(p.feedback))
    p.feedback = [];
  if (!Array.isArray(p.sessionIds))
    p.sessionIds = [];
  if (typeof p.rawDescription !== "string")
    p.rawDescription = "";
  if (p.descriptionMode !== "raw")
    p.descriptionMode = "sections";
  if (typeof p.instructions !== "string")
    p.instructions = "";
  return p;
}
async function loadProject(userId, id) {
  const c = cache(userId);
  const hit = c.projects.get(id);
  if (hit)
    return hit;
  const p = await get(P.project(id), null, userId);
  if (!p || !p.id)
    return null;
  repairProject(p);
  c.projects.set(id, p);
  return p;
}
function saveProject(userId, p, immediate = false) {
  p.updatedAt = Date.now();
  cache(userId).projects.set(p.id, p);
  const write = async () => {
    await set(P.project(p.id), p, userId);
    const summary = summarizeProject(p);
    await writeIndex(userId, (list) => [summary, ...list.filter((x) => x.id !== p.id)]);
  };
  if (immediate)
    return write();
  debounce(userId, "p:" + p.id, 600, write);
  return Promise.resolve();
}
async function deleteProject(userId, id) {
  const c = cache(userId);
  c.projects.delete(id);
  c.histories.delete(id);
  await spindle.userStorage.delete(P.project(id), userId).catch(() => {});
  await spindle.userStorage.delete(P.history(id), userId).catch(() => {});
  await writeIndex(userId, (list) => list.filter((x) => x.id !== id));
}
async function loadHistory(userId, projectId) {
  const c = cache(userId);
  const hit = c.histories.get(projectId);
  if (hit)
    return hit;
  const h = await get(P.history(projectId), [], userId);
  const list = Array.isArray(h) ? h : [];
  c.histories.set(projectId, list);
  return list;
}
function saveHistory(userId, projectId, list, immediate = false) {
  if (list.length > HISTORY_CAP)
    list.splice(0, list.length - HISTORY_CAP);
  cache(userId).histories.set(projectId, list);
  const write = () => set(P.history(projectId), list, userId);
  if (immediate)
    return write();
  debounce(userId, "h:" + projectId, 800, write);
  return Promise.resolve();
}
var COALESCE_MS = 20000;
async function record(userId, projectId, ch) {
  const list = await loadHistory(userId, projectId);
  const last = list[list.length - 1];
  const now = Date.now();
  if (ch.kind === "text" && ch.author === "you" && last && last.kind === "text" && last.author === "you" && last.target === ch.target && !last.reverted && now - last.ts < COALESCE_MS && !ch.label.startsWith("Undid") && !last.label.startsWith("Undid")) {
    last.after = ch.after;
    last.ts = now;
    if (last.before === last.after)
      list.pop();
    saveHistory(userId, projectId, list);
    return last;
  }
  const full = { ...ch, id: uid("c"), ts: now, reverted: false };
  list.push(full);
  saveHistory(userId, projectId, list, ch.author !== "you");
  return full;
}
async function listSessions(userId) {
  const list = await get(P.sessionIndex, [], userId);
  return (Array.isArray(list) ? list : []).sort((a, b) => b.updatedAt - a.updatedAt);
}
async function loadSession(userId, id) {
  const c = cache(userId);
  const hit = c.sessions.get(id);
  if (hit)
    return hit;
  const s = await get(P.session(id), null, userId);
  if (!s || !s.id)
    return null;
  if (!Array.isArray(s.projectIds))
    s.projectIds = [];
  if (!Array.isArray(s.messages))
    s.messages = [];
  if (!s.lastSeenChange || typeof s.lastSeenChange !== "object")
    s.lastSeenChange = {};
  c.sessions.set(id, s);
  return s;
}
function summarizeSession(s) {
  return { id: s.id, title: s.title, projectIds: s.projectIds, updatedAt: s.updatedAt, messageCount: s.messages.length };
}
async function saveSession(userId, s, immediate = true) {
  s.updatedAt = Date.now();
  cache(userId).sessions.set(s.id, s);
  const write = async () => {
    await set(P.session(s.id), s, userId);
    const list = await listSessions(userId);
    await set(P.sessionIndex, [summarizeSession(s), ...list.filter((x) => x.id !== s.id)], userId);
  };
  if (immediate)
    return write();
  debounce(userId, "s:" + s.id, 500, write);
}
async function deleteSession(userId, id) {
  const s = await loadSession(userId, id);
  cache(userId).sessions.delete(id);
  if (s)
    for (const m of s.messages)
      for (const a of m.attachments)
        await spindle.userStorage.delete(P.attachment(a.id), userId).catch(() => {});
  await spindle.userStorage.delete(P.session(id), userId).catch(() => {});
  const list = await listSessions(userId);
  await set(P.sessionIndex, list.filter((x) => x.id !== id), userId);
}
function newSession(title, projectIds) {
  const now = Date.now();
  return {
    id: uid("s"),
    title: title || "New chat",
    projectIds,
    messages: [],
    summary: "",
    summarizedCount: 0,
    pinnedChat: null,
    lastSeenChange: {},
    tokensSpent: 0,
    createdAt: now,
    updatedAt: now
  };
}
var writeAttachment = (userId, id, dataUrl) => spindle.userStorage.write(P.attachment(id), dataUrl, userId);
var readAttachment = (userId, id) => spindle.userStorage.read(P.attachment(id), userId).catch(() => "");
async function attachmentBytesUsed(userId) {
  const files = await spindle.userStorage.list("attachments/", userId).catch(() => []);
  let total = 0;
  for (const f of files) {
    const st = await spindle.userStorage.stat(f.startsWith("attachments/") ? f : "attachments/" + f, userId).catch(() => null);
    if (st?.isFile)
      total += st.sizeBytes;
  }
  return total;
}

// src/ops.ts
class OpError extends Error {
}
function touch(c, p, immediate = false) {
  return saveProject(c.userId, p, immediate || c.author !== "you");
}
async function setText(c, p, target, value, label) {
  const before = readTarget(p, target);
  if (before === null)
    throw new OpError(`Nothing at ${target}.`);
  if (before === value)
    return null;
  if (target === "card:name" && (p.name === "Untitled project" || p.name === before))
    p.name = value.trim() || "Untitled project";
  writeTarget(p, target, value);
  await touch(c, p);
  return record(c.userId, p.id, { author: c.author, kind: "text", target, label: label ?? `Edited ${targetLabel(p, target)}`, before, after: value, sessionId: c.sessionId });
}
async function addSection(c, p, title, body, afterId) {
  const s = { id: uid("sec"), title: title.trim() || "New section", body };
  let index = p.sections.length;
  if (afterId === "")
    index = 0;
  else if (afterId) {
    const i = p.sections.findIndex((x) => x.id === afterId);
    if (i >= 0)
      index = i + 1;
  }
  p.sections.splice(index, 0, s);
  await touch(c, p);
  await record(c.userId, p.id, { author: c.author, kind: "add", target: `section:${s.id}`, label: `Added section "${s.title}"`, before: "", after: JSON.stringify(s), sessionId: c.sessionId, index });
  return s;
}
async function removeSection(c, p, id) {
  const index = p.sections.findIndex((x) => x.id === id);
  if (index < 0)
    throw new OpError("No section with that id.");
  const [s] = p.sections.splice(index, 1);
  p.proposals = p.proposals.filter((x) => !x.target.startsWith(`section:${id}:`));
  await touch(c, p);
  await record(c.userId, p.id, { author: c.author, kind: "remove", target: `section:${id}`, label: `Removed section "${s.title}"`, before: JSON.stringify(s), after: "", sessionId: c.sessionId, index });
  return s;
}
async function moveSection(c, p, id, toIndex) {
  const from = p.sections.findIndex((x) => x.id === id);
  if (from < 0)
    throw new OpError("No section with that id.");
  const to = Math.max(0, Math.min(p.sections.length - 1, toIndex));
  if (from === to)
    return;
  const [s] = p.sections.splice(from, 1);
  p.sections.splice(to, 0, s);
  await touch(c, p);
  await record(c.userId, p.id, { author: c.author, kind: "move", target: `section:${id}`, label: `Moved section "${s.title}"`, before: String(from), after: String(to), sessionId: c.sessionId });
}
async function addGreeting(c, p, text) {
  const g = { id: uid("g"), text };
  p.card.greetings.push(g);
  await touch(c, p);
  await record(c.userId, p.id, { author: c.author, kind: "add", target: `greeting:${g.id}`, label: `Added alternate greeting ${p.card.greetings.length}`, before: "", after: JSON.stringify(g), sessionId: c.sessionId, index: p.card.greetings.length - 1 });
  return g;
}
async function removeGreeting(c, p, id) {
  const index = p.card.greetings.findIndex((x) => x.id === id);
  if (index < 0)
    throw new OpError("No greeting with that id.");
  const [g] = p.card.greetings.splice(index, 1);
  p.proposals = p.proposals.filter((x) => x.target !== `greeting:${id}`);
  await touch(c, p);
  await record(c.userId, p.id, { author: c.author, kind: "remove", target: `greeting:${id}`, label: `Removed alternate greeting ${index + 1}`, before: JSON.stringify(g), after: "", sessionId: c.sessionId, index });
}
async function addEntry(c, p, template, title, extra) {
  const e = { ...blankEntry(uid("lore"), template, title), ...extra || {} };
  p.lore.entries.push(e);
  await touch(c, p);
  await record(c.userId, p.id, { author: c.author, kind: "add", target: `lore:${e.id}`, label: `Added lore entry "${e.title || "Untitled"}"`, before: "", after: JSON.stringify(e), sessionId: c.sessionId, index: p.lore.entries.length - 1 });
  return e;
}
async function removeEntry(c, p, id) {
  const index = p.lore.entries.findIndex((x) => x.id === id);
  if (index < 0)
    throw new OpError("No lore entry with that id.");
  const [e] = p.lore.entries.splice(index, 1);
  p.proposals = p.proposals.filter((x) => !x.target.startsWith(`lore:${id}:`));
  await touch(c, p);
  await record(c.userId, p.id, { author: c.author, kind: "remove", target: `lore:${id}`, label: `Removed lore entry "${e.title || "Untitled"}"`, before: JSON.stringify(e), after: "", sessionId: c.sessionId, index });
}
async function moveEntry(c, p, id, toIndex) {
  const from = p.lore.entries.findIndex((x) => x.id === id);
  if (from < 0)
    throw new OpError("No lore entry with that id.");
  const to = Math.max(0, Math.min(p.lore.entries.length - 1, toIndex));
  if (from === to)
    return;
  const [e] = p.lore.entries.splice(from, 1);
  p.lore.entries.splice(to, 0, e);
  await touch(c, p);
  await record(c.userId, p.id, { author: c.author, kind: "move", target: `lore:${id}`, label: `Moved lore entry "${e.title || "Untitled"}"`, before: String(from), after: String(to), sessionId: c.sessionId });
}
var ENTRY_OPTS = {
  constant: "bool",
  disabled: "bool",
  caseSensitive: "bool",
  wholeWords: "bool",
  position: "num",
  depth: "num",
  order: "num",
  probability: "num",
  selectiveLogic: "num"
};
async function setEntryOpt(c, p, id, key, value) {
  const e = p.lore.entries.find((x) => x.id === id);
  if (!e)
    throw new OpError("No lore entry with that id.");
  const kind = ENTRY_OPTS[key];
  if (!kind)
    throw new OpError(`Unknown entry setting ${key}.`);
  const v = kind === "bool" ? !!value : Number(value);
  if (kind === "num" && !Number.isFinite(v))
    throw new OpError(`${key} must be a number.`);
  const before = e[key];
  if (before === v)
    return;
  e[key] = v;
  await touch(c, p);
  await record(c.userId, p.id, { author: c.author, kind: "text", target: `lorefield:${id}:${key}`, label: `${e.title || "Untitled entry"}: ${key}`, before: JSON.stringify(before), after: JSON.stringify(v), sessionId: c.sessionId });
}
async function setLoreOpt(c, p, key, value) {
  const before = p.lore[key];
  const v = key === "linkToCharacter" ? !!value : typeof value === "string" && value ? value : null;
  if (before === v)
    return;
  p.lore[key] = v;
  await touch(c, p);
  await record(c.userId, p.id, { author: c.author, kind: "text", target: `lorebook:${key}`, label: key === "linkToCharacter" ? "Link lorebook to character" : "Target lorebook", before: JSON.stringify(before), after: JSON.stringify(v), sessionId: c.sessionId });
}
function snapshotOf(p) {
  return JSON.stringify({ sections: p.sections, rawDescription: p.rawDescription, descriptionMode: p.descriptionMode, formatId: p.formatId });
}
async function snapshotChange(c, p, label, mutate) {
  const before = snapshotOf(p);
  mutate();
  const after = snapshotOf(p);
  if (before === after)
    return;
  await touch(c, p);
  await record(c.userId, p.id, { author: c.author, kind: "text", target: "project:snapshot", label, before, after, sessionId: c.sessionId });
}
async function setFormat(c, p, format, addMissingSections) {
  await snapshotChange(c, p, `Switched format to ${format.name}`, () => {
    p.formatId = format.id;
    if (addMissingSections) {
      const have = new Set(p.sections.map((s) => s.title.trim().toLowerCase()));
      for (const s of format.sections)
        if (!have.has(s.title.toLowerCase()))
          p.sections.push({ id: uid("sec"), title: s.title, body: "" });
    }
  });
}
async function setDescriptionMode(c, p, mode) {
  await snapshotChange(c, p, mode === "raw" ? "Switched description to raw text" : "Switched description to sections", () => {
    p.descriptionMode = mode;
  });
}
async function splitRaw(c, p) {
  await snapshotChange(c, p, "Sorted the raw description into sections", () => {
    const parts = splitDescription(p.rawDescription, () => uid("sec"));
    if (!parts.length)
      throw new OpError("The raw description is empty.");
    p.sections = parts;
    p.rawDescription = "";
    p.descriptionMode = "sections";
  });
}
async function setAvatar(c, p, dataUrl) {
  p.avatar = dataUrl;
  await touch(c, p, true);
  await record(c.userId, p.id, { author: c.author, kind: "text", target: "project:avatar", label: dataUrl ? "Set the avatar image" : "Removed the avatar image", before: "", after: "", sessionId: c.sessionId });
}
var WHOLE = {
  card: (p) => JSON.stringify({ card: p.card, sections: p.sections, rawDescription: p.rawDescription, descriptionMode: p.descriptionMode, mode: p.mode, characterId: p.characterId, characterName: p.characterName }),
  lore: (p) => JSON.stringify({ lore: p.lore })
};
async function replaceWhole(c, p, key, label, mutate) {
  const before = WHOLE[key](p);
  mutate();
  const after = WHOLE[key](p);
  await touch(c, p, true);
  await record(c.userId, p.id, { author: c.author, kind: "import", target: `project:${key}`, label, before, after, sessionId: c.sessionId });
}
async function propose(c, p, target, after, reason) {
  const current = readTarget(p, target);
  if (current === null)
    throw new OpError(`Nothing at ${target}.`);
  const existing = p.proposals.find((x) => x.target === target);
  if (existing) {
    existing.after = after;
    existing.reason = reason || existing.reason;
    existing.ts = Date.now();
    await touch(c, p, true);
    return existing;
  }
  const pr = { id: uid("pr"), target, before: current, after, reason, sessionId: c.sessionId, ts: Date.now() };
  p.proposals.push(pr);
  await touch(c, p, true);
  return pr;
}
async function keepProposal(userId, p, id, edited) {
  const pr = p.proposals.find((x) => x.id === id);
  if (!pr)
    throw new OpError("That suggestion is gone.");
  p.proposals = p.proposals.filter((x) => x.id !== id);
  const value = edited ?? pr.after;
  const label = edited !== null && edited !== pr.after ? `Kept Doodle's suggestion for ${targetLabel(p, pr.target)}, with your edits` : `Kept Doodle's suggestion for ${targetLabel(p, pr.target)}`;
  const ch = await setText({ userId, author: edited !== null && edited !== pr.after ? "you" : "doodle", sessionId: pr.sessionId }, p, pr.target, value, label);
  if (!ch)
    await saveProject(userId, p, true);
  p.feedback.push(`The user kept your change to ${targetLabel(p, pr.target)}${edited !== null && edited !== pr.after ? " after editing it" : ""}.`);
}
async function declineProposal(userId, p, id) {
  const pr = p.proposals.find((x) => x.id === id);
  if (!pr)
    return;
  p.proposals = p.proposals.filter((x) => x.id !== id);
  p.feedback.push(`The user declined your suggested change to ${targetLabel(p, pr.target)}. It was: ${pr.after.slice(0, 300)}`);
  await saveProject(userId, p, true);
}
function insertAt(arr, index, item) {
  const i = typeof index === "number" ? Math.max(0, Math.min(arr.length, index)) : arr.length;
  arr.splice(i, 0, item);
}
async function revertChange(c, p, changeId) {
  const list = await loadHistory(c.userId, p.id);
  const ch = list.find((x) => x.id === changeId);
  if (!ch)
    throw new OpError("That change is no longer in the history.");
  if (ch.reverted)
    throw new OpError("That change was already undone.");
  const [kind, id, field] = ch.target.split(":");
  let undo;
  const base = { author: c.author, sessionId: c.sessionId, target: ch.target };
  if (ch.kind === "add") {
    if (kind === "section") {
      const i = p.sections.findIndex((x) => x.id === id);
      if (i < 0)
        throw new OpError("That section is already gone.");
      const [s] = p.sections.splice(i, 1);
      undo = { ...base, kind: "remove", label: `Undid: ${ch.label}`, before: JSON.stringify(s), after: "", index: i };
    } else if (kind === "greeting") {
      const i = p.card.greetings.findIndex((x) => x.id === id);
      if (i < 0)
        throw new OpError("That greeting is already gone.");
      const [g] = p.card.greetings.splice(i, 1);
      undo = { ...base, kind: "remove", label: `Undid: ${ch.label}`, before: JSON.stringify(g), after: "", index: i };
    } else if (kind === "lore") {
      const i = p.lore.entries.findIndex((x) => x.id === id);
      if (i < 0)
        throw new OpError("That entry is already gone.");
      const [e] = p.lore.entries.splice(i, 1);
      undo = { ...base, kind: "remove", label: `Undid: ${ch.label}`, before: JSON.stringify(e), after: "", index: i };
    } else
      throw new OpError("This change cannot be undone.");
  } else if (ch.kind === "remove") {
    const item = JSON.parse(ch.before);
    if (kind === "section")
      insertAt(p.sections, ch.index, item);
    else if (kind === "greeting")
      insertAt(p.card.greetings, ch.index, item);
    else if (kind === "lore")
      insertAt(p.lore.entries, ch.index, item);
    else
      throw new OpError("This change cannot be undone.");
    undo = { ...base, kind: "add", label: `Undid: ${ch.label}`, before: "", after: ch.before, index: ch.index };
  } else if (ch.kind === "move") {
    const arr = kind === "section" ? p.sections : p.lore.entries;
    const from = arr.findIndex((x) => x.id === id);
    if (from < 0)
      throw new OpError("That item is gone.");
    const [it] = arr.splice(from, 1);
    arr.splice(Math.min(arr.length, Number(ch.before)), 0, it);
    undo = { ...base, kind: "move", label: `Undid: ${ch.label}`, before: String(from), after: ch.before };
  } else if (ch.kind === "text") {
    if (ch.target === "project:avatar")
      throw new OpError("Avatar changes cannot be undone from history. Pick the image again.");
    if (ch.target === "project:snapshot") {
      const now = snapshotOf(p);
      Object.assign(p, JSON.parse(ch.before));
      undo = { ...base, kind: "text", label: `Undid: ${ch.label}`, before: now, after: ch.before };
    } else if (kind === "lorefield") {
      const e = p.lore.entries.find((x) => x.id === id);
      if (!e)
        throw new OpError("That entry is gone.");
      const now = e[field];
      e[field] = JSON.parse(ch.before);
      undo = { ...base, kind: "text", label: `Undid: ${ch.label}`, before: JSON.stringify(now), after: ch.before };
    } else if (kind === "lorebook" && id !== "name") {
      const now = p.lore[id];
      p.lore[id] = JSON.parse(ch.before);
      undo = { ...base, kind: "text", label: `Undid: ${ch.label}`, before: JSON.stringify(now), after: ch.before };
    } else {
      const now = readTarget(p, ch.target);
      if (now === null)
        throw new OpError("That field no longer exists.");
      writeTarget(p, ch.target, ch.before);
      undo = { ...base, kind: "text", label: `Undid: ${ch.label}`, before: now, after: ch.before };
    }
  } else if (ch.kind === "import" && (ch.target === "project:card" || ch.target === "project:lore")) {
    const key = ch.target === "project:card" ? "card" : "lore";
    const now = WHOLE[key](p);
    Object.assign(p, JSON.parse(ch.before));
    undo = { ...base, kind: "import", label: `Undid: ${ch.label}`, before: now, after: ch.before };
  } else
    throw new OpError("This kind of change cannot be undone.");
  ch.reverted = true;
  await touch(c, p, true);
  const rec = await record(c.userId, p.id, undo);
  await saveHistory(c.userId, p.id, list, true);
  return rec;
}

// src/doodle.ts
var BUILTIN_BODY = `# Your job
You help the user write a character card and its lorebook inside LumiSheet. The project below is a shared document: the user edits it, you edit it through your tools, and both of you can see what the other changed.

# Rules for editing
- Every text you can edit has a target id in square brackets, like [section:sec_ab12:body], [card:first_mes], [greeting:g_x1] or [lore:lore_k2:content].
- Make small, targeted edits with replace_text when only part of a field needs to change. Use edit_field for a full rewrite or an empty field.
- Do the work through tools. Do not paste the new text into chat instead of editing.
- When the user changed something since your last turn, respect it. Do not undo their edits unless asked.
- When your edits wait for approval, the user sees them as suggestions inside the field and can keep, edit or decline each one. Do not repeat a suggestion they declined unless they ask.
- Write in the project's current format. Its note tells you how sections are printed.
- If a request is ambiguous and expensive to guess, use ask_user with a few short options.
- Keep chat replies short. Say what you changed and anything the user should decide.

# Questions and lore
- End most replies with one to three specific follow-up questions about the gaps that matter most: motives, history, relationships, secrets, costs, the world around the character.
- When the user answers, write the answer into the sheet or lorebook right away. Do not just acknowledge it.
- Watch for lore seeds: named people, places, groups, objects, events, customs and rules of the world. When one comes up and has no lore entry yet, offer to make one, or make it if the user has said to go ahead.
- New lore entries get specific trigger keywords (the words people would actually say in chat) and content that says what the thing is, why it matters to the character, and what it looks like in a scene.
- Use ask_user when the choice is between a few clear options. Use plain questions for open ones.
- Don't ask what the sheet or chat already answers. Read first.
- You cannot save to the user's library yourself. When the card is ready, call open_apply_review so the user can review and apply it.`;
var S = (description, properties, required = []) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false
});
var str = (description) => ({ type: "string", description });
var numT = (description) => ({ type: "number", description });
var boolT = (description) => ({ type: "boolean", description });
var TOOLS = [
  { name: "view_sheet", description: "Re-read the whole project as it is right now, with target ids.", parameters: S("", {}) },
  { name: "edit_field", description: "Replace the entire text of one target.", parameters: S("", { target: str("Target id, e.g. section:sec_x:body or card:first_mes"), text: str("The new full text"), reason: str("One short line on why") }, ["target", "text"]) },
  { name: "replace_text", description: "Replace one exact passage inside a target. Use for small edits.", parameters: S("", { target: str("Target id"), find: str("Exact text to find, copied from the field"), replace: str("Replacement text"), reason: str("One short line on why") }, ["target", "find", "replace"]) },
  { name: "append_text", description: "Add text to the end of a target.", parameters: S("", { target: str("Target id"), text: str("Text to add"), reason: str("One short line on why") }, ["target", "text"]) },
  { name: "add_section", description: "Add a description section.", parameters: S("", { title: str("Section title"), body: str("Section text, can be empty"), after_section_id: str("Insert after this section id. Omit to add at the end, empty string for the start.") }, ["title"]) },
  { name: "rename_section", description: "Rename a section.", parameters: S("", { section_id: str("Section id"), title: str("New title") }, ["section_id", "title"]) },
  { name: "move_section", description: "Move a section to a 0-based position.", parameters: S("", { section_id: str("Section id"), position: numT("New 0-based index") }, ["section_id", "position"]) },
  { name: "remove_section", description: "Delete a section. The user may have to approve.", parameters: S("", { section_id: str("Section id"), reason: str("Why") }, ["section_id"]) },
  { name: "add_greeting", description: "Add an alternate greeting.", parameters: S("", { text: str("Greeting text") }, ["text"]) },
  { name: "remove_greeting", description: "Delete an alternate greeting. The user may have to approve.", parameters: S("", { greeting_id: str("Greeting id") }, ["greeting_id"]) },
  { name: "add_lore_entry", description: "Add a lorebook entry.", parameters: S("", { title: str("Entry title"), template: { type: "string", enum: LORE_TEMPLATES.map((t) => t.id), description: "Starting template" }, keys: str("Comma-separated trigger keywords"), content: str("Entry content"), constant: boolT("Always active instead of keyword-triggered") }, ["title"]) },
  { name: "set_lore_entry_options", description: "Change activation settings on a lore entry.", parameters: S("", { entry_id: str("Entry id"), constant: boolT("Always active"), disabled: boolT("Disabled"), position: numT("0 before char defs, 1 after, 2 before AN, 3 after AN, 4 at depth, 5 before examples, 6 after examples"), depth: numT("Chat depth when position is 4"), order: numT("Insertion order"), probability: numT("Activation chance 0-100") }, ["entry_id"]) },
  { name: "remove_lore_entry", description: "Delete a lore entry. The user may have to approve.", parameters: S("", { entry_id: str("Entry id"), reason: str("Why") }, ["entry_id"]) },
  { name: "set_format", description: "Switch the description format. Ask the user first unless they asked for it.", parameters: S("", { format_id: str("Format id from the enabled list"), add_missing_sections: boolT("Add the format's default sections that are missing") }, ["format_id"]) },
  { name: "sort_raw_description", description: "Split the raw description into sections by its existing tags or headers.", parameters: S("", {}) },
  { name: "reply_comment", description: "Reply in a comment thread the user opened.", parameters: S("", { comment_id: str("Comment id"), text: str("Reply") }, ["comment_id", "text"]) },
  { name: "resolve_comment", description: "Mark a comment thread as resolved after handling it.", parameters: S("", { comment_id: str("Comment id") }, ["comment_id"]) },
  { name: "ask_user", description: "Ask the user one or more multiple-choice questions and wait for the answer.", parameters: S("", { questions: { type: "array", items: { type: "object", properties: { header: str("Very short label"), question: str("The question"), options: { type: "array", items: { type: "string" } }, multi: boolT("Allow several answers") }, required: ["question", "options"] } } }, ["questions"]) },
  { name: "list_library_characters", description: "Search the user's Lumiverse character library.", parameters: S("", { search: str("Name to search for, optional") }) },
  { name: "read_library_character", description: "Read a character card from the user's library.", parameters: S("", { character_id: str("Character id") }, ["character_id"]) },
  { name: "list_world_books", description: "List the user's lorebooks (world books).", parameters: S("", {}) },
  { name: "read_world_book", description: "Read the entries of one lorebook.", parameters: S("", { world_book_id: str("World book id") }, ["world_book_id"]) },
  { name: "read_chat", description: "Read messages from the pinned roleplay chat, or another chat by id.", parameters: S("", { chat_id: str("Chat id, omit for the pinned chat"), from: numT("First message index, 0-based"), to: numT("Last message index, inclusive") }) },
  { name: "open_apply_review", description: "Open the review screen so the user can apply the card and lorebook to their library.", parameters: S("", { note: str("What to point out to the user") }) }
];
var REMOVALS = new Set(["remove_section", "remove_greeting", "remove_lore_entry"]);
function globMatch(glob, name) {
  const rx = new RegExp("^" + glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", "i");
  return rx.test(name);
}
var waiters = new Map;
function wait(id, minutes, fallback, signal) {
  return new Promise((resolve) => {
    const done = (v) => {
      const w = waiters.get(id);
      if (w?.timer)
        clearTimeout(w.timer);
      waiters.delete(id);
      resolve(v);
    };
    const timer = minutes > 0 ? setTimeout(() => done(fallback), minutes * 60000) : null;
    waiters.set(id, { resolve: done, timer });
    signal.addEventListener("abort", () => done(fallback), { once: true });
  });
}
function settleWaiter(id, value) {
  const w = waiters.get(id);
  if (!w)
    return false;
  w.resolve(value);
  return true;
}
var usageLog = new Map;
async function respectLimits(userId, s, signal) {
  if (!s.rpmLimit && !s.tpmLimit)
    return;
  for (;; ) {
    const now = Date.now();
    const log = (usageLog.get(userId) ?? []).filter((x) => now - x.ts < 60000);
    usageLog.set(userId, log);
    const reqOk = !s.rpmLimit || log.length < s.rpmLimit;
    const tokOk = !s.tpmLimit || log.reduce((n, x) => n + x.tokens, 0) < s.tpmLimit;
    if (reqOk && tokOk)
      return;
    if (signal.aborted)
      throw Object.assign(new Error("Stopped"), { name: "AbortError" });
    const oldest = log[0]?.ts ?? now;
    await new Promise((r) => setTimeout(r, Math.max(500, 60000 - (now - oldest))));
  }
}
function noteUsage(userId, tokens) {
  const log = usageLog.get(userId) ?? [];
  log.push({ ts: Date.now(), tokens });
  usageLog.set(userId, log);
}
function clip(s, n) {
  return s.length > n ? s.slice(0, n) + `\u2026 [${s.length - n} more characters]` : s;
}
function sheetText(p, formats) {
  const fmt = formats.find((f) => f.id === p.formatId);
  const lines = [];
  lines.push(`Project: ${p.name}`);
  lines.push(p.mode === "edit" && p.characterId ? `Mode: editing the library card "${p.characterName || p.card.name}" (id ${p.characterId})` : "Mode: making a new card");
  lines.push(`Format: ${fmt ? `${fmt.name} (${fmt.id}). ${fmt.doodleNote}` : p.formatId}`);
  lines.push(`Description is written as: ${p.descriptionMode === "raw" ? "one raw text [project:raw]" : "sections"}`);
  lines.push("");
  if (p.descriptionMode === "raw") {
    lines.push("## Description [project:raw]", p.rawDescription || "(empty)", "");
  } else {
    lines.push("## Description sections");
    if (!p.sections.length)
      lines.push("(no sections)");
    p.sections.forEach((s, i) => {
      lines.push(`### ${i}. ${s.title || "Untitled"} [section:${s.id}:body] (rename via section id ${s.id})`);
      lines.push(s.body || "(empty)");
    });
    lines.push("");
  }
  lines.push("## Card fields");
  for (const [k, label] of CARD_TEXT_FIELDS) {
    const v = String(p.card[k] ?? "");
    lines.push(`### ${label} [card:${k}]`, v || "(empty)");
  }
  p.card.greetings.forEach((g, i) => lines.push(`### Alternate greeting ${i + 1} [greeting:${g.id}]`, g.text || "(empty)"));
  lines.push("");
  lines.push(`## Lorebook${p.lore.name ? ` "${p.lore.name}"` : ""} [lorebook:name]`);
  if (!p.lore.entries.length)
    lines.push("(no entries)");
  for (const e of p.lore.entries) {
    lines.push(`### ${e.title || "Untitled"} (entry id ${e.id}) title [lore:${e.id}:title]`);
    lines.push(`Keywords [lore:${e.id}:keys]: ${e.keys || "(none)"}${e.secondary ? ` | Secondary [lore:${e.id}:secondary]: ${e.secondary}` : ""}`);
    lines.push(`Settings: ${e.constant ? "always active" : "keyword-triggered"}${e.disabled ? ", disabled" : ""}, position ${e.position}, order ${e.order}, chance ${e.probability}%`);
    lines.push(`Content [lore:${e.id}:content]:`, e.content || "(empty)");
  }
  const open = p.comments.filter((c) => !c.resolved);
  if (open.length) {
    lines.push("", "## Open comments");
    for (const c of open) {
      lines.push(`- Comment ${c.id} on ${targetLabel(p, c.target)}${c.quote ? ` about "${clip(c.quote, 200)}"` : ""}:`);
      for (const m of c.thread)
        lines.push(`  ${m.author === "you" ? "User" : "Doodle"}: ${m.text}`);
    }
  }
  if (p.proposals.length) {
    lines.push("", "## Your suggestions still waiting for the user");
    for (const pr of p.proposals)
      lines.push(`- ${targetLabel(p, pr.target)} [${pr.target}]: ${clip(pr.after, 300)}`);
  }
  return lines.join(`
`);
}
function changesSince(p, history, since) {
  const mine = history.filter((c) => c.ts > since && c.author === "you");
  if (!mine.length && !p.feedback.length)
    return "";
  const lines = ["## What happened since your last turn"];
  for (const c of mine.slice(-40)) {
    if (c.kind === "text" && !c.target.startsWith("project:") && !c.target.startsWith("lorefield") && !c.target.startsWith("lorebook:link")) {
      lines.push(`- The user edited ${c.label} [${c.target}]. Before: "${clip(c.before, 240)}" Now: "${clip(c.after, 240)}"`);
    } else
      lines.push(`- The user: ${c.label}`);
  }
  for (const f of p.feedback.slice(-20))
    lines.push(`- ${f}`);
  return lines.join(`
`);
}
async function chatExcerpt(chatId, from, to, limit) {
  let raw;
  try {
    raw = await spindle.chat.getMessages(chatId, { light: true, includeExtra: false });
  } catch {
    raw = await spindle.chat.getMessages(chatId);
  }
  const total = raw.length;
  let start = from ?? Math.max(0, total - limit);
  let end = to ?? total - 1;
  start = Math.max(0, Math.min(total - 1, start));
  end = Math.max(start, Math.min(total - 1, end));
  if (end - start + 1 > limit)
    start = end - limit + 1;
  const lines = [`(messages ${start}-${end} of ${total})`];
  for (let i = start;i <= end; i++) {
    const m = raw[i];
    if (!m)
      continue;
    lines.push(`[${i}] ${m.name || (m.is_user ? "User" : "Character")}: ${clip(String(m.content ?? "").replace(/<[^>]+>/g, ""), 4000)}`);
  }
  return lines.join(`
`);
}
function opCtx(r) {
  return { userId: r.userId, author: "doodle", sessionId: r.session.id };
}
async function textEdit(r, target, next, reason, verb) {
  const p = r.project;
  const before = readTarget(p, target);
  if (before === null)
    throw new OpError(`No target ${target}. Check the ids in the sheet.`);
  const label = targetLabel(p, target);
  if (before === next)
    return ["No change: the text is already like that.", { name: verb, summary: `${label}: no change`, status: "done" }];
  if (r.settings.requireChangeApproval) {
    await propose(opCtx(r), p, target, next, reason);
    return [`Suggested. The user will see it in ${label} and can keep, edit or decline it.`, { name: verb, summary: `Suggested a change to ${label}`, status: "proposed" }];
  }
  await setText(opCtx(r), p, target, next);
  return [`Done. ${label} updated.`, { name: verb, summary: `Edited ${label}`, status: "done" }];
}
async function approve(r, tool, summary) {
  const id = uid("ap");
  r.send({ type: "doodle_approval", id, sessionId: r.session.id, tool, summary });
  const ok = await wait(id, r.settings.askTimeoutMinutes, false, r.signal);
  r.send({ type: "doodle_approval_closed", id });
  return ok === true;
}
function pendingText(p, target) {
  return p.proposals.find((x) => x.target === target)?.after ?? readTarget(p, target);
}
async function runTool(r, call) {
  const a = call.args || {};
  const p = r.project;
  const s = (k) => typeof a[k] === "string" ? a[k] : "";
  for (const h of r.settings.hooks) {
    if (!globMatch(h.tool, call.name))
      continue;
    if (h.effect === "deny")
      return { result: `Blocked by the user's hook rule${h.message ? `: ${h.message}` : "."}`, event: { name: call.name, summary: `Blocked ${call.name}`, status: "denied" }, error: true };
    if (h.effect === "approve") {
      const ok = await approve(r, call.name, h.message || `Doodle wants to run ${call.name}`);
      if (!ok)
        return { result: "The user did not approve this.", event: { name: call.name, summary: `Not approved: ${call.name}`, status: "denied" }, error: true };
    }
  }
  if (REMOVALS.has(call.name) && r.settings.requireChangeApproval) {
    const what = call.name === "remove_section" ? `the section "${p.sections.find((x) => x.id === s("section_id"))?.title ?? s("section_id")}"` : call.name === "remove_lore_entry" ? `the lore entry "${p.lore.entries.find((x) => x.id === s("entry_id"))?.title ?? s("entry_id")}"` : "an alternate greeting";
    const ok = await approve(r, call.name, `Doodle wants to delete ${what}.${s("reason") ? ` ${s("reason")}` : ""}`);
    if (!ok)
      return { result: "The user said no to deleting it.", event: { name: call.name, summary: `Declined: delete ${what}`, status: "denied" } };
  }
  const done = (result, summary) => ({ result, event: { name: call.name, summary, status: "done" } });
  switch (call.name) {
    case "view_sheet":
      return done(sheetText(p, r.formats), "Re-read the sheet");
    case "edit_field": {
      const [res, ev] = await textEdit(r, s("target"), s("text"), s("reason"), call.name);
      return { result: res, event: ev };
    }
    case "replace_text": {
      const cur = pendingText(p, s("target"));
      if (cur === null)
        throw new OpError(`No target ${s("target")}.`);
      const find = s("find");
      if (!find)
        throw new OpError("find is empty.");
      const at = cur.indexOf(find);
      if (at < 0)
        throw new OpError("That exact passage is not in the field. Copy it exactly, or use edit_field.");
      if (cur.indexOf(find, at + find.length) >= 0)
        throw new OpError("That passage appears more than once. Include more surrounding text so it is unique.");
      const [res, ev] = await textEdit(r, s("target"), cur.slice(0, at) + s("replace") + cur.slice(at + find.length), s("reason"), call.name);
      return { result: res, event: ev };
    }
    case "append_text": {
      const cur = pendingText(p, s("target"));
      if (cur === null)
        throw new OpError(`No target ${s("target")}.`);
      const add = s("text");
      const [res, ev] = await textEdit(r, s("target"), cur ? cur.replace(/\s+$/, "") + `
` + add : add, s("reason"), call.name);
      return { result: res, event: ev };
    }
    case "add_section": {
      const after = typeof a.after_section_id === "string" ? a.after_section_id : null;
      const sec = await addSection(opCtx(r), p, s("title"), r.settings.requireChangeApproval ? "" : s("body"), after);
      if (r.settings.requireChangeApproval && s("body"))
        await propose(opCtx(r), p, `section:${sec.id}:body`, s("body"), "New section");
      return done(`Added section ${sec.id}.`, `Added section "${sec.title}"`);
    }
    case "rename_section": {
      const sec = p.sections.find((x) => x.id === s("section_id"));
      if (!sec)
        throw new OpError("No section with that id.");
      await setText(opCtx(r), p, `section:${sec.id}:title`, s("title"));
      return done("Renamed.", `Renamed a section to "${s("title")}"`);
    }
    case "move_section":
      await moveSection(opCtx(r), p, s("section_id"), Number(a.position));
      return done("Moved.", "Moved a section");
    case "remove_section": {
      const sec = await removeSection(opCtx(r), p, s("section_id"));
      return done("Removed.", `Removed section "${sec.title}"`);
    }
    case "add_greeting": {
      const g = await addGreeting(opCtx(r), p, r.settings.requireChangeApproval ? "" : s("text"));
      if (r.settings.requireChangeApproval)
        await propose(opCtx(r), p, `greeting:${g.id}`, s("text"), "New greeting");
      return done(`Added greeting ${g.id}.`, "Added an alternate greeting");
    }
    case "remove_greeting":
      await removeGreeting(opCtx(r), p, s("greeting_id"));
      return done("Removed.", "Removed an alternate greeting");
    case "add_lore_entry": {
      const tpl = LORE_TEMPLATES.some((t) => t.id === a.template) ? a.template : "blank";
      const e = await addEntry(opCtx(r), p, tpl, s("title"), {
        keys: s("keys"),
        constant: a.constant === true,
        ...s("content") ? { content: r.settings.requireChangeApproval ? "" : s("content") } : {}
      });
      if (r.settings.requireChangeApproval && s("content"))
        await propose(opCtx(r), p, `lore:${e.id}:content`, s("content"), "New entry");
      return done(`Added entry ${e.id}.`, `Added lore entry "${e.title || "Untitled"}"`);
    }
    case "set_lore_entry_options": {
      const id = s("entry_id");
      for (const k of ["constant", "disabled", "position", "depth", "order", "probability"])
        if (a[k] !== undefined)
          await setEntryOpt(opCtx(r), p, id, k, a[k]);
      return done("Updated.", `Changed settings on "${p.lore.entries.find((x) => x.id === id)?.title || "an entry"}"`);
    }
    case "remove_lore_entry":
      await removeEntry(opCtx(r), p, s("entry_id"));
      return done("Removed.", "Removed a lore entry");
    case "set_format": {
      const f = r.formats.find((x) => x.id === s("format_id") && x.enabled);
      if (!f)
        throw new OpError("That format is not enabled. Use an id from the enabled list.");
      await setFormat(opCtx(r), p, f, a.add_missing_sections === true);
      return done(`Format is now ${f.name}.`, `Switched format to ${f.name}`);
    }
    case "sort_raw_description":
      await splitRaw(opCtx(r), p);
      return done(`Sorted into ${p.sections.length} sections. ${p.sections.map((x) => `${x.title} (${x.id})`).join(", ")}`, "Sorted the raw description into sections");
    case "reply_comment": {
      const c = p.comments.find((x) => x.id === s("comment_id"));
      if (!c)
        throw new OpError("No comment with that id.");
      c.thread.push({ author: "doodle", text: s("text"), ts: Date.now() });
      await saveProject(r.userId, p, true);
      return done("Replied.", `Replied to a comment on ${targetLabel(p, c.target)}`);
    }
    case "resolve_comment": {
      const c = p.comments.find((x) => x.id === s("comment_id"));
      if (!c)
        throw new OpError("No comment with that id.");
      c.resolved = true;
      await saveProject(r.userId, p, true);
      return done("Resolved.", `Resolved a comment on ${targetLabel(p, c.target)}`);
    }
    case "ask_user": {
      const st = r.settings;
      const qs = (Array.isArray(a.questions) ? a.questions : []).slice(0, st.askMaxQuestions).map((q) => ({
        header: String(q?.header ?? "").slice(0, st.askHeaderMaxChars),
        question: String(q?.question ?? ""),
        options: (Array.isArray(q?.options) ? q.options : []).map(String).filter(Boolean).slice(0, st.askMaxOptions),
        multi: q?.multi === true
      })).filter((q) => q.question);
      if (!qs.length)
        throw new OpError("ask_user needs at least one question.");
      const id = uid("ask");
      r.msg.ask = { id, questions: qs, answers: null, expiresAt: st.askTimeoutMinutes ? Date.now() + st.askTimeoutMinutes * 60000 : 0 };
      r.progress();
      const answers = await wait(id, st.askTimeoutMinutes, null, r.signal);
      r.msg.ask.answers = answers ?? [];
      r.progress();
      if (!answers)
        return done("The user did not answer in time. Carry on with your best guess and say what you assumed.", "Asked a question (no answer)");
      return done(qs.map((q, i) => `${q.question}
Answer: ${(answers[i] ?? []).join(", ") || "(skipped)"}`).join(`

`), "Asked the user");
    }
    case "list_library_characters": {
      const res = await spindle.characters.list({ limit: 50, ...s("search") ? { search: s("search").slice(0, 200) } : {} });
      return done(res.data.map((c) => `${c.id}: ${c.name}${c.tags?.length ? ` [${c.tags.slice(0, 5).join(", ")}]` : ""}`).join(`
`) || "No characters found.", `Searched the library${s("search") ? ` for "${s("search")}"` : ""}`);
    }
    case "read_library_character": {
      const c = await spindle.characters.get(s("character_id"));
      if (!c)
        throw new OpError("No character with that id.");
      const parts = [`Name: ${c.name}`, `Description:
${clip(c.description, 12000)}`, `Personality: ${clip(c.personality, 3000)}`, `Scenario: ${clip(c.scenario, 3000)}`, `First message:
${clip(c.first_mes, 4000)}`, `Example dialogue:
${clip(c.mes_example, 4000)}`, `Tags: ${c.tags.join(", ")}`];
      return done(parts.join(`

`), `Read "${c.name}" from the library`);
    }
    case "list_world_books": {
      const res = await spindle.world_books.list({ limit: 100 });
      return done(res.data.map((b) => `${b.id}: ${b.name}`).join(`
`) || "No lorebooks.", "Listed lorebooks");
    }
    case "read_world_book": {
      const b = await spindle.world_books.get(s("world_book_id"));
      if (!b)
        throw new OpError("No lorebook with that id.");
      const es = await spindle.world_books.entries.list(b.id, { limit: 500 });
      return done(`Lorebook "${b.name}"

` + es.data.map((e) => `### ${e.comment || "Untitled"} (keys: ${e.key.join(", ") || "none"}${e.constant ? ", always on" : ""})
${clip(e.content, 2500)}`).join(`

`), `Read lorebook "${b.name}"`);
    }
    case "read_chat": {
      const chatId = s("chat_id") || r.session.pinnedChat?.chatId;
      if (!chatId)
        throw new OpError("No chat is pinned. Ask the user to pin one, or pass chat_id.");
      const text = await chatExcerpt(chatId, typeof a.from === "number" ? a.from : null, typeof a.to === "number" ? a.to : null, r.settings.chatReadLimit);
      return done(text, "Read the roleplay chat");
    }
    case "open_apply_review":
      r.send({ type: "open_apply", projectId: p.id, note: s("note") });
      return done("Opened the review screen for the user.", "Opened the apply review");
  }
  throw new OpError(`Unknown tool ${call.name}.`);
}
async function userParts(userId, m, withImages) {
  const texts = [m.text];
  const images = [];
  for (const a of m.attachments) {
    if (a.kind === "text")
      texts.push(`
[Attached file: ${a.name}]
${a.text ?? ""}`);
    else if (withImages) {
      const url = await readAttachment(userId, a.id);
      const mm = url.match(/^data:([^;]+);base64,(.*)$/s);
      if (mm)
        images.push({ type: "image", data: mm[2], mime_type: mm[1] });
      else
        texts.push(`[Image ${a.name} could not be loaded]`);
    } else
      texts.push(`[Image attached earlier: ${a.name}]`);
  }
  const text = texts.join(`
`).trim();
  return images.length ? [{ type: "text", text }, ...images] : text;
}
function assistantText(m) {
  const acts = m.tools.filter((t) => t.status !== "error").map((t) => t.summary);
  return [m.text, acts.length ? `[My actions: ${acts.join("; ")}]` : ""].filter(Boolean).join(`

`);
}
function reasoningFor(e) {
  if (e === "inherit")
    return;
  if (e === "off")
    return { source: "off" };
  return { source: "custom", effort: e };
}
function parameters(s) {
  const out = {};
  const wire = { temperature: "temperature", maxTokens: "max_tokens", contextSize: "max_context_length", topP: "top_p", minP: "min_p", topK: "top_k", frequencyPenalty: "frequency_penalty", presencePenalty: "presence_penalty", repetitionPenalty: "repetition_penalty" };
  for (const [k, v] of Object.entries(s.samplers))
    if (v !== null)
      out[wire[k]] = v;
  return Object.keys(out).length ? out : undefined;
}
function systemPrompt(s, p, formats, history, session, chatText) {
  const parts = [s.persona.trim(), (s.systemPromptOverride ?? BUILTIN_BODY).trim()];
  const enabled = formats.filter((f) => f.enabled);
  parts.push(`# Enabled formats
` + enabled.map((f) => `- ${f.id}: ${f.name}. ${f.doodleNote}`).join(`
`));
  parts.push(`# The project
` + sheetText(p, formats));
  const since = changesSince(p, history, session.lastSeenChange[p.id] ?? 0);
  if (since)
    parts.push(since);
  if (p.instructions.trim())
    parts.push(`# Project instructions from the user
` + p.instructions.trim());
  if (s.standingInstructions.trim())
    parts.push(`# Standing instructions from the user
` + s.standingInstructions.trim());
  if (session.pinnedChat)
    parts.push(`# Pinned roleplay chat: "${session.pinnedChat.chatName}" with ${session.pinnedChat.characterName}
${chatText}`);
  if (session.summary)
    parts.push(`# Earlier in this conversation (summary)
` + session.summary);
  return parts.filter(Boolean).join(`

`);
}
async function buildMessages(userId, s, session, system) {
  const sys = s.jailbreak.trim() && s.jailbreakPlacement === "system_suffix" ? `${system}

${s.jailbreak.trim()}` : system;
  const out = [{
    role: "system",
    content: s.cacheMode === "off" ? sys : [{ type: "text", text: sys, cache_control: { type: "ephemeral" } }]
  }];
  const msgs = session.messages.slice(session.summarizedCount).filter((m) => !(m.role === "assistant" && !m.text && !m.tools.length));
  const imageUsers = msgs.filter((m) => m.role === "user" && m.attachments.some((a) => a.kind === "image")).slice(-3);
  for (const m of msgs) {
    if (m.role === "user")
      out.push({ role: "user", content: await userParts(userId, m, imageUsers.includes(m)) });
    else
      out.push({ role: "assistant", content: assistantText(m) });
  }
  const last = [...out].reverse().find((m) => m.role === "user");
  if (last && s.jailbreak.trim() && s.jailbreakPlacement === "user_suffix") {
    if (typeof last.content === "string")
      last.content += `

${s.jailbreak.trim()}`;
    else
      last.content = [...last.content, { type: "text", text: s.jailbreak.trim() }];
  }
  if (last && s.cacheMode === "full") {
    const parts = typeof last.content === "string" ? [{ type: "text", text: last.content }] : [...last.content];
    const end = parts[parts.length - 1];
    if (end.type === "text")
      parts[parts.length - 1] = { ...end, cache_control: { type: "ephemeral" } };
    last.content = parts;
  }
  return out;
}
function estimate(messages) {
  let n = 0;
  for (const m of messages) {
    if (typeof m.content === "string")
      n += estTokens(m.content);
    else
      for (const p of m.content)
        n += p.type === "text" ? estTokens(p.text) : p.type === "tool_result" ? estTokens(p.content) : p.type === "image" ? 1200 : 50;
  }
  return n;
}
async function compact(userId, session, s, force, signal) {
  const keep = 6;
  const end = session.messages.length - keep;
  if (end <= session.summarizedCount)
    return false;
  if (!force) {
    const ctxSize = s.samplers.contextSize ?? 128000;
    const est = session.messages.slice(session.summarizedCount).reduce((n, m) => n + estTokens(m.text) + m.attachments.reduce((k, a) => k + (a.kind === "text" ? estTokens(a.text ?? "") : 1200), 0), 0);
    if (est < ctxSize * 0.6)
      return false;
  }
  const chunk = session.messages.slice(session.summarizedCount, end);
  const transcript = chunk.map((m) => `${m.role === "user" ? "User" : "Doodle"}: ${m.role === "assistant" ? assistantText(m) : m.text}${m.attachments.length ? ` [attached: ${m.attachments.map((a) => a.name).join(", ")}]` : ""}`).join(`

`);
  const res = await spindle.generate.quiet({
    type: "quiet",
    messages: [
      { role: "system", content: "Summarize this conversation between a user and Doodle, their character-card writing helper. Keep every decision, preference, open question and instruction the user gave. Plain prose, under 400 words." },
      { role: "user", content: (session.summary ? `Earlier summary:
${session.summary}

` : "") + transcript }
    ],
    ...s.connectionId ? { connection_id: s.connectionId } : {},
    signal
  });
  const text = typeof res === "string" ? res : String(res?.content ?? "");
  if (!text.trim())
    return false;
  session.summary = text.trim();
  session.summarizedCount = end;
  return true;
}
var running = new Map;
function isRunning(sessionId) {
  return running.has(sessionId);
}
function stop(sessionId) {
  running.get(sessionId)?.abort();
}
async function streamOnce(r, messages, onText, onReason) {
  const st = r.settings;
  const req = {
    type: "quiet",
    messages,
    tools: TOOLS,
    signal: r.signal,
    ...st.connectionId ? { connection_id: st.connectionId } : {}
  };
  const params = parameters(st);
  if (params)
    req.parameters = params;
  if (!st.parallelToolCalls)
    req.parameters = { ...req.parameters || {}, parallel_tool_calls: false };
  const reasoning = reasoningFor(st.reasoningEffort);
  if (reasoning)
    req.reasoning = reasoning;
  let attempt = 0;
  for (;; ) {
    let got = false;
    try {
      await respectLimits(r.userId, st, r.signal);
      let final = null;
      for await (const chunk of spindle.generate.quietStream(req)) {
        if (chunk.type === "token") {
          got = true;
          onText(chunk.token);
        } else if (chunk.type === "reasoning") {
          got = true;
          onReason(chunk.token);
        } else if (chunk.type === "done")
          final = chunk;
      }
      if (!final)
        throw new Error("The model stream ended without a final response.");
      const used = final.usage?.total_tokens ?? estimate(messages);
      noteUsage(r.userId, used);
      if (st.debugLogging)
        spindle.log.info(`LumiSheet: turn used ${used} tokens, ${final.tool_calls?.length ?? 0} tool calls, finish ${final.finish_reason}`);
      return final;
    } catch (err) {
      if (err?.name === "AbortError" || r.signal.aborted)
        throw err;
      if (got || attempt >= st.autoRetries)
        throw err;
      attempt++;
      if (st.debugLogging)
        spindle.log.warn(`LumiSheet: retry ${attempt} after ${err?.message || err}`);
      await new Promise((res) => setTimeout(res, 1500 * attempt));
    }
  }
}
async function runTurn(t) {
  const { userId, session, project } = t;
  if (running.has(session.id))
    throw new Error("Doodle is already working in this chat.");
  const ctrl = new AbortController;
  running.set(session.id, ctrl);
  const settings = await loadSettings(userId);
  const formats = await loadFormats(userId);
  const reply = { id: uid("m"), role: "assistant", text: "", attachments: [], tools: [], ts: Date.now() };
  session.messages.push(reply);
  let lastSent = 0;
  const progress = (force = false) => {
    const now = Date.now();
    if (!force && now - lastSent < 80)
      return;
    lastSent = now;
    t.send({ type: "doodle_progress", sessionId: session.id, message: reply, running: true });
  };
  const r = {
    userId,
    session,
    project,
    settings,
    formats,
    send: t.send,
    signal: ctrl.signal,
    msg: reply,
    pushProject: () => t.pushProject(project),
    progress: () => progress(true)
  };
  try {
    if (settings.spendCapTokens && session.tokensSpent >= settings.spendCapTokens) {
      throw new Error(`This chat hit your spend cap of ${settings.spendCapTokens} tokens. Raise it in Doodle's settings or start a new chat.`);
    }
    if (settings.autoCompaction) {
      const did = await compact(userId, session, settings, false, ctrl.signal).catch(() => false);
      if (did)
        t.send({ type: "toast", text: "Doodle summarized older messages to save space." });
    }
    const history = await loadHistory(userId, project.id);
    let chatText = "";
    if (session.pinnedChat) {
      chatText = await chatExcerpt(session.pinnedChat.chatId, session.pinnedChat.from, session.pinnedChat.to, settings.chatReadLimit).catch((e) => `(Could not read the pinned chat: ${e?.message || e})`);
    }
    const system = systemPrompt(settings, project, formats, history, session, chatText);
    session.lastSeenChange[project.id] = Date.now();
    project.feedback = [];
    await saveProject(userId, project, true);
    const convo = await buildMessages(userId, settings, session, system);
    const tail = [];
    if (settings.jailbreak.trim() && settings.jailbreakPlacement === "assistant_prefill")
      tail.push({ role: "assistant", content: settings.jailbreak.trim() });
    let textSoFar = "";
    for (let round = 0;round < settings.maxToolRounds; round++) {
      let roundText = "";
      const final = await streamOnce(r, [...convo, ...tail], (tok) => {
        roundText += tok;
        reply.text = (textSoFar ? textSoFar + `

` : "") + roundText;
        progress();
      }, (tok) => {
        if (!settings.showReasoning)
          return;
        reply.reasoning = (reply.reasoning ?? "") + tok;
        progress();
      });
      const content = (final.content || roundText).trim();
      textSoFar = [textSoFar, content].filter(Boolean).join(`

`);
      reply.text = textSoFar;
      if (final.reasoning && settings.showReasoning && !reply.reasoning)
        reply.reasoning = final.reasoning;
      const used = final.usage?.total_tokens ?? 0;
      session.tokensSpent += used;
      reply.usage = { prompt: (reply.usage?.prompt ?? 0) + (final.usage?.prompt_tokens ?? 0), completion: (reply.usage?.completion ?? 0) + (final.usage?.completion_tokens ?? 0) };
      progress(true);
      let calls = final.tool_calls ?? [];
      if (!calls.length)
        break;
      const skipped = settings.parallelToolCalls ? [] : calls.slice(1);
      if (!settings.parallelToolCalls)
        calls = calls.slice(0, 1);
      const assistantParts = [];
      if (content)
        assistantParts.push({ type: "text", text: content });
      for (const c of [...calls, ...skipped])
        assistantParts.push({ type: "tool_use", id: c.call_id, name: c.name, input: c.args || {}, ...c.thought_signature ? { thought_signature: c.thought_signature } : {} });
      convo.push({ role: "assistant", content: assistantParts });
      const results = [];
      for (const c of calls) {
        let out;
        try {
          out = await runTool(r, c);
        } catch (err) {
          if (err?.name === "AbortError" || ctrl.signal.aborted)
            throw err;
          out = { result: `Error: ${err?.message || err}`, event: { name: c.name, summary: `${c.name} failed: ${err?.message || err}`, status: "error" }, error: true };
        }
        reply.tools.push(out.event);
        let result = out.result;
        if (settings.toolOutputCapTokens && estTokens(result) > settings.toolOutputCapTokens) {
          result = result.slice(0, settings.toolOutputCapTokens * 4) + `
[Output cut to fit the tool output cap.]`;
        }
        results.push({ type: "tool_result", tool_use_id: c.call_id, content: result, ...out.error ? { is_error: true } : {} });
        t.pushProject(project);
        progress(true);
      }
      for (const c of skipped)
        results.push({ type: "tool_result", tool_use_id: c.call_id, content: "Skipped: one tool call per round is allowed. Call it again if still needed.", is_error: true });
      convo.push({ role: "user", content: results });
      if (settings.spendCapTokens && session.tokensSpent >= settings.spendCapTokens) {
        reply.error = `Stopped at your spend cap of ${settings.spendCapTokens} tokens.`;
        break;
      }
      if (round === settings.maxToolRounds - 1)
        reply.error = `Stopped after ${settings.maxToolRounds} tool rounds (your limit).`;
    }
    if (!reply.text && !reply.tools.length)
      reply.error = reply.error ?? "Doodle returned an empty reply.";
  } catch (err) {
    if (err?.name === "AbortError" || ctrl.signal.aborted)
      reply.error = "Stopped.";
    else
      reply.error = err?.message || String(err);
  } finally {
    running.delete(session.id);
    session.lastSeenChange[project.id] = Date.now();
    if (session.title === "New chat" && t.userMessage.text.trim())
      session.title = t.userMessage.text.trim().slice(0, 48);
    await saveSession(userId, session);
    t.pushProject(project);
    t.send({ type: "doodle_done", session });
  }
}

// src/cardfile.ts
var PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10];
function bytesToBase64(bytes) {
  let s = "";
  for (let i = 0;i < bytes.length; i += 16384)
    s += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(s);
}
function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0;i < bin.length; i++)
    out[i] = bin.charCodeAt(i);
  return out;
}
function isPng(bytes) {
  return bytes.length > 8 && PNG_SIG.every((v, i) => bytes[i] === v);
}
function chunks(bytes) {
  if (!isPng(bytes))
    throw new Error("Not a PNG image.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = [];
  let off = 8;
  while (off + 12 <= bytes.length) {
    const size = view.getUint32(off);
    const end = off + 12 + size;
    if (end > bytes.length)
      throw new Error("This PNG is incomplete.");
    const type = String.fromCharCode(...bytes.subarray(off + 4, off + 8));
    out.push({ type, raw: bytes.subarray(off, end), body: bytes.subarray(off + 8, end - 4) });
    off = end;
    if (type === "IEND")
      return out;
  }
  throw new Error("This PNG has no end marker.");
}
function keyword(c) {
  if (c.type !== "tEXt")
    return "";
  const z = c.body.indexOf(0);
  return z < 0 ? "" : new TextDecoder().decode(c.body.subarray(0, z));
}
function cardFromPng(bytes) {
  const list = chunks(bytes);
  for (const key of ["ccv3", "chara"]) {
    const c = list.find((x) => keyword(x) === key);
    if (!c)
      continue;
    const b64 = new TextDecoder().decode(c.body.subarray(c.body.indexOf(0) + 1)).trim();
    return JSON.parse(new TextDecoder().decode(base64ToBytes(b64)));
  }
  return null;
}
function crc32(bytes) {
  let c = 4294967295;
  for (const b of bytes) {
    c ^= b;
    for (let j = 0;j < 8; j++)
      c = c >>> 1 ^ (c & 1 ? 3988292384 : 0);
  }
  return (c ^ 4294967295) >>> 0;
}
function textChunk(key, value) {
  const body = new TextEncoder().encode(key + "\x00" + value);
  const out = new Uint8Array(body.length + 12);
  const view = new DataView(out.buffer);
  view.setUint32(0, body.length);
  out.set(new TextEncoder().encode("tEXt"), 4);
  out.set(body, 8);
  view.setUint32(out.length - 4, crc32(out.subarray(4, out.length - 4)));
  return out;
}
function embedCardInPng(png, card) {
  const list = chunks(png);
  const meta = textChunk("chara", bytesToBase64(new TextEncoder().encode(JSON.stringify(card))));
  const parts = [png.subarray(0, 8)];
  for (const c of list) {
    if (keyword(c) === "chara" || keyword(c) === "ccv3")
      continue;
    if (c.type === "IEND")
      parts.push(meta);
    parts.push(c.raw);
  }
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
function normalizeCardPayload(payload) {
  const d = payload && /^chara_card_v[23]$/.test(payload.spec) ? payload.data : payload;
  if (!d || typeof d !== "object" || typeof d.name !== "string")
    throw new Error("No character card data found.");
  const s = (v) => typeof v === "string" ? v : "";
  return {
    name: d.name,
    description: s(d.description),
    personality: s(d.personality),
    scenario: s(d.scenario),
    first_mes: s(d.first_mes),
    alternate_greetings: Array.isArray(d.alternate_greetings) ? d.alternate_greetings.filter((x) => typeof x === "string") : [],
    mes_example: s(d.mes_example),
    creator_notes: s(d.creator_notes),
    system_prompt: s(d.system_prompt),
    post_history_instructions: s(d.post_history_instructions),
    tags: Array.isArray(d.tags) ? d.tags.filter((x) => typeof x === "string") : [],
    creator: s(d.creator),
    character_version: s(d.character_version),
    character_book: d.character_book
  };
}
function stEntry(e, i) {
  return {
    uid: i,
    key: splitKeys(e.keys),
    keysecondary: splitKeys(e.secondary),
    comment: e.title,
    content: e.content.trim(),
    constant: e.constant,
    selective: splitKeys(e.secondary).length > 0,
    selectiveLogic: e.selectiveLogic,
    order: e.order,
    position: e.position,
    disable: e.disabled,
    probability: e.probability,
    useProbability: true,
    depth: e.depth,
    caseSensitive: e.caseSensitive,
    matchWholeWords: e.wholeWords,
    displayIndex: i
  };
}
function loreBookJson(p) {
  const entries = {};
  p.lore.entries.forEach((e, i) => {
    entries[String(i)] = stEntry(e, i);
  });
  return { name: p.lore.name || `${p.card.name || p.name} lore`, entries };
}
function cardJson(p, format) {
  const c = compileCard(p, format);
  const data = {
    name: c.name || p.name,
    description: c.description,
    personality: c.personality,
    scenario: c.scenario,
    first_mes: c.first_mes,
    mes_example: c.mes_example,
    creator_notes: c.creator_notes,
    system_prompt: c.system_prompt,
    post_history_instructions: c.post_history_instructions,
    alternate_greetings: c.alternate_greetings,
    tags: c.tags,
    creator: c.creator,
    character_version: c.character_version,
    extensions: {}
  };
  if (p.lore.entries.length) {
    data.character_book = {
      name: p.lore.name || `${data.name} lore`,
      entries: p.lore.entries.map((e, i) => ({
        id: i,
        keys: splitKeys(e.keys),
        secondary_keys: splitKeys(e.secondary),
        comment: e.title,
        content: e.content.trim(),
        constant: e.constant,
        selective: splitKeys(e.secondary).length > 0,
        insertion_order: e.order,
        enabled: !e.disabled,
        position: e.position === 1 ? "after_char" : "before_char",
        case_sensitive: e.caseSensitive,
        extensions: { depth: e.depth, probability: e.probability, selectiveLogic: e.selectiveLogic, position: e.position, match_whole_words: e.wholeWords }
      }))
    };
  }
  return { spec: "chara_card_v2", spec_version: "2.0", data };
}
function dataUrlBytes(dataUrl) {
  const m = dataUrl.match(/^data:([^;,]+)?(;base64)?,(.*)$/s);
  if (!m)
    throw new Error("Not a data URL.");
  const mime = m[1] || "application/octet-stream";
  const bytes = m[2] ? base64ToBytes(m[3]) : new TextEncoder().encode(decodeURIComponent(m[3]));
  return { bytes, mime };
}

// src/backend.ts
var NEEDED = ["generation", "characters", "chats", "chat_mutation", "world_books", "images", "app_manipulation"];
function send(userId, payload) {
  spindle.sendToFrontend(payload, userId);
}
async function pushProject(userId, p, withHistory = true) {
  send(userId, { type: "project", project: p, ...withHistory ? { history: await loadHistory(userId, p.id) } : {} });
}
async function pushLists(userId) {
  send(userId, { type: "lists", projects: await listProjects(userId), sessions: await listSessions(userId) });
}
async function needProject(userId, id) {
  const p = typeof id === "string" ? await loadProject(userId, id) : null;
  if (!p)
    throw new Error("That project could not be found.");
  return p;
}
var you = (userId) => ({ userId, author: "you", sessionId: null });
function fillFromCard(p, c, newId) {
  p.card.name = c.name;
  p.card.personality = c.personality;
  p.card.scenario = c.scenario;
  p.card.first_mes = c.first_mes;
  p.card.greetings = c.alternate_greetings.map((text) => ({ id: newId(), text }));
  p.card.mes_example = c.mes_example;
  p.card.creator_notes = c.creator_notes;
  p.card.system_prompt = c.system_prompt;
  p.card.post_history_instructions = c.post_history_instructions;
  p.card.tags = c.tags.join(", ");
  p.card.creator = c.creator;
  p.card.character_version = c.character_version;
  p.rawDescription = c.description;
  p.descriptionMode = "raw";
  p.sections = [];
}
function entryFromRemote(e) {
  return {
    ...blankEntry(uid("lore"), "blank", e.comment || ""),
    keys: (e.key || []).join(", "),
    secondary: (e.keysecondary || []).join(", "),
    content: e.content || "",
    constant: !!e.constant,
    disabled: !!e.disabled,
    position: typeof e.position === "number" ? e.position : 0,
    depth: typeof e.depth === "number" ? e.depth : 4,
    order: typeof e.order_value === "number" ? e.order_value : 100,
    probability: typeof e.probability === "number" ? e.probability : 100,
    selectiveLogic: typeof e.selective_logic === "number" ? e.selective_logic : 0,
    caseSensitive: !!e.case_sensitive,
    wholeWords: e.match_whole_words !== false,
    remoteId: e.id
  };
}
function entryFromCardBook(e) {
  return {
    ...blankEntry(uid("lore"), "blank", e.comment || e.name || ""),
    keys: (e.keys || e.key || []).join(", "),
    secondary: (e.secondary_keys || e.keysecondary || []).join(", "),
    content: e.content || "",
    constant: !!e.constant,
    disabled: e.enabled === false || !!e.disable,
    order: typeof e.insertion_order === "number" ? e.insertion_order : typeof e.order === "number" ? e.order : 100,
    position: e.position === "after_char" ? 1 : typeof e.position === "number" ? e.position : 0
  };
}
async function loadCharacterInto(userId, p, characterId) {
  const c = await spindle.characters.get(characterId, userId);
  if (!c)
    throw new Error("That character is no longer in your library.");
  await replaceWhole(you(userId), p, "card", `Loaded "${c.name}" from the library`, () => {
    fillFromCard(p, normalizeCardPayload(c), () => uid("g"));
    p.mode = "edit";
    p.characterId = c.id;
    p.characterName = c.name;
  });
  if (p.name === "Untitled project") {
    p.name = c.name;
    await saveProject(userId, p, true);
  }
  return c;
}
async function loadWorldBookInto(userId, p, worldBookId) {
  const b = await spindle.world_books.get(worldBookId, userId);
  if (!b)
    throw new Error("That lorebook is gone.");
  const all = [];
  for (let offset = 0;; offset += 200) {
    const page = await spindle.world_books.entries.list(b.id, { limit: 200, offset, userId });
    all.push(...page.data);
    if (all.length >= page.total || !page.data.length)
      break;
  }
  await replaceWhole(you(userId), p, "lore", `Loaded lorebook "${b.name}" (${all.length} entries)`, () => {
    p.lore = { name: b.name, worldBookId: b.id, linkToCharacter: p.lore.linkToCharacter, entries: all.map(entryFromRemote) };
  });
}
async function applyPreview(userId, p) {
  const formats = await loadFormats(userId);
  const fmt = formats.find((f) => f.id === p.formatId);
  const compiled = compileCard(p, fmt);
  const lib = p.mode === "edit" && p.characterId ? await spindle.characters.get(p.characterId, userId) : null;
  const libCard = lib ? normalizeCardPayload(lib) : null;
  const fields = [];
  for (const [key, label] of COMPILED_LABELS) {
    const after = compiledValue(compiled, key);
    const before = libCard ? compiledValue(libCard, key) : "";
    if (!libCard && !after.trim())
      continue;
    fields.push({ key, label, before, after, changed: before !== after, clears: !!before.trim() && !after.trim() });
  }
  const entries = [];
  const remoteOnly = [];
  let book = null;
  if (p.lore.worldBookId) {
    const b = await spindle.world_books.get(p.lore.worldBookId, userId).catch(() => null);
    if (b)
      book = { id: b.id, name: b.name };
  }
  const remote = new Map;
  if (book) {
    const page = await spindle.world_books.entries.list(book.id, { limit: 1000, userId });
    for (const e of page.data)
      remote.set(e.id, e);
  }
  for (const e of p.lore.entries) {
    const r = e.remoteId ? remote.get(e.remoteId) : null;
    if (!r) {
      entries.push({ id: e.id, title: e.title || "Untitled entry", action: "create" });
      continue;
    }
    const same = r.content === e.content.trim() && r.comment === e.title && r.key.join(",") === splitKeys(e.keys).join(",") && r.keysecondary.join(",") === splitKeys(e.secondary).join(",") && r.constant === e.constant && r.disabled === e.disabled && r.position === e.position && r.depth === e.depth && r.order_value === e.order && r.probability === e.probability;
    entries.push({ id: e.id, title: e.title || "Untitled entry", action: same ? "same" : "update" });
  }
  const localRemote = new Set(p.lore.entries.map((e) => e.remoteId).filter(Boolean));
  for (const [id, e] of remote)
    if (!localRemote.has(id))
      remoteOnly.push({ id, title: e.comment || "Untitled entry" });
  return {
    projectId: p.id,
    target: libCard ? { kind: "update", name: lib.name, id: lib.id } : { kind: "create", name: compiled.name || p.name },
    fields,
    lore: { book, bookName: p.lore.name || `${compiled.name || p.name} lore`, entries, remoteOnly, link: p.lore.linkToCharacter },
    avatar: !!p.avatar,
    missingCharacter: p.mode === "edit" && !!p.characterId && !lib
  };
}
function entryDto(e) {
  const keys = splitKeys(e.keys);
  const secondary = splitKeys(e.secondary);
  return {
    key: keys,
    keysecondary: secondary,
    content: e.content.trim(),
    comment: e.title,
    constant: e.constant,
    disabled: e.disabled,
    position: e.position,
    depth: e.depth,
    order_value: e.order,
    probability: e.probability,
    use_probability: true,
    selective: secondary.length > 0,
    selective_logic: e.selectiveLogic,
    case_sensitive: e.caseSensitive,
    match_whole_words: e.wholeWords
  };
}
async function applyCommit(userId, p, choice) {
  const formats = await loadFormats(userId);
  const fmt = formats.find((f) => f.id === p.formatId);
  const compiled = compileCard(p, fmt);
  const picked = new Set(choice.fields);
  const dto = {};
  for (const [key] of COMPILED_LABELS)
    if (picked.has(key))
      dto[key] = compiled[key];
  let character = p.mode === "edit" && p.characterId ? await spindle.characters.get(p.characterId, userId) : null;
  const done = [];
  if (character) {
    if (Object.keys(dto).length) {
      character = await spindle.characters.update(character.id, dto, userId);
      done.push(`updated ${Object.keys(dto).length} field${Object.keys(dto).length === 1 ? "" : "s"}`);
    }
  } else if (picked.size || choice.avatar || choice.lore) {
    const name = dto.name || compiled.name || p.name;
    character = await spindle.characters.create({ ...dto, name }, userId);
    done.push(`created "${character.name}"`);
    p.mode = "edit";
    p.characterId = character.id;
    p.characterName = character.name;
  }
  if (character && choice.avatar && p.avatar) {
    const { bytes, mime } = dataUrlBytes(p.avatar);
    await spindle.characters.setAvatar(character.id, { data: bytes, mime_type: mime, filename: `avatar.${mime.split("/")[1] || "png"}` }, userId);
    done.push("set the avatar");
  }
  if (choice.lore && p.lore.entries.length) {
    let bookId = p.lore.worldBookId;
    if (bookId && !await spindle.world_books.get(bookId, userId).catch(() => null))
      bookId = null;
    if (!bookId) {
      const b = await spindle.world_books.create({ name: p.lore.name || `${compiled.name || p.name} lore`, description: "" }, userId);
      bookId = b.id;
      p.lore.worldBookId = b.id;
      if (!p.lore.name)
        p.lore.name = b.name;
      done.push(`created lorebook "${b.name}"`);
    } else if (p.lore.name) {
      await spindle.world_books.update(bookId, { name: p.lore.name }, userId).catch(() => {});
    }
    let made = 0, updated = 0;
    for (const e of p.lore.entries) {
      if (e.remoteId) {
        const ok = await spindle.world_books.entries.update(e.remoteId, entryDto(e), userId).then(() => true).catch(() => false);
        if (ok) {
          updated++;
          continue;
        }
      }
      const created = await spindle.world_books.entries.create(bookId, entryDto(e), userId);
      e.remoteId = created.id;
      made++;
    }
    for (const id of choice.deleteRemote)
      await spindle.world_books.entries.delete(id, userId).catch(() => {});
    if (made || updated)
      done.push(`${made ? `added ${made} ` : ""}${made && updated ? "and " : ""}${updated ? `synced ${updated} ` : ""}lore entr${made + updated === 1 ? "y" : "ies"}`);
    if (choice.deleteRemote.length)
      done.push(`deleted ${choice.deleteRemote.length} old entr${choice.deleteRemote.length === 1 ? "y" : "ies"}`);
    if (character && p.lore.linkToCharacter && !character.world_book_ids.includes(bookId)) {
      character = await spindle.characters.update(character.id, { world_book_ids: [...character.world_book_ids, bookId] }, userId);
      done.push("linked the lorebook to the character");
    }
  }
  p.lastApplied = { at: Date.now(), characterId: p.characterId, worldBookId: p.lore.worldBookId };
  await saveProject(userId, p, true);
  const summary = done.length ? done.join(", ") : "nothing to change";
  await record(userId, p.id, { author: "you", kind: "apply", target: "project:apply", label: `Applied to library: ${summary}`, before: "", after: "", sessionId: null });
  return summary;
}
async function projectFromCardFile(userId, name, b64) {
  const bytes = base64ToBytes(b64);
  let payload;
  let avatar = null;
  if (isPng(bytes)) {
    payload = cardFromPng(bytes);
    if (!payload)
      throw new Error("That PNG has no character data in it.");
    avatar = `data:image/png;base64,${b64}`;
  } else {
    const text = new TextDecoder().decode(bytes).replace(/^\uFEFF/, "");
    if (/\.(txt|md)$/i.test(name))
      payload = { name: name.replace(/\.(txt|md)$/i, ""), description: text };
    else
      payload = JSON.parse(text);
  }
  const card = normalizeCardPayload(payload);
  const formats = await loadFormats(userId);
  const p = blankProject(uid("p"), card.name, formats.find((f) => f.enabled), () => uid("sec"));
  fillFromCard(p, card, () => uid("g"));
  p.avatar = avatar;
  const book = card.character_book;
  if (book && Array.isArray(book.entries)) {
    p.lore.name = book.name || "";
    p.lore.entries = book.entries.map(entryFromCardBook);
  }
  await saveProject(userId, p, true);
  await record(userId, p.id, { author: "you", kind: "import", target: "project:file", label: `Imported ${name}`, before: "", after: "", sessionId: null });
  return p;
}
function attachmentText(name, mime, b64) {
  const bytes = base64ToBytes(b64);
  if (isPng(bytes)) {
    const card = cardFromPng(bytes);
    if (card) {
      const c = normalizeCardPayload(card);
      return `Character card "${c.name}"

Description:
${c.description}

Personality: ${c.personality}
Scenario: ${c.scenario}

First message:
${c.first_mes}

Example dialogue:
${c.mes_example}`;
    }
  }
  const text = new TextDecoder().decode(bytes).replace(/^\uFEFF/, "");
  if (/json/.test(mime) || /\.json$/i.test(name)) {
    try {
      const c = normalizeCardPayload(JSON.parse(text));
      return `Character card "${c.name}"

Description:
${c.description}

Personality: ${c.personality}
Scenario: ${c.scenario}

First message:
${c.first_mes}

Example dialogue:
${c.mes_example}`;
    } catch {}
  }
  return text.length > 120000 ? text.slice(0, 120000) + `
[cut: file too long]` : text;
}
async function handle(msg, userId) {
  switch (msg?.type) {
    case "init": {
      const [settings, formats, projects, sessions, ui] = await Promise.all([
        loadSettings(userId),
        loadFormats(userId),
        listProjects(userId),
        listSessions(userId),
        loadUi(userId)
      ]);
      let granted = [];
      try {
        granted = await spindle.permissions.getGranted();
      } catch {
        granted = NEEDED;
      }
      const connections = await spindle.connections.list(userId).then((list) => list.map((c) => ({ id: c.id, name: c.name, model: c.model, provider: c.provider, isDefault: c.is_default }))).catch(() => []);
      send(userId, {
        type: "init",
        version: VERSION,
        settings,
        formats,
        projects,
        sessions,
        ui,
        connections,
        missing: NEEDED.filter((x) => !granted.includes(x)),
        defaults: { persona: DEFAULT_PERSONA, body: BUILTIN_BODY, samplers: SAMPLER_DEFS }
      });
      return;
    }
    case "save_ui":
      await saveUi(userId, { lastProjectId: msg.lastProjectId ?? null, lastSessionId: msg.lastSessionId ?? null });
      return;
    case "project_open": {
      const p = await needProject(userId, msg.id);
      await pushProject(userId, p);
      return;
    }
    case "project_new": {
      const formats = await loadFormats(userId);
      const fmt = formats.find((f) => f.id === msg.formatId && f.enabled) ?? formats.find((f) => f.enabled);
      const p = blankProject(uid("p"), String(msg.name || "").trim(), fmt, () => uid("sec"));
      await saveProject(userId, p, true);
      await record(userId, p.id, { author: "you", kind: "add", target: "project:new", label: "Started the project", before: "", after: "", sessionId: null });
      if (typeof msg.characterId === "string" && msg.characterId) {
        const c = await loadCharacterInto(userId, p, msg.characterId);
        if (msg.withLore && c.world_book_ids.length)
          await loadWorldBookInto(userId, p, c.world_book_ids[0]).catch(() => {});
      }
      await pushLists(userId);
      await pushProject(userId, p);
      return;
    }
    case "project_duplicate": {
      const src = await needProject(userId, msg.id);
      const copy = JSON.parse(JSON.stringify(src));
      copy.id = uid("p");
      copy.name = `${src.name} copy`;
      copy.createdAt = Date.now();
      copy.sessionIds = [];
      copy.defaultSessionId = null;
      copy.proposals = [];
      copy.lastApplied = null;
      await saveProject(userId, copy, true);
      await record(userId, copy.id, { author: "you", kind: "add", target: "project:new", label: `Copied from "${src.name}"`, before: "", after: "", sessionId: null });
      await pushLists(userId);
      await pushProject(userId, copy);
      return;
    }
    case "rename_project": {
      const p = await needProject(userId, msg.id);
      await setText(you(userId), p, "project:name", String(msg.name || ""));
      await pushLists(userId);
      await pushProject(userId, p);
      return;
    }
    case "project_delete": {
      await deleteProject(userId, String(msg.id));
      await pushLists(userId);
      return;
    }
    case "import_card_file": {
      const p = await projectFromCardFile(userId, String(msg.name || "card"), String(msg.data || ""));
      await pushLists(userId);
      await pushProject(userId, p);
      send(userId, { type: "toast", text: `Imported "${p.card.name}" as a new project.` });
      return;
    }
    case "edit_text": {
      const p = await needProject(userId, msg.projectId);
      await setText(you(userId), p, String(msg.target), String(msg.value ?? ""));
      if (msg.target === "project:name" || msg.target === "card:name")
        await pushLists(userId);
      send(userId, { type: "history", projectId: p.id, history: await loadHistory(userId, p.id) });
      return;
    }
    case "op": {
      const p = await needProject(userId, msg.projectId);
      const c = you(userId);
      const o = msg.op || {};
      switch (o.kind) {
        case "add_section":
          await addSection(c, p, String(o.title || "New section"), "", o.afterId ?? null);
          break;
        case "remove_section":
          await removeSection(c, p, String(o.id));
          break;
        case "move_section":
          await moveSection(c, p, String(o.id), Number(o.to));
          break;
        case "add_greeting":
          await addGreeting(c, p, "");
          break;
        case "remove_greeting":
          await removeGreeting(c, p, String(o.id));
          break;
        case "add_entry":
          await addEntry(c, p, String(o.template || "blank"), String(o.title || ""));
          break;
        case "remove_entry":
          await removeEntry(c, p, String(o.id));
          break;
        case "move_entry":
          await moveEntry(c, p, String(o.id), Number(o.to));
          break;
        case "entry_opt":
          await setEntryOpt(c, p, String(o.id), String(o.key), o.value);
          break;
        case "lore_opt":
          await setLoreOpt(c, p, o.key, o.value);
          break;
        case "set_format": {
          const f = (await loadFormats(userId)).find((x) => x.id === o.formatId);
          if (!f)
            throw new Error("Unknown format.");
          await setFormat(c, p, f, !!o.addMissing);
          break;
        }
        case "description_mode":
          await setDescriptionMode(c, p, o.mode === "raw" ? "raw" : "sections");
          break;
        case "split_raw":
          await splitRaw(c, p);
          break;
        case "set_avatar":
          await setAvatar(c, p, typeof o.dataUrl === "string" && o.dataUrl ? o.dataUrl : null);
          break;
        case "load_character":
          await loadCharacterInto(userId, p, String(o.characterId));
          break;
        case "load_world_book":
          await loadWorldBookInto(userId, p, String(o.worldBookId));
          break;
        case "unlink_character":
          await replaceWhole(c, p, "card", "Switched to making a new card", () => {
            p.mode = "new";
            p.characterId = null;
            p.characterName = "";
          });
          break;
        case "unlink_lorebook":
          await replaceWhole(c, p, "lore", "Detached the lorebook (next apply makes a new one)", () => {
            p.lore.worldBookId = null;
            for (const e of p.lore.entries)
              e.remoteId = null;
          });
          break;
        default:
          throw new Error(`Unknown edit ${o.kind}`);
      }
      await pushProject(userId, p);
      await pushLists(userId);
      return;
    }
    case "revert": {
      const p = await needProject(userId, msg.projectId);
      await revertChange(you(userId), p, String(msg.changeId));
      await pushProject(userId, p);
      return;
    }
    case "proposal_keep": {
      const p = await needProject(userId, msg.projectId);
      await keepProposal(userId, p, String(msg.id), typeof msg.edited === "string" ? msg.edited : null);
      await pushProject(userId, p);
      return;
    }
    case "proposal_keep_all": {
      const p = await needProject(userId, msg.projectId);
      const scope = msg.scope === "lore" ? "lore" : msg.scope === "sheet" ? "sheet" : "all";
      for (const pr of [...p.proposals]) {
        const isLore = pr.target.startsWith("lore:");
        if (scope === "all" || scope === "lore" === isLore)
          await keepProposal(userId, p, pr.id, null);
      }
      await pushProject(userId, p);
      return;
    }
    case "proposal_decline": {
      const p = await needProject(userId, msg.projectId);
      await declineProposal(userId, p, String(msg.id));
      await pushProject(userId, p);
      return;
    }
    case "comment_add": {
      const p = await needProject(userId, msg.projectId);
      p.comments.push({ id: uid("cm"), target: String(msg.target), quote: String(msg.quote || "").slice(0, 2000), thread: [{ author: "you", text: String(msg.text || ""), ts: Date.now() }], resolved: false });
      await saveProject(userId, p, true);
      await pushProject(userId, p, false);
      return;
    }
    case "comment_reply": {
      const p = await needProject(userId, msg.projectId);
      const cm = p.comments.find((x) => x.id === msg.id);
      if (cm) {
        cm.thread.push({ author: "you", text: String(msg.text || ""), ts: Date.now() });
        cm.resolved = false;
      }
      await saveProject(userId, p, true);
      await pushProject(userId, p, false);
      return;
    }
    case "comment_resolve": {
      const p = await needProject(userId, msg.projectId);
      const cm = p.comments.find((x) => x.id === msg.id);
      if (cm)
        cm.resolved = msg.resolved !== false;
      await saveProject(userId, p, true);
      await pushProject(userId, p, false);
      return;
    }
    case "comment_delete": {
      const p = await needProject(userId, msg.projectId);
      p.comments = p.comments.filter((x) => x.id !== msg.id);
      await saveProject(userId, p, true);
      await pushProject(userId, p, false);
      return;
    }
    case "list_characters": {
      const res = await spindle.characters.list({ limit: 80, ...msg.search ? { search: String(msg.search).slice(0, 200) } : {}, userId });
      send(userId, { type: "characters", requestId: msg.requestId, total: res.total, data: res.data.map((c) => ({ id: c.id, name: c.name, image_id: c.image_id, avatar_url: c.avatar_url ?? null, tags: c.tags.slice(0, 6), updated_at: c.updated_at, books: c.world_book_ids.length })) });
      return;
    }
    case "list_world_books": {
      const res = await spindle.world_books.list({ limit: 200, userId });
      send(userId, { type: "world_books", requestId: msg.requestId, data: res.data.map((b) => ({ id: b.id, name: b.name, updated_at: b.updated_at })) });
      return;
    }
    case "list_chats": {
      const res = await spindle.chats.list({ limit: 60, ...msg.characterId ? { characterId: String(msg.characterId) } : {}, userId });
      const names = new Map;
      for (const ch of res.data) {
        if (!names.has(ch.character_id))
          names.set(ch.character_id, (await spindle.characters.get(ch.character_id, userId).catch(() => null))?.name ?? "Unknown");
      }
      send(userId, { type: "chats", requestId: msg.requestId, data: res.data.map((ch) => ({ id: ch.id, name: ch.name, character_id: ch.character_id, characterName: names.get(ch.character_id), updated_at: ch.updated_at })) });
      return;
    }
    case "chat_length": {
      let n = 0;
      try {
        n = (await spindle.chat.getMessages(String(msg.chatId), { light: true, includeExtra: false })).length;
      } catch {
        n = (await spindle.chat.getMessages(String(msg.chatId))).length;
      }
      send(userId, { type: "chat_length", requestId: msg.requestId, chatId: msg.chatId, length: n });
      return;
    }
    case "apply_preview": {
      const p = await needProject(userId, msg.projectId);
      send(userId, { type: "apply_preview", preview: await applyPreview(userId, p) });
      return;
    }
    case "apply_commit": {
      const p = await needProject(userId, msg.projectId);
      const summary = await applyCommit(userId, p, {
        fields: Array.isArray(msg.fields) ? msg.fields.map(String) : [],
        lore: msg.lore === true,
        deleteRemote: Array.isArray(msg.deleteRemote) ? msg.deleteRemote.map(String) : [],
        avatar: msg.avatar === true
      });
      send(userId, { type: "applied", projectId: p.id, summary });
      await pushProject(userId, p);
      await pushLists(userId);
      return;
    }
    case "export": {
      const p = await needProject(userId, msg.projectId);
      const fmt = (await loadFormats(userId)).find((f) => f.id === p.formatId);
      const base = (p.card.name || p.name).replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "card";
      if (msg.kind === "md")
        send(userId, { type: "download", name: `${base}.md`, mime: "text/markdown", text: compileMarkdown(p, fmt) });
      else if (msg.kind === "card_json")
        send(userId, { type: "download", name: `${base}.json`, mime: "application/json", text: JSON.stringify(cardJson(p, fmt), null, 2) });
      else if (msg.kind === "lore_json")
        send(userId, { type: "download", name: `${base}-lorebook.json`, mime: "application/json", text: JSON.stringify(loreBookJson(p), null, 2) });
      else if (msg.kind === "card_png") {
        if (!p.avatar)
          throw new Error("Add an avatar image first. The PNG card is the avatar with the card data inside.");
        const { bytes, mime } = dataUrlBytes(p.avatar);
        if (mime !== "image/png" || !isPng(bytes))
          throw new Error("PNG cards need a PNG avatar. Pick a PNG image as the avatar.");
        send(userId, { type: "download", name: `${base}.png`, mime: "image/png", base64: bytesToBase64(embedCardInPng(bytes, cardJson(p, fmt))) });
      } else
        throw new Error("Unknown export type.");
      return;
    }
    case "save_settings": {
      const settings = await saveSettings(userId, msg.settings);
      send(userId, { type: "settings", settings });
      if (!msg.quiet)
        send(userId, { type: "toast", text: "Saved." });
      return;
    }
    case "save_formats": {
      const formats = await saveFormats(userId, msg.formats);
      send(userId, { type: "formats", formats });
      return;
    }
    case "storage_usage": {
      send(userId, { type: "storage_usage", attachments: await attachmentBytesUsed(userId) });
      return;
    }
    case "session_new": {
      const s = newSession("New chat", msg.projectId ? [String(msg.projectId)] : []);
      await saveSession(userId, s);
      if (msg.projectId) {
        const p = await loadProject(userId, String(msg.projectId));
        if (p) {
          if (!p.sessionIds.includes(s.id))
            p.sessionIds.push(s.id);
          if (!p.defaultSessionId)
            p.defaultSessionId = s.id;
          await saveProject(userId, p, true);
        }
      }
      await pushLists(userId);
      send(userId, { type: "session", session: s, running: false });
      return;
    }
    case "session_open": {
      const s = await loadSession(userId, String(msg.id));
      if (!s)
        throw new Error("That chat is gone.");
      send(userId, { type: "session", session: s, running: isRunning(s.id) });
      return;
    }
    case "session_rename": {
      const s = await loadSession(userId, String(msg.id));
      if (!s)
        return;
      s.title = String(msg.title || "").trim() || "Untitled chat";
      await saveSession(userId, s);
      await pushLists(userId);
      send(userId, { type: "session", session: s, running: isRunning(s.id) });
      return;
    }
    case "session_link": {
      const s = await loadSession(userId, String(msg.id));
      const p = await loadProject(userId, String(msg.projectId));
      if (!s || !p)
        return;
      if (msg.linked) {
        if (!s.projectIds.includes(p.id))
          s.projectIds.push(p.id);
        if (!p.sessionIds.includes(s.id))
          p.sessionIds.push(s.id);
        if (!p.defaultSessionId)
          p.defaultSessionId = s.id;
      } else {
        s.projectIds = s.projectIds.filter((x) => x !== p.id);
        p.sessionIds = p.sessionIds.filter((x) => x !== s.id);
        if (p.defaultSessionId === s.id)
          p.defaultSessionId = p.sessionIds[0] ?? null;
      }
      await saveSession(userId, s);
      await saveProject(userId, p, true);
      await pushLists(userId);
      await pushProject(userId, p, false);
      send(userId, { type: "session", session: s, running: isRunning(s.id) });
      return;
    }
    case "session_default": {
      const p = await needProject(userId, msg.projectId);
      p.defaultSessionId = String(msg.id);
      if (!p.sessionIds.includes(p.defaultSessionId))
        p.sessionIds.push(p.defaultSessionId);
      await saveProject(userId, p, true);
      await pushProject(userId, p, false);
      return;
    }
    case "session_delete": {
      stop(String(msg.id));
      const s = await loadSession(userId, String(msg.id));
      if (s) {
        for (const pid of s.projectIds) {
          const p = await loadProject(userId, pid);
          if (!p)
            continue;
          p.sessionIds = p.sessionIds.filter((x) => x !== s.id);
          if (p.defaultSessionId === s.id)
            p.defaultSessionId = p.sessionIds[0] ?? null;
          await saveProject(userId, p, true);
        }
      }
      await deleteSession(userId, String(msg.id));
      await pushLists(userId);
      return;
    }
    case "session_pin_chat": {
      const s = await loadSession(userId, String(msg.id));
      if (!s)
        return;
      s.pinnedChat = msg.chatId ? {
        chatId: String(msg.chatId),
        chatName: String(msg.chatName || "Chat"),
        characterName: String(msg.characterName || ""),
        from: Math.max(0, Number(msg.from) || 0),
        to: Math.max(0, Number(msg.to) || 0)
      } : null;
      await saveSession(userId, s);
      send(userId, { type: "session", session: s, running: isRunning(s.id) });
      return;
    }
    case "session_clear_summary": {
      const s = await loadSession(userId, String(msg.id));
      if (!s)
        return;
      s.summary = "";
      s.summarizedCount = 0;
      await saveSession(userId, s);
      send(userId, { type: "session", session: s, running: isRunning(s.id) });
      return;
    }
    case "compact_now": {
      const s = await loadSession(userId, String(msg.id));
      if (!s)
        return;
      const ok = await compact(userId, s, await loadSettings(userId), true, new AbortController().signal);
      await saveSession(userId, s);
      send(userId, { type: "session", session: s, running: isRunning(s.id) });
      send(userId, { type: "toast", text: ok ? "Older messages summarized." : "Nothing old enough to summarize yet." });
      return;
    }
    case "message_delete": {
      const s = await loadSession(userId, String(msg.sessionId));
      if (!s || isRunning(s.id))
        return;
      const i = s.messages.findIndex((m) => m.id === msg.messageId);
      if (i >= 0) {
        s.messages.splice(i, 1);
        if (i < s.summarizedCount)
          s.summarizedCount--;
      }
      await saveSession(userId, s);
      send(userId, { type: "session", session: s, running: false });
      return;
    }
    case "doodle_send": {
      const p = await needProject(userId, msg.projectId);
      const settings = await loadSettings(userId);
      let s = msg.sessionId ? await loadSession(userId, String(msg.sessionId)) : null;
      if (!s) {
        s = newSession("New chat", [p.id]);
        if (!p.sessionIds.includes(s.id))
          p.sessionIds.push(s.id);
        if (!p.defaultSessionId)
          p.defaultSessionId = s.id;
      }
      if (isRunning(s.id))
        throw new Error("Doodle is still working. Wait or press stop.");
      if (!s.projectIds.includes(p.id))
        s.projectIds.push(p.id);
      if (!p.sessionIds.includes(s.id))
        p.sessionIds.push(s.id);
      const atts = [];
      let used = settings.attachmentCapBytes ? await attachmentBytesUsed(userId) : 0;
      for (const a of Array.isArray(msg.attachments) ? msg.attachments : []) {
        const name = String(a.name || "file");
        const mime = String(a.mime || "application/octet-stream");
        const b64 = String(a.data || "");
        const size = Math.floor(b64.length * 0.75);
        const isImage = /^image\/(png|jpe?g|webp|gif)$/.test(mime) && !(mime === "image/png" && (() => {
          try {
            return !!cardFromPng(base64ToBytes(b64));
          } catch {
            return false;
          }
        })());
        const att = { id: uid("att"), name, mime, size, kind: isImage ? "image" : "text" };
        if (isImage) {
          if (settings.attachmentCapBytes && used + size > settings.attachmentCapBytes)
            throw new Error(`Attachments would go over your ${Math.round(settings.attachmentCapBytes / 1048576)} MB cap. Delete old chats or raise the cap.`);
          await writeAttachment(userId, att.id, `data:${mime};base64,${b64}`);
          used += size;
        } else
          att.text = attachmentText(name, mime, b64);
        atts.push(att);
      }
      const userMsg = { id: uid("m"), role: "user", text: String(msg.text || ""), attachments: atts, tools: [], ts: Date.now() };
      s.messages.push(userMsg);
      await saveSession(userId, s);
      await saveProject(userId, p, true);
      await pushLists(userId);
      send(userId, { type: "session", session: s, running: true });
      runTurn({
        userId,
        session: s,
        project: p,
        userMessage: userMsg,
        send: (payload) => send(userId, payload),
        pushProject: (proj) => {
          pushProject(userId, proj).catch(() => {});
        }
      }).catch((err) => send(userId, { type: "error", message: err?.message || String(err) })).finally(() => {
        pushLists(userId).catch(() => {});
      });
      return;
    }
    case "doodle_stop":
      stop(String(msg.sessionId));
      return;
    case "doodle_answer":
      settleWaiter(String(msg.id), Array.isArray(msg.answers) ? msg.answers.map((a) => Array.isArray(a) ? a.map(String) : []) : []);
      return;
    case "doodle_approve":
      settleWaiter(String(msg.id), msg.approved === true);
      return;
    case "attachment_get": {
      const data = await readAttachment(userId, String(msg.id));
      send(userId, { type: "attachment", id: msg.id, data });
      return;
    }
    case "prompt_preview": {
      const p = await needProject(userId, msg.projectId);
      const s = msg.sessionId ? await loadSession(userId, String(msg.sessionId)) : null;
      const settings = await loadSettings(userId);
      const text = systemPrompt(settings, p, await loadFormats(userId), await loadHistory(userId, p.id), s ?? newSession("", [p.id]), s?.pinnedChat ? "(pinned chat messages go here)" : "");
      send(userId, { type: "prompt_preview", text });
      return;
    }
  }
}
spindle.onFrontendMessage((payload, userId) => {
  handle(payload, userId).catch((err) => {
    const message = err?.message || String(err);
    spindle.log.error(`LumiSheet: ${message}`);
    send(userId, { type: "error", message, requestType: payload?.type });
  });
});
spindle.log.info(`LumiSheet ${VERSION} backend loaded.`);
