export const STYLES = `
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
`
