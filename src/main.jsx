import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { analyze, fields, samples } from './engine.js';
import { Icon } from './icons.jsx';
import { MessageAssistant } from './MessageAssistant.jsx';
import { InboxView, DashboardView, ClientsView } from './ProductViews.jsx';
import { projectStatuses, addVersion, replyDraft, groundedBrief, refineReply } from './productivity.js';
import { initial, fresh, storageKey, briefMarkdown, questionsMessage, gmailCompose, titleFor, emailText, importedMessage } from './workspace.js';
import './style.css';

const tabs = [['Review','layers'],['Brief','doc'],['Checklist','list'],['Questions','chat'],['Ask','chat']];
const nav = [['dashboard','Dashboard','grid'],['workspace','Request workspace','layers'],['inbox','Message inbox','inbox'],['clients','Client profiles','people'],['saved','Saved briefs','folder'],['integrations','Integrations','plug']];
const uid = () => globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2);
function Button({icon, children, kind='secondary', ...props}) {
  return <button className={'btn '+kind} {...props}>{icon && <Icon name={icon} size={16}/>} {children}</button>;
}
function Modal({title, description, onClose, children}) {
  const ref = useRef(null);
  useEffect(() => { const dialog = ref.current; dialog.showModal(); return () => dialog.close(); }, []);
  return <dialog ref={ref} onCancel={onClose} className="dialog">
    <div className="dialoghead"><div><h2>{title}</h2><p>{description}</p></div><button className="bare" aria-label="Close dialog" onClick={onClose}><Icon name="close"/></button></div>
    {children}
  </dialog>;
}
function SourceText({result, selected}) {
  const ref = useRef(null);
  const parts = useMemo(() => {
    const text = result.originalText;
    const spans = result.items.filter(i => i.quote && text.includes(i.quote)).map(i => ({...i, start: text.indexOf(i.quote)}));
    const points = [...new Set([0,text.length,...spans.flatMap(i => [i.start,i.start+i.quote.length])])].sort((a,b) => a-b);
    return points.slice(0,-1).map((start,n) => {
      const end = points[n+1];
      const covers = spans.filter(i => i.start <= start && i.start+i.quote.length >= end);
      const active = covers.find(i => i.id === selected);
      return {start, text:text.slice(start,end), item:active || covers.find(i => i.status === 'Unclear') || covers[0], active:!!active};
    });
  }, [result,selected]);
  useEffect(() => { if (selected) ref.current?.scrollIntoView({block:'nearest',behavior:'smooth'}); }, [selected]);
  return <div className="source-text">{parts.map(p => p.item ? <mark key={p.start} ref={p.active ? ref : null} className={p.item.status.toLowerCase()+(p.active?' active':'')}>{p.text}</mark> : <React.Fragment key={p.start}>{p.text}</React.Fragment>)}</div>;
}
function Preloader() {
  const [phase,setPhase] = useState('show');
  const logoRef = useRef(null);
  const cutoutOuterRef = useRef(null);
  useEffect(() => {
    if (window.innerWidth <= 800) { setPhase('done'); return; }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const reveal = setTimeout(() => setPhase('reveal'), reduced?72:570);
    const done = setTimeout(() => setPhase('done'), reduced?252:3100);
    return () => { clearTimeout(reveal); clearTimeout(done); };
  }, []);
  useEffect(() => {
    if (window.innerWidth <= 800) return;
    const alignCutout = () => {
      const logo = logoRef.current?.getBoundingClientRect();
      const outer = cutoutOuterRef.current;
      if (!logo || !outer) return;
      const x = (logo.left+logo.width/2)/window.innerWidth*100+2.5;
      const y = (logo.top+logo.height/2)/window.innerHeight*100;
      outer.setAttribute('transform',`translate(${x} ${y})`);
    };
    alignCutout();
    window.addEventListener('resize',alignCutout);
    return () => window.removeEventListener('resize',alignCutout);
  }, []);
  if (phase==='done') return null;
  return <div className={'preloader '+(phase==='reveal'?'reveal':'')} aria-label="Loading BriefReady">
    <svg className="preloader-mask" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs><mask id="briefready-logo-cutout" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
        <rect width="100" height="100" fill="#fff"/>
        <g ref={cutoutOuterRef} transform="translate(50 50)">
          <g className="preloader-cutout" fill="#000">
            <rect x="-3" y="-4" width="6" height="8" rx="1"/>
          </g>
        </g>
      </mask></defs>
      <rect width="100" height="100" fill="#0a0a0a" mask="url(#briefready-logo-cutout)"/>
    </svg>
    <div className="preloader-brand"><span ref={logoRef} className="preloader-logo"><Icon name="brand" size={40}/></span><strong>BriefReady<span>.</span></strong></div>
  </div>;
}
function App() {
  const [state,setState] = useState(initial);
  const [theme,setTheme] = useState(() => {
    try {
      const stored=localStorage.getItem('briefready.theme');
      return stored==='light'||stored==='dark'?stored:'dark';
    }
    catch { return 'dark'; }
  });
  const [page,setPage] = useState('workspace');
  const [mobileMenu,setMobileMenu] = useState(false);
  const [tab,setTab] = useState(0);
  const [filter,setFilter] = useState('All');
  const [selected,setSelected] = useState(null);
  const [editing,setEditing] = useState(false);
  const [toast,setToast] = useState('');
  const [modal,setModal] = useState('');
  const [mail,setMail] = useState({to:'',subject:'',body:''});
  const [mailSource,setMailSource] = useState('');
  const [aiSuggestion,setAiSuggestion] = useState(null);
  const [aiBusy,setAiBusy] = useState(false);
  const [aiError,setAiError] = useState('');
  const [restoreVersion,setRestoreVersion] = useState(null);
  const [search,setSearch] = useState('');
  const [messageId,setMessageId] = useState(null);
  const [inboxSearch,setInboxSearch] = useState('');
  const [savedOK,setSavedOK] = useState(true);
  const {input,result,title,saved=[],inbox=[],versions={}} = state;
  const words = input.trim() ? input.trim().split(/\s+/).length : 0;
  const dirty = input !== result.originalText;
  useEffect(() => {
    try { localStorage.setItem(storageKey,JSON.stringify(state)); setSavedOK(true); }
    catch { setSavedOK(false); }
  }, [state]);
  useEffect(() => {
    document.documentElement.dataset.theme=theme;
    try { localStorage.setItem('briefready.theme',theme); } catch {}
  }, [theme]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''),3000); return () => clearTimeout(t); }, [toast]);
  const changeResult = fn => setState(s => ({...s,result:fn(s.result)}));
  const snapshot = s => ({id:s.activeId || uid(), title:titleFor(s), input:s.input, result:s.result, client:s.client || '',status:s.status || 'Draft',messageRef:s.messageRef || '',updatedAt:new Date().toISOString()});
  function saveBrief() {
    if (!input.trim()) { setToast('Add a request before saving.'); return; }
    setState(s => {
      const snap = snapshot(s);
      return {...s,activeId:snap.id,title:snap.title,saved:[snap,...s.saved.filter(x => x.id !== snap.id)],versions:addVersion(s.versions || {},snap)};
    });
    setToast('Brief saved');
  }
  function switchWork(next) {
    setState(s => {
      const snap = s.input.trim() ? snapshot(s) : null;
      const list = snap ? [snap,...s.saved.filter(x => x.id !== snap.id)] : s.saved;
      return {...next,saved:list,inbox:s.inbox || [],versions:snap?addVersion(s.versions || {},snap):(s.versions || {})};
    });
    setPage('workspace'); setTab(0); setSelected(null); setFilter('All');
  }
  function newRequest() { switchWork(fresh()); setEditing(true); }
  function loadSample(sample) { switchWork(fresh(sample.text)); setEditing(false); setToast('Sample loaded'); }
  async function importRequest(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2*1024*1024) { setToast('Choose a file smaller than 2 MB.'); return; }
    try {
      const text = emailText(await file.text(), /\.eml$/i.test(file.name));
      if (!text.trim()) throw new Error('The file is empty.');
      setState(s => ({...s,input:text})); setToast('File imported. Review the text and analyze.');
    } catch (error) { setToast(error.message || 'Could not read this file.'); }
  }
  async function importInbox(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const messages = [];
    let failed = 0;
    for (const file of files) {
      try {
        if (file.size > 2*1024*1024 || !/\.eml$/i.test(file.name)) throw new Error();
        messages.push(importedMessage(await file.text(),file.name,uid()));
      } catch { failed++; }
    }
    if (messages.length) setState(s => ({...s,inbox:[...messages,...(s.inbox || [])]}));
    setToast(messages.length+' message(s) imported'+(failed?' · '+failed+' could not be read':''));
  }
  function selectMessage(id) {
    setMessageId(id);
    setState(s => ({...s,inbox:(s.inbox || []).map(m => m.id===id?{...m,read:true}:m)}));
  }
  function briefMessage(message) {
    const existing = saved.find(b => b.messageRef===message.id);
    if (existing) { openSaved(existing); return; }
    switchWork({...fresh(message.body),title:message.subject,client:message.from,messageRef:message.id});
    setEditing(false); setToast('Message opened as a brief');
  }
  function analyzeRequest() {
    if (words < 5) return;
    setState(s => ({...s,result:analyze(s.input)}));
    setEditing(false); setSelected(null); setTab(0); setFilter('All'); setToast('Request analyzed');
  }
  function requestAnalysis() {
    const baseline = analyze(result.originalText);
    const edited = JSON.stringify([result.brief,result.checklist,result.questions]) !== JSON.stringify([baseline.brief,baseline.checklist,baseline.questions]);
    if (result.originalText && edited) setModal('reanalyze');
    else analyzeRequest();
  }
  function tabKeys(e) {
    const next = e.key === 'ArrowRight' ? (tab+1)%tabs.length : e.key === 'ArrowLeft' ? (tab+tabs.length-1)%tabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length-1 : null;
    if (next === null) return;
    e.preventDefault(); setTab(next); document.getElementById('tab-'+next)?.focus();
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); setToast('Copied to clipboard'); }
    catch { setToast('Clipboard unavailable. Try downloading the brief.'); }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([briefMarkdown(result,titleFor(state))],{type:'text/markdown'}));
    const a = document.createElement('a'); a.href=url; a.download=titleFor(state).replace(/[^a-z0-9]+/gi,'-').toLowerCase()+'.md'; a.click();
    setTimeout(() => URL.revokeObjectURL(url),1000); setToast('Brief downloaded');
  }
  const included = result.questions.filter(q => q.included !== false);
  const message = questionsMessage(included);
  const validSuggestions = !aiSuggestion || Object.values(aiSuggestion).every(v => v==='To be confirmed' || (v.trim() && result.originalText.includes(v)));
  function prepareMail() {
    setMailSource(result.originalText); setAiError('');
    setMail({to:'',subject:'Project follow-up — '+titleFor(state),body:message}); setModal('mail');
  }
  function draftMessage(m) { setMailSource(m.body); setAiError(''); setMail(replyDraft(m)); setModal('mail'); }
  async function runModel(task) {
    if (!globalThis.LanguageModel?.create) { setAiError('On-device AI is unavailable in this browser.'); return; }
    setAiBusy(true); setAiError('');
    let model;
    try { model=await globalThis.LanguageModel.create(); await task(model); }
    catch { setAiError('The browser model could not complete this request. Please try again.'); }
    finally { model?.destroy(); setAiBusy(false); }
  }
  function showAiBrief() { setAiSuggestion(null); setAiError(''); setModal('ai-brief'); }
  function restore(snap) {
    setState(s => {
      const current = snapshot(s);
      return {...s,input:snap.input,result:snap.result,title:snap.title,client:snap.client,status:snap.status,messageRef:snap.messageRef,activeId:snap.id,
        versions:addVersion(s.versions || {},current)};
    });
    setModal(''); setTab(0); setToast('Version restored. Save brief to update the library.');
  }
  function openGmail(e) {
    e.preventDefault();
    window.open(gmailCompose(mail),'_blank','noopener,noreferrer');
    setModal(''); setToast('Gmail composer opened');
  }
  function openSaved(item) {
    if (item.id === state.activeId) { setPage('workspace'); return; }
    switchWork({input:item.input,result:item.result,title:item.title,activeId:item.id,client:item.client || '',status:item.status || 'Draft',messageRef:item.messageRef || ''}); setEditing(false);
  }
  const counts = Object.fromEntries(['Confirmed','Unclear','Missing'].map(s => [s,result.items.filter(i => i.status === s).length]));
  return <><Preloader/><div className="shell">
    <aside className="sidebar">
      <div className="sidebar-top"><div className="brand"><span className="brand-icon"><Icon name="brand" size={23}/></span><div>BriefReady<span className="brand-period">.</span></div></div>
        <button className={'mobile-menu-toggle '+(mobileMenu?'open':'')} type="button" aria-label={mobileMenu?'Close workspace menu':'Open workspace menu'} aria-expanded={mobileMenu} onClick={() => setMobileMenu(!mobileMenu)}><span/><span/><span/></button></div>
      <div className="nav-label">WORKSPACE</div>
      <nav className={mobileMenu?'menu-open':''} aria-label="Workspace navigation">{nav.map(([key,label,icon]) => <button key={key} className={'nav-link '+(page===key?'current':'')} onClick={() => {setPage(key);setMobileMenu(false);}}><Icon name={icon}/><span>{label}</span>{key==='saved' && saved.length>0 && <b>{saved.length}</b>}{key==='inbox' && inbox.some(m => !m.read) && <b>{inbox.filter(m => !m.read).length}</b>}</button>)}</nav>
      <div className="side-bottom"><span className="local-icon"><Icon name="lock" size={17}/></span><div><strong>Local workspace</strong><small>Stored in this browser</small></div></div>
    </aside>
    <div className="main-area">
      <header className="toolbar"><div className="crumb">Workspace <span>/</span> <strong>{nav.find(n => n[0]===page)?.[1]}</strong></div>
        <div className="toolbar-actions"><button className="theme-toggle" type="button" aria-label={'Switch to '+(theme==='dark'?'light':'dark')+' theme'} onClick={()=>setTheme(theme==='dark'?'light':'dark')}><Icon name={theme==='dark'?'sun':'moon'} size={15}/><span>{theme==='dark'?'Light':'Dark'}</span></button>
          <div className="save-status"><i/> {savedOK?'Autosaved locally':'Storage unavailable'}</div></div></header>
      <main className="content">
        {page==='workspace' && <>
          <div className="pagehead"><div><div className="overline">PROJECT INTAKE</div><h1>Request workspace</h1><p>Review the source, resolve gaps, and prepare a client-ready brief.</p></div>
            <div className="head-actions"><Button icon="plus" onClick={newRequest}>New request</Button><Button icon="check" kind="primary" onClick={saveBrief}>Save brief</Button></div></div>
          <div className="project-line"><label htmlFor="project-title">Project name</label><input id="project-title" value={title} placeholder={titleFor(state)} onChange={e => setState(s => ({...s,title:e.target.value}))}/><span className="project-tag">{state.status || 'Draft'}</span></div>
          <div className="project-details"><label>Client<input value={state.client || ''} placeholder="Client name or email" onChange={e => setState(s => ({...s,client:e.target.value}))}/></label>
            <label>Status<select value={state.status || 'Draft'} onChange={e => setState(s => ({...s,status:e.target.value}))}>{projectStatuses.map(s => <option key={s}>{s}</option>)}</select></label>
            <Button icon="doc" disabled={!state.activeId || !(versions[state.activeId]?.length)} onClick={() => setModal('history')}>Version history</Button></div>
          <div className="workspace-grid">
            <section className="surface source-card">
              <div className="surface-head"><div><h2>Source request</h2><p>Original client message</p></div>
                <button className="bare" aria-label={editing?'Close editor':'Edit source request'} title={editing?'Close editor':'Edit source request'} onClick={() => setEditing(!editing)}><Icon name={editing?'close':'edit'} size={17}/></button></div>
              {editing ? <div className="editor"><label htmlFor="source-input">Request text</label><textarea id="source-input" value={input} onChange={e => setState(s => ({...s,input:e.target.value}))} placeholder="Paste a client email or message…"/>
                <div className="editor-meta">{words} words · Stored locally</div>
                <label className="file-import">Import .eml or .txt<input type="file" accept=".eml,.txt,message/rfc822,text/plain" onChange={importRequest}/></label>
                <Button kind="primary" icon="arrow" disabled={words<5} onClick={requestAnalysis}>Analyze request</Button>
                {words<5 && <small>Enter at least five words to analyze.</small>}</div> :
                <><div className="source-content">{result.originalText ? <SourceText result={result} selected={selected}/> : <p className="empty">No request yet.</p>}</div>
                {dirty && <div className="warning">Source changed. Analyze to refresh the review.</div>}
                <div className="source-legend"><span><i className="dot confirmed"/>Confirmed</span><span><i className="dot unclear"/>Unclear</span></div>
                <div className="source-actions"><Button icon="edit" onClick={() => setEditing(true)}>Edit request</Button></div></>}
              <div className="sample-section"><div className="mini-title">Example requests</div><p>Load a sample into the workspace.</p><div className="sample-list">{samples.map(s => <button key={s.name} onClick={() => loadSample(s)}><span>{s.name}</span><Icon name="arrow" size={15}/></button>)}</div></div>
              <div className="privacy"><Icon name="lock" size={15}/> Text stays in this browser until you share it.</div>
            </section>
            <section className="surface output-card">
              <div className="surface-head"><div><h2>Analysis workspace</h2><p>Source-grounded review and outputs</p></div><span className="count-label">{result.items.length} items</span></div>
              <div className="tabs" role="tablist" aria-label="Analysis outputs" onKeyDown={tabKeys}>{tabs.map(([name,icon],i) => <button id={'tab-'+i} key={name} role="tab" tabIndex={tab===i?0:-1} aria-selected={tab===i} aria-controls="output" className={(tab===i?'active ': '')+(name==='Ask'?'ask-tab':'')} onClick={() => setTab(i)}><Icon name={icon} size={16}/>{name}</button>)}</div>
              <div id="output" role="tabpanel" aria-labelledby={'tab-'+tab} className="output-body">
                {tab===0 && <>
                  <div className="review-intro"><h3>Requirement review</h3><p>Select a quoted item to locate it in the source.</p></div>
                  <div className="filters">{['All','Confirmed','Unclear','Missing'].map(s => <button key={s} className={filter===s?'chosen':''} onClick={() => setFilter(s)}>{s} <span>{s==='All'?result.items.length:counts[s]}</span></button>)}</div>
                  <div className="review-list">{result.items.filter(i => filter==='All'||i.status===filter).map(i => <button disabled={!i.quote} key={i.id} className={'review-row '+(selected===i.id?'selected':'')} onClick={() => setSelected(i.id)}>
                    <span className="rowhead"><strong>{i.category}</strong><span className={'status '+i.status.toLowerCase()}>{i.status}</span></span>
                    <span className="rowquote">{i.quote?'“'+i.quote+'”':'Not stated'}</span><span className="rownote">{i.note}</span>
                  </button>)}</div>
                </>}
                {tab===1 && <>
                  <div className="output-head"><div><h3>Draft brief</h3><p>Edit the fields before sharing.</p></div><div className="inline-actions"><button className="btn ai-button" onClick={showAiBrief}><Icon name="sparkle" size={16}/> AI suggestions</button><Button icon="copy" onClick={() => copy(briefMarkdown(result,titleFor(state)))}>Copy</Button><button className="bare" title="Download Markdown" aria-label="Download Markdown" onClick={download}><Icon name="download"/></button></div></div>
                  <div className="field-list">{fields.map(([key,label]) => <label key={key}>{label}<textarea rows={2} value={result.brief[key]||''} onChange={e => changeResult(r => ({...r,brief:{...r.brief,[key]:e.target.value}}))}/></label>)}</div>
                </>}
                {tab===2 && <>
                  <div className="output-head"><div><h3>Deliverables checklist</h3><p>{result.checklist.filter(c => c.checked).length} of {result.checklist.length} complete</p></div><Button icon="plus" onClick={() => changeResult(r => ({...r,checklist:[...r.checklist,{id:uid(),text:'New deliverable',checked:false,confirmed:false}]}))}>Add item</Button></div>
                  <div className="check-list">{result.checklist.map((c,n) => <div className="check-row" key={c.id}><input type="checkbox" aria-label={'Complete '+c.text} checked={c.checked} onChange={e => changeResult(r => ({...r,checklist:r.checklist.map((x,i) => i===n?{...x,checked:e.target.checked}:x)}))}/>
                    <input aria-label="Deliverable text" value={c.text} onChange={e => changeResult(r => ({...r,checklist:r.checklist.map((x,i) => i===n?{...x,text:e.target.value}:x)}))}/><button className="bare" aria-label="Delete deliverable" onClick={() => changeResult(r => ({...r,checklist:r.checklist.filter((_,i) => i!==n)}))}><Icon name="trash" size={16}/></button></div>)}</div>
                </>}
                {tab===3 && <>
                  <div className="output-head"><div><h3>Client questions</h3><p>Edit or exclude questions before sharing.</p></div></div>
                  {['High','Medium','Low'].map(p => <div className="question-group" key={p}>{result.questions.some(q => q.priority===p) && <h4>{p} priority</h4>}
                    {result.questions.map((q,n) => q.priority===p && <div className="question-row" key={n}><input type="checkbox" aria-label="Include question" checked={q.included!==false} onChange={e => changeResult(r => ({...r,questions:r.questions.map((x,i) => i===n?{...x,included:e.target.checked}:x)}))}/>
                      <textarea aria-label="Question text" rows={2} value={q.question} onChange={e => changeResult(r => ({...r,questions:r.questions.map((x,i) => i===n?{...x,question:e.target.value}:x)}))}/></div>)}</div>)}
                  <div className="share-actions"><Button icon="copy" onClick={() => copy(message)}>Copy message</Button><Button icon="mail" kind="primary" onClick={prepareMail}>Open in Gmail</Button></div>
                </>}
                {tab===4 && <MessageAssistant key={result.originalText} text={result.originalText}/>}
              </div>
            </section>
          </div>
          <div className="footnote"><Icon name="info" size={16}/> Automated extraction is a drafting aid. Review all outputs before sharing.</div>
        </>}
        {page==='dashboard' && <DashboardView saved={saved} inbox={inbox} onOpen={openSaved} onInbox={() => setPage('inbox')} onNew={newRequest}/>}
        {page==='clients' && <ClientsView inbox={inbox} saved={saved} onBrief={openSaved} onThread={m => {selectMessage(m.id);setPage('inbox');}}/>}
        {page==='inbox' && <InboxView inbox={inbox} selectedId={messageId} onSelect={t => {
          setMessageId(t.latest.id);
          const ids = new Set(t.messages.map(m => m.id));
          setState(s => ({...s,inbox:s.inbox.map(m => ids.has(m.id)?{...m,read:true}:m)}));
        }} onBrief={briefMessage} onReply={draftMessage} onImport={importInbox} onConnection={() => setModal('connection')}
          onStatus={(id,status) => setState(s => ({...s,inbox:s.inbox.map(m => m.id===id?{...m,status}:m)}))}/>}
        {page==='saved' && <>
          <div className="pagehead"><div><div className="overline">LIBRARY</div><h1>Saved briefs</h1><p>Reopen project snapshots stored in this browser.</p></div><Button kind="primary" icon="plus" onClick={newRequest}>New request</Button></div>
          <div className="surface library"><div className="surface-head"><h2>Brief library</h2><span className="count-label">{saved.length} briefs</span></div>
            <div className="library-body"><input className="search" type="search" placeholder="Search saved briefs" aria-label="Search saved briefs" value={search} onChange={e => setSearch(e.target.value)}/>
              {saved.filter(s => s.title.toLowerCase().includes(search.toLowerCase())).map(s => <div className="library-row" key={s.id}><div><strong>{s.title}</strong><small>Saved {new Date(s.updatedAt).toLocaleDateString()}</small></div><Button icon="arrow" onClick={() => openSaved(s)}>Open</Button><button className="bare" aria-label={'Remove '+s.title} onClick={() => {setState(x => ({...x,saved:x.saved.filter(y => y.id!==s.id),activeId:x.activeId===s.id?undefined:x.activeId}));setToast('Brief removed from library');}}><Icon name="trash" size={16}/></button></div>)}
              {!saved.length && <p className="empty">No saved briefs yet. Use Save brief in the request workspace to add one.</p>}
              {!!saved.length && !saved.some(s => s.title.toLowerCase().includes(search.toLowerCase())) && <p className="empty">No matching briefs.</p>}
            </div></div>
        </>}
        {page==='integrations' && <>
          <div className="pagehead"><div><div className="overline">WORKSPACE</div><h1>Integrations</h1><p>Share reviewed client questions through your email workflow.</p></div></div>
          <div className="surface integration"><div className="integration-icon"><Icon name="mail" size={25}/></div><div><h2>Gmail composer</h2><p>Open an editable draft in Gmail with your client questions. You choose the recipient and send it from Gmail.</p><small>No inbox access or account connection required.</small></div><Button icon="external" onClick={prepareMail}>Open composer</Button></div>
          <div className="surface integration integration-extra"><div className="integration-icon"><Icon name="inbox" size={25}/></div><div><h2>Gmail inbox</h2><p>Live receiving is unavailable in this build.</p><small>Connection status · Not connected</small></div><Button onClick={() => setModal('connection')}>Connection details</Button></div>
        </>}
      </main>
    </div>
    {modal==='history' && <Modal title="Version history" description="Saved snapshots for this brief. Restoring a version keeps the current workspace as a snapshot." onClose={() => setModal('')}>
      <div className="version-list">{(versions[state.activeId] || []).map((v,i) => <div className="library-row" key={v.updatedAt+'-'+i}>
        <div><strong>{v.title}</strong><small>{new Date(v.updatedAt).toLocaleString()} · {v.status || 'Draft'}</small></div>
        <Button onClick={() => {setRestoreVersion(v);setModal('restore');}}>Restore</Button></div>)}</div>
    </Modal>}
    {modal==='restore' && restoreVersion && <Modal title="Restore this version?" description="The selected snapshot will replace the current workspace. Your current version will be kept in history." onClose={() => setModal('history')}>
      <div className="modal-actions"><Button onClick={() => setModal('history')}>Cancel</Button><Button kind="primary" onClick={() => restore(restoreVersion)}>Restore version</Button></div>
    </Modal>}
    {modal==='ai-brief' && <Modal title="AI brief suggestions" description="Generate source-quoted suggestions using your browser’s on-device model. The browser may download a model." onClose={() => setModal('')}>
      {!aiSuggestion && <div className="modal-actions"><Button kind="ai-button" icon="sparkle" disabled={aiBusy || !result.originalText} onClick={() => runModel(async model => setAiSuggestion(await groundedBrief(model,result.originalText)))}>{aiBusy?'Generating…':'Generate suggestions'}</Button></div>}
      {aiSuggestion && <><div className="field-list ai-preview">{fields.map(([key,label]) => <label key={key}>{label}<textarea rows={2} value={aiSuggestion[key]} onChange={e => setAiSuggestion(s => ({...s,[key]:e.target.value}))}/></label>)}</div>
        <p className="assistant-note">{validSuggestions?'Review each suggestion before applying. Unresolved fields keep their existing values.':'Each suggestion must be an exact quote from the source or To be confirmed.'}</p>
        <div className="modal-actions"><Button onClick={() => setModal('')}>Cancel</Button><Button kind="primary" disabled={!validSuggestions} onClick={() => {
          changeResult(r => ({...r,brief:{...r.brief,...Object.fromEntries(Object.entries(aiSuggestion).filter(([,v]) => v==='To be confirmed' || (v.trim() && r.originalText.includes(v))).filter(([,v]) => v!=='To be confirmed'))}}));
          setModal('');setToast('Suggestions applied');
        }}>Apply quoted fields</Button></div></>}
      {aiError && <p className="assistant-note" role="status">{aiError}</p>}
    </Modal>}
    {modal==='connection' && <Modal title="Gmail connection" description="Live Gmail synchronization is not available in this version of BriefReady." onClose={() => setModal('')}>
      <div className="connection-state"><span className="connection-dot"/> Not connected</div>
      <p className="connection-copy">The inbox currently displays locally imported messages. Opening a Gmail draft does not connect your inbox or receive new mail.</p>
      <div className="modal-actions"><Button onClick={() => setModal('')}>Close</Button></div>
    </Modal>}
    {modal==='reanalyze' && <Modal title="Analyze the updated request?" description="This replaces the current analysis and its edited outputs. Save a brief first if you want to keep a snapshot." onClose={() => setModal('')}><div className="modal-actions"><Button onClick={() => setModal('')}>Cancel</Button><Button kind="primary" onClick={() => {setModal('');analyzeRequest();}}>Analyze request</Button></div></Modal>}
    {modal==='mail' && <Modal title="Prepare Gmail draft" description="Review the message before opening Gmail. Opening the composer shares this draft with Google." onClose={() => setModal('')}>
      <form onSubmit={openGmail} className="mail-form"><label>Recipient <span>(optional)</span><input type="email" value={mail.to} placeholder="client@example.com" onChange={e => setMail({...mail,to:e.target.value})}/></label>
        <label>Subject<input required value={mail.subject} onChange={e => setMail({...mail,subject:e.target.value})}/></label>
        <label>Message<textarea required rows={10} value={mail.body} onChange={e => setMail({...mail,body:e.target.value})}/></label>
        {globalThis.LanguageModel?.create && <button className="btn ai-button" type="button" disabled={aiBusy} onClick={() => runModel(async model => {
          const body = await refineReply(model,mailSource,mail.body); setMail(m => ({...m,body}));
        })}><Icon name="sparkle" size={16}/>{aiBusy?'Refining…':'Refine with on-device AI'}</button>}
        {globalThis.LanguageModel?.create && <p className="assistant-note">The browser may download a model. Review the result before opening Gmail.</p>}
        {aiError && <p className="assistant-note" role="status">{aiError}</p>}
        <div className="modal-actions"><Button type="button" onClick={() => setModal('')}>Cancel</Button><Button type="submit" kind="primary" icon="external">Open Gmail</Button></div>
      </form></Modal>}
    {toast && <div className="toast" role="status"><Icon name="check" size={16}/>{toast}</div>}
  </div></>;
}
createRoot(document.getElementById('root')).render(<App/>);
