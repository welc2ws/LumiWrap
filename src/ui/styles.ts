export const STYLES = `
.ls{
  --ls-text:var(--lumiverse-text,#e8e6e3);
  --ls-muted:var(--lumiverse-text-muted,#a3a09a);
  --ls-dim:var(--lumiverse-text-dim,#7d7a75);
  --ls-bg:var(--lumiverse-bg,#1b1a19);
  --ls-raised:var(--lumiverse-bg-elevated,#242322);
  --ls-deep:var(--lumiverse-bg-deep,#141312);
  --ls-hover:var(--lumiverse-bg-hover,rgba(255,255,255,.05));
  --ls-border:var(--lumiverse-border,rgba(255,255,255,.1));
  --ls-border-soft:var(--lumiverse-border-light,rgba(255,255,255,.06));
  --ls-primary:var(--lumiverse-primary,#8fb7ff);
  --ls-primary-soft:var(--lumiverse-primary-015,rgba(143,183,255,.15));
  --ls-on-primary:var(--lumiverse-primary-contrast,#0d1420);
  --ls-danger:var(--lumiverse-danger,#e5736b);
  --ls-danger-soft:var(--lumiverse-danger-015,rgba(229,115,107,.15));
  --ls-success:var(--lumiverse-success,#7cc59a);
  --ls-success-soft:var(--lumiverse-success-015,rgba(124,197,154,.15));
  --ls-doodle:#f0a868;
  --ls-doodle-soft:rgba(240,168,104,.14);
  --ls-radius:var(--lumiverse-radius,10px);
  --ls-radius-sm:var(--lumiverse-radius-sm,6px);
  --ls-mono:var(--lumiverse-font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);
  --ls-fast:var(--lumiverse-transition-fast,.12s ease);
  display:flex;flex-direction:column;height:100%;min-height:0;color:var(--ls-text);font-size:13.5px;line-height:1.5;
  position:relative;container-type:inline-size;background:var(--ls-bg);
}
.ls *{box-sizing:border-box}
:where(.ls) button{font:inherit;color:inherit;cursor:pointer}
:where(.ls) input,:where(.ls) textarea,:where(.ls) select{font:inherit;color:var(--ls-text)}
.ls [hidden]{display:none!important}
.ls-hidden{display:none!important}

/* header */
.ls-head{flex:none;padding:10px 12px 0;border-bottom:1px solid var(--ls-border);background:var(--ls-bg)}
.ls-headrow{display:flex;align-items:center;gap:6px;min-width:0}
.ls-logo{display:grid;place-items:center;width:28px;height:28px;border-radius:8px;flex:none;color:var(--ls-primary);background:var(--ls-primary-soft)}
.ls-projbtn{flex:1;min-width:0;display:flex;align-items:center;gap:6px;background:none;border:1px solid transparent;border-radius:var(--ls-radius-sm);padding:4px 8px;text-align:left}
.ls-projbtn:hover{background:var(--ls-hover);border-color:var(--ls-border-soft)}
.ls-projname{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ls-projsub{color:var(--ls-dim);font-size:11px;white-space:nowrap}
.ls-icon{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:var(--ls-radius-sm);background:none;border:1px solid transparent;color:var(--ls-muted);flex:none;position:relative}
.ls-icon:hover{background:var(--ls-hover);color:var(--ls-text)}
.ls-icon.on{color:var(--ls-primary);background:var(--ls-primary-soft)}
.ls-tabs{display:flex;gap:2px;margin-top:8px;overflow-x:auto;scrollbar-width:none}
.ls-tabs::-webkit-scrollbar{display:none}
.ls-tab{display:inline-flex;align-items:center;gap:6px;padding:8px 10px 9px;border:0;background:none;color:var(--ls-muted);border-bottom:2px solid transparent;white-space:nowrap;font-size:12.5px}
.ls-tab:hover{color:var(--ls-text)}
.ls-tab.on{color:var(--ls-text);border-bottom-color:var(--ls-primary);font-weight:600}
.ls-badge{min-width:17px;height:17px;padding:0 5px;border-radius:9px;background:var(--ls-doodle);color:#1d1208;font-size:10.5px;font-weight:700;display:inline-grid;place-items:center}
.ls-badge.blue{background:var(--ls-primary);color:var(--ls-on-primary)}

/* layout */
.ls-main{flex:1;min-height:0;display:flex}
.ls-pane{flex:1;min-width:0;overflow-y:auto;overscroll-behavior:contain}
.ls-side{display:none}
.ls.wide .ls-side{display:flex;flex-direction:column;width:min(430px,38%);flex:none;border-left:1px solid var(--ls-border);min-height:0}
.ls-doc{max-width:820px;margin:0 auto;padding:16px 14px 80px}
.ls.expanded .ls-doc{padding:28px 32px 120px}
.ls-banner{margin:10px 12px 0;padding:9px 12px;border-radius:var(--ls-radius-sm);background:var(--ls-danger-soft);color:var(--ls-text);font-size:12.5px;display:flex;gap:8px;align-items:flex-start}
.ls-banner.info{background:var(--ls-primary-soft)}
.ls-banner button{margin-left:auto}

/* fullscreen */
.ls.expanded{position:fixed;inset:0;z-index:9999;height:100vh;height:100dvh}
.ls.expanded .ls-head{padding:12px 20px 0}

/* buttons */
.ls input[type=checkbox]{accent-color:var(--ls-primary)}
.ls-btn{color:var(--ls-text);display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:6px 11px;border-radius:var(--ls-radius-sm);border:1px solid var(--ls-border);background:var(--ls-raised);font-size:12.5px;white-space:nowrap;transition:background var(--ls-fast),border-color var(--ls-fast)}
.ls-btn:hover{background:var(--ls-hover);border-color:var(--ls-border)}
.ls-btn:disabled{opacity:.45;cursor:default}
.ls-btn.primary{background:var(--ls-primary);border-color:var(--ls-primary);color:var(--ls-on-primary);font-weight:600}
.ls-btn.primary:hover{filter:brightness(1.08)}
.ls-btn.ghost{background:none;border-color:transparent;color:var(--ls-muted)}
.ls-btn.ghost:hover{color:var(--ls-text);background:var(--ls-hover)}
.ls-btn.danger{color:var(--ls-danger)}
.ls-btn.danger.armed{background:var(--ls-danger);color:#fff;border-color:var(--ls-danger)}
.ls-btn.small{padding:3px 8px;font-size:11.5px}
.ls-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ls-grow{flex:1}

/* docs title area */
.ls-cardbar{display:flex;align-items:center;gap:12px;margin-bottom:14px}
.ls-avatar{width:56px;height:56px;border-radius:14px;flex:none;background:var(--ls-raised) center/cover no-repeat;border:1px dashed var(--ls-border);display:grid;place-items:center;color:var(--ls-dim);overflow:hidden}
.ls-avatar.has{border-style:solid}
.ls-avatar:hover{border-color:var(--ls-primary);color:var(--ls-primary)}
.ls-mode{display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:20px;font-size:11.5px;background:var(--ls-raised);border:1px solid var(--ls-border-soft);color:var(--ls-muted)}
.ls-mode b{color:var(--ls-text);font-weight:600}
.ls-title{width:100%;border:0;background:none;padding:2px 0;font-size:26px;font-weight:700;letter-spacing:-.02em;line-height:1.2;outline:none}
.ls-title::placeholder{color:var(--ls-dim)}
.ls-byline{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:6px 0 18px;color:var(--ls-dim);font-size:12px}
.ls-pill{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:20px;border:1px solid var(--ls-border-soft);background:none;color:var(--ls-muted);font-size:11.5px}
.ls-pill:hover{color:var(--ls-text);border-color:var(--ls-border)}
.ls-pill.you{color:var(--ls-primary)}
.ls-pill.doodle{color:var(--ls-doodle)}
.ls-dot{width:7px;height:7px;border-radius:50%;background:currentColor;display:inline-block}

/* suggestion bar */
.ls-waiting{display:flex;align-items:center;gap:10px;padding:10px 12px;margin:0 0 16px;border-radius:var(--ls-radius);background:var(--ls-doodle-soft);border:1px solid rgba(240,168,104,.35)}
.ls-waiting .ls-doodlemark{color:var(--ls-doodle)}

/* blocks */
.ls-group{margin:22px 0 6px;display:flex;align-items:center;gap:8px}
.ls-group h3{margin:0;font-size:11px;letter-spacing:.09em;text-transform:uppercase;color:var(--ls-dim);font-weight:700}
.ls-group .ls-line{flex:1;height:1px;background:var(--ls-border-soft)}
.ls-seg{display:inline-flex;padding:2px;border-radius:8px;background:var(--ls-raised);border:1px solid var(--ls-border-soft)}
.ls-seg button{border:0;background:none;padding:3px 10px;border-radius:6px;font-size:11.5px;color:var(--ls-muted)}
.ls-seg button.on{background:var(--ls-bg);color:var(--ls-text);box-shadow:0 1px 3px rgba(0,0,0,.25)}
.ls-block{position:relative;margin:0 -10px;padding:8px 10px 10px;border-radius:var(--ls-radius);border:1px solid transparent;transition:background var(--ls-fast),border-color var(--ls-fast)}
.ls-block:hover,.ls-block:focus-within{background:var(--ls-hover)}
.ls-block:focus-within{border-color:var(--ls-border-soft)}
.ls-block.by-doodle::before,.ls-block.by-you::before{content:"";position:absolute;left:0;top:12px;bottom:12px;width:2px;border-radius:2px}
.ls-block.by-doodle::before{background:var(--ls-doodle)}
.ls-block.by-you::before{background:var(--ls-primary);opacity:.5}
.ls-bhead{display:flex;align-items:center;gap:4px;min-height:28px}
.ls-btitle{flex:1;min-width:0;border:0;background:none;font-size:15px;font-weight:650;padding:2px 0;outline:none}
.ls-blabel{flex:1;min-width:0;font-size:13px;font-weight:600;color:var(--ls-muted)}
.ls-btools{display:flex;gap:1px;opacity:0;transition:opacity var(--ls-fast)}
.ls-block:hover .ls-btools,.ls-block:focus-within .ls-btools,.ls-btools.show{opacity:1}
@media (hover:none){.ls-btools{opacity:1}}
.ls-btools .ls-icon{width:26px;height:26px}
.ls-tok{font-family:var(--ls-mono);font-size:10.5px;color:var(--ls-dim);white-space:nowrap}
.ls-hint{color:var(--ls-dim);font-size:12px;margin:0 0 6px}
.ls-text{width:100%;min-height:44px;resize:none;overflow:hidden;border:1px solid transparent;border-radius:var(--ls-radius-sm);background:none;padding:6px 8px;margin:0 -8px;width:calc(100% + 16px);line-height:1.6;outline:none;white-space:pre-wrap}
.ls-text:focus{background:var(--ls-deep);border-color:var(--ls-border)}
.ls-text::placeholder{color:var(--ls-dim)}
.ls-input{width:100%;padding:7px 10px;border-radius:var(--ls-radius-sm);border:1px solid var(--ls-border);background:var(--ls-deep);outline:none}
.ls-input:focus{border-color:var(--ls-primary)}
textarea.ls-input{resize:vertical;min-height:80px;line-height:1.55}
select.ls-input{padding:6px 8px}
.ls-chip{display:inline-flex;align-items:center;gap:5px;margin-top:4px;padding:3px 10px;border-radius:20px;border:1px solid rgba(240,168,104,.35);background:var(--ls-doodle-soft);color:var(--ls-doodle);font-size:11.5px}
.ls-chip:hover{filter:brightness(1.12)}
.ls-chip.quiet{display:none}
.ls-block:hover .ls-chip.quiet,.ls-block:focus-within .ls-chip.quiet{display:inline-flex}
@media (hover:none){.ls-chip.quiet{display:none!important}}
.ls-add{display:flex;align-items:center;gap:6px;width:100%;margin:6px 0;padding:8px 10px;border-radius:var(--ls-radius-sm);border:1px dashed var(--ls-border);background:none;color:var(--ls-muted);font-size:12.5px}
.ls-add:hover{color:var(--ls-primary);border-color:var(--ls-primary)}
.ls-details{margin:4px 0}
.ls-details>summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px;padding:6px 0;color:var(--ls-muted);font-size:12.5px;font-weight:600}
.ls-details>summary::-webkit-details-marker{display:none}
.ls-details>summary::before{content:"›";display:inline-block;transition:transform var(--ls-fast);font-size:15px}
.ls-details[open]>summary::before{transform:rotate(90deg)}

/* in-field suggestion review */
.ls-review{margin:4px -8px 0;border-radius:var(--ls-radius-sm);border:1px solid rgba(240,168,104,.4);background:var(--ls-doodle-soft);overflow:hidden}
.ls-review-strip{display:flex;align-items:center;gap:6px;padding:6px 10px;font-size:11.5px;color:var(--ls-doodle);border-bottom:1px solid rgba(240,168,104,.25)}
.ls-review-body{padding:8px 10px;white-space:pre-wrap;line-height:1.6;font-size:13px;max-height:420px;overflow:auto}
.ls-review-actions{display:flex;gap:6px;flex-wrap:wrap;padding:6px 10px 8px}
.ls-review textarea{width:100%;min-height:120px;border:0;background:var(--ls-deep);padding:8px 10px;line-height:1.6;outline:none;resize:vertical}
ins{text-decoration:none;background:var(--ls-success-soft);color:var(--ls-success);border-radius:3px}
del{background:var(--ls-danger-soft);color:var(--ls-danger);border-radius:3px}
.ls-fold{color:var(--ls-dim);font-style:italic;font-size:11.5px}

/* comments */
.ls-thread{margin:8px 0 2px;border-left:2px solid var(--ls-primary);padding:2px 0 2px 10px}
.ls-thread.resolved{opacity:.55;border-left-color:var(--ls-dim)}
.ls-quote{font-size:12px;color:var(--ls-muted);border-left:2px solid var(--ls-border);padding-left:8px;margin:2px 0 6px;font-style:italic;white-space:pre-wrap;max-height:60px;overflow:hidden}
.ls-cmsg{font-size:12.5px;margin:3px 0}
.ls-cmsg b{font-size:11.5px}
.ls-cmsg.doodle b{color:var(--ls-doodle)}
.ls-cmsg.you b{color:var(--ls-primary)}
.ls-cform{display:flex;gap:6px;margin-top:6px}
.ls-cform input{flex:1}

/* lore */
.ls-entry{border:1px solid var(--ls-border-soft);border-radius:var(--ls-radius);background:var(--ls-raised);margin:8px 0;overflow:hidden}
.ls-entry.disabled{opacity:.6}
.ls-ehead{display:flex;align-items:center;gap:8px;padding:9px 10px;cursor:pointer}
.ls-ehead:hover{background:var(--ls-hover)}
.ls-etitle{flex:1;min-width:0;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ls-ekeys{display:flex;gap:4px;flex-wrap:wrap;padding:0 10px 9px;margin-top:-4px}
.ls-key{font-size:11px;padding:1px 7px;border-radius:10px;background:var(--ls-primary-soft);color:var(--ls-primary)}
.ls-status{font-size:10.5px;padding:1px 7px;border-radius:10px;border:1px solid var(--ls-border);color:var(--ls-muted);white-space:nowrap}
.ls-status.const{border-color:var(--ls-success);color:var(--ls-success)}
.ls-ebody{padding:4px 12px 12px;border-top:1px solid var(--ls-border-soft)}
.ls-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px 10px;margin:8px 0}
.ls-field{display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--ls-muted)}
.ls-check{display:flex;align-items:center;gap:7px;font-size:12.5px;color:var(--ls-text)}
.ls-check input{accent-color:var(--ls-primary);width:15px;height:15px}
.ls-menu{position:absolute;z-index:30;min-width:200px;padding:5px;border-radius:var(--ls-radius);background:var(--ls-raised);border:1px solid var(--ls-border);box-shadow:0 12px 30px rgba(0,0,0,.35)}
.ls-menu button{display:flex;align-items:center;gap:8px;width:100%;padding:7px 9px;border:0;border-radius:var(--ls-radius-sm);background:none;text-align:left;font-size:12.5px}
.ls-menu button:hover{background:var(--ls-hover)}
.ls-menu hr{border:0;border-top:1px solid var(--ls-border-soft);margin:4px}

/* output */
.ls-outline{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 18px}
.ls-oblock{margin:0 0 22px}
.ls-oblock h2{font-size:17px;margin:0 0 6px;display:flex;align-items:center;gap:8px}
.ls-oblock h2 .ls-tok{font-weight:400}
.ls-otext{white-space:pre-wrap;line-height:1.65;font-size:13.5px;padding:12px 14px;border-radius:var(--ls-radius);background:var(--ls-raised);border:1px solid var(--ls-border-soft);overflow-wrap:anywhere}
.ls-otext.mono{font-family:var(--ls-mono);font-size:12.3px}
.ls-empty{color:var(--ls-dim);font-style:italic}
.ls-callout{display:flex;gap:10px;padding:11px 13px;margin:0 0 16px;border-radius:var(--ls-radius);background:var(--ls-primary-soft);font-size:12.5px}
.ls-callout.warn{background:var(--ls-doodle-soft)}

/* doodle */
.ls-dd{display:flex;flex-direction:column;height:100%;min-height:0}
.ls-ddbar{flex:none;display:flex;align-items:center;gap:4px;padding:8px 10px;border-bottom:1px solid var(--ls-border-soft)}
.ls-ddbar select{flex:1;min-width:0}
.ls-ddsub{flex:none;display:flex;gap:6px;flex-wrap:wrap;padding:6px 10px;border-bottom:1px solid var(--ls-border-soft);font-size:11.5px;color:var(--ls-muted);align-items:center}
.ls-thread-list{flex:1;min-height:0;overflow-y:auto;padding:12px 12px 6px;overscroll-behavior:contain}
.ls-msg{margin:0 0 14px;display:flex;gap:8px}
.ls-msg.user{justify-content:flex-end}
.ls-msg.user .ls-bubble{background:var(--ls-primary-soft);border-radius:14px 14px 4px 14px;max-width:85%;padding:8px 12px;white-space:pre-wrap;overflow-wrap:anywhere}
.ls-ddface{width:28px;height:28px;border-radius:50%;flex:none;display:grid;place-items:center;background:var(--ls-doodle-soft);color:var(--ls-doodle)}
.ls-dbody{flex:1;min-width:0}
.ls-dname{font-size:11.5px;font-weight:700;color:var(--ls-doodle);margin-bottom:2px;display:flex;gap:8px;align-items:center}
.ls-dtext p{margin:0 0 6px}
.ls-dtext ul,.ls-dtext ol{margin:2px 0 6px;padding-left:20px}
.ls-dtext code{font-family:var(--ls-mono);font-size:12px;background:var(--ls-raised);padding:1px 4px;border-radius:4px}
.ls-md-h{font-weight:700}
.ls-tools{display:flex;flex-direction:column;gap:3px;margin:6px 0}
.ls-toolev{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--ls-muted)}
.ls-toolev .ls-dot{width:6px;height:6px}
.ls-toolev.done{color:var(--ls-success)}
.ls-toolev.proposed{color:var(--ls-doodle)}
.ls-toolev.denied,.ls-toolev.error{color:var(--ls-danger)}
.ls-toolev span{color:var(--ls-text)}
.ls-reason{font-size:12px;color:var(--ls-dim);margin:4px 0}
.ls-reason pre{white-space:pre-wrap;font-family:inherit;margin:4px 0 0;max-height:220px;overflow:auto}
.ls-err{color:var(--ls-danger);font-size:12px;margin-top:4px}
.ls-typing{display:inline-flex;gap:3px;padding:4px 0}
.ls-typing i{width:6px;height:6px;border-radius:50%;background:var(--ls-doodle);animation:ls-bounce 1s infinite}
.ls-typing i:nth-child(2){animation-delay:.15s}.ls-typing i:nth-child(3){animation-delay:.3s}
@keyframes ls-bounce{0%,80%,100%{opacity:.3;transform:translateY(0)}40%{opacity:1;transform:translateY(-3px)}}
.ls-card{border:1px solid var(--ls-border);border-radius:var(--ls-radius);background:var(--ls-raised);padding:10px 12px;margin:6px 0}
.ls-card h4{margin:0 0 4px;font-size:12.5px}
.ls-opts{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
.ls-opt{padding:5px 11px;border-radius:20px;border:1px solid var(--ls-border);background:none;font-size:12.5px}
.ls-opt.on{background:var(--ls-primary);border-color:var(--ls-primary);color:var(--ls-on-primary)}
.ls-atts{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px}
.ls-att{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;padding:2px 8px;border-radius:12px;background:var(--ls-raised);border:1px solid var(--ls-border-soft);max-width:220px}
.ls-att span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ls-att img{width:18px;height:18px;border-radius:4px;object-fit:cover}
.ls-composer{flex:none;border-top:1px solid var(--ls-border-soft);padding:8px 10px 10px;background:var(--ls-bg)}
.ls-cbox{display:flex;align-items:flex-end;gap:6px;border:1px solid var(--ls-border);border-radius:14px;background:var(--ls-deep);padding:6px 6px 6px 10px}
.ls-cbox:focus-within{border-color:var(--ls-primary)}
.ls-cbox textarea{flex:1;border:0;background:none;outline:none;resize:none;max-height:220px;min-height:22px;line-height:1.5;padding:3px 0}
.ls-send{width:32px;height:32px;border-radius:50%;border:0;background:var(--ls-primary);color:var(--ls-on-primary);display:grid;place-items:center;flex:none}
.ls-send:disabled{opacity:.4}
.ls-send.stop{background:var(--ls-danger);color:#fff}
.ls-ddempty{text-align:center;color:var(--ls-muted);padding:30px 14px}
.ls-ddempty .ls-ddface{width:56px;height:56px;margin:0 auto 10px}
.ls-ddempty .ls-ddface svg{width:30px;height:30px}
.ls-suggests{display:flex;flex-direction:column;gap:6px;margin-top:14px;align-items:center}
.ls-usage{font-family:var(--ls-mono);font-size:10px;color:var(--ls-dim)}

/* history */
.ls-hfilters{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.ls-hday{margin:18px 0 6px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--ls-dim);font-weight:700}
.ls-hrow{border-radius:var(--ls-radius-sm);padding:7px 8px;margin:0 -8px}
.ls-hrow:hover{background:var(--ls-hover)}
.ls-hrow.reverted .ls-hlabel{text-decoration:line-through;color:var(--ls-dim)}
.ls-hmain{display:flex;align-items:center;gap:8px;cursor:pointer}
.ls-hwho{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;flex:none;font-size:10px;font-weight:700}
.ls-hwho.you{background:var(--ls-primary-soft);color:var(--ls-primary)}
.ls-hwho.doodle{background:var(--ls-doodle-soft);color:var(--ls-doodle)}
.ls-hwho.system{background:var(--ls-raised);color:var(--ls-muted)}
.ls-hlabel{flex:1;min-width:0;font-size:12.5px}
.ls-htime{font-size:11px;color:var(--ls-dim);white-space:nowrap}
.ls-hdiff{margin:6px 0 2px 30px;padding:8px 10px;border-radius:var(--ls-radius-sm);background:var(--ls-deep);white-space:pre-wrap;font-size:12.3px;line-height:1.55;max-height:340px;overflow:auto}
.ls-seen{display:flex;align-items:center;gap:8px;margin:8px 0;color:var(--ls-doodle);font-size:11px}
.ls-seen::before,.ls-seen::after{content:"";flex:1;height:1px;background:rgba(240,168,104,.4)}

/* overlays */
.ls-overlay{position:absolute;inset:0;z-index:40;background:var(--ls-bg);display:flex;flex-direction:column}
.ls-ohead{flex:none;display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--ls-border)}
.ls-ohead h2{margin:0;font-size:15px;flex:1}
.ls-obody{flex:1;min-height:0;overflow-y:auto;padding:14px}
.ls-obody .ls-inner{max-width:760px;margin:0 auto}
.ls-ofoot{flex:none;display:flex;gap:8px;justify-content:flex-end;padding:10px 12px;border-top:1px solid var(--ls-border)}
.ls-set{margin:0 0 22px}
.ls-set>h3{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--ls-dim);margin:0 0 8px}
.ls-set .ls-field{margin-bottom:10px}
.ls-sub{color:var(--ls-dim);font-size:11.5px}
.ls-picker{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px;margin-top:12px}
.ls-pick{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 6px;border-radius:var(--ls-radius);border:1px solid var(--ls-border-soft);background:var(--ls-raised);text-align:center;font-size:12px}
.ls-pick:hover{border-color:var(--ls-primary)}
.ls-pick.on{border-color:var(--ls-primary);background:var(--ls-primary-soft)}
.ls-pick img,.ls-pick .ls-noimg{width:64px;height:64px;border-radius:12px;object-fit:cover;background:var(--ls-deep)}
.ls-list{display:flex;flex-direction:column;gap:4px}
.ls-litem{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:var(--ls-radius-sm);border:1px solid var(--ls-border-soft);background:var(--ls-raised);text-align:left;width:100%}
.ls-litem:hover{border-color:var(--ls-border)}
.ls-litem.on{border-color:var(--ls-primary)}
.ls-litem .ls-lmain{flex:1;min-width:0}
.ls-litem .ls-lname{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ls-afield{border:1px solid var(--ls-border-soft);border-radius:var(--ls-radius-sm);margin:6px 0;overflow:hidden}
.ls-afield>summary{display:flex;align-items:center;gap:8px;padding:8px 10px;cursor:pointer;list-style:none}
.ls-afield>summary::-webkit-details-marker{display:none}
.ls-afield .ls-hdiff{margin:0;border-radius:0}
.ls-tag{font-size:10.5px;padding:1px 7px;border-radius:10px;background:var(--ls-raised);border:1px solid var(--ls-border);color:var(--ls-muted)}
.ls-tag.new{color:var(--ls-success);border-color:var(--ls-success)}
.ls-tag.chg{color:var(--ls-doodle);border-color:var(--ls-doodle)}
.ls-tag.warn{color:var(--ls-danger);border-color:var(--ls-danger)}
.ls-pre{white-space:pre-wrap;font-family:var(--ls-mono);font-size:12px;line-height:1.55;background:var(--ls-deep);padding:12px;border-radius:var(--ls-radius-sm)}

.ls-toast{position:absolute;left:50%;bottom:18px;transform:translateX(-50%) translateY(10px);z-index:60;max-width:calc(100% - 24px);padding:9px 14px;border-radius:12px;background:var(--ls-raised);border:1px solid var(--ls-border);box-shadow:0 10px 30px rgba(0,0,0,.35);font-size:12.5px;opacity:0;pointer-events:none;transition:opacity .18s,transform .18s}
.ls-toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
.ls-toast.bad{border-color:var(--ls-danger)}

@container (max-width:420px){
  .ls-title{font-size:22px}
  .ls-projsub{display:none}
  .ls-tab{padding:8px 8px 9px}
  .ls-tab .ls-tablabel{display:none}
  .ls-tab.on .ls-tablabel{display:inline}
}
`
