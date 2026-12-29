import React, { useEffect, useRef, useState } from 'react';
import { sourceAnswer, modelPrompt } from './assistant.js';
import { Icon } from './icons.jsx';

export function MessageAssistant({text}) {
  const [availability,setAvailability] = useState('checking');
  const [mode,setMode] = useState('search');
  const [question,setQuestion] = useState('');
  const [history,setHistory] = useState([]);
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const session = useRef(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const api = globalThis.LanguageModel;
    if (!api?.availability || !api?.create) setAvailability('unavailable');
    else api.availability().then(v => { if (mounted.current) setAvailability(v); }).catch(() => { if (mounted.current) setAvailability('unavailable'); });
    return () => { mounted.current=false; session.current?.destroy(); session.current=null; };
  }, []);
  async function enable() {
    setBusy(true); setNotice('');
    try {
      const model = await globalThis.LanguageModel.create();
      if (!mounted.current) { model.destroy(); return; }
      session.current=model; setMode('ai');
    } catch { if (mounted.current) setNotice('The browser could not start its model. Source search remains available.'); }
    finally { if (mounted.current) setBusy(false); }
  }
  async function ask(value) {
    const q=value.trim();
    if (!q || busy) return;
    setQuestion(''); setBusy(true); setNotice('');
    try {
      let response;
      if (mode==='ai' && session.current) {
        const answer = await session.current.prompt(modelPrompt(text,q));
        response={answer,quotes:[],kind:'On-device AI'};
      } else response={...sourceAnswer(text,q),kind:'Source search'};
      if (mounted.current) setHistory(h => [...h,{question:q,...response}]);
    } catch {
      if (mounted.current) {
        setNotice('AI could not answer. Showing source search instead.');
        setHistory(h => [...h,{question:q,...sourceAnswer(text,q),kind:'Source search'}]);
      }
    } finally { if (mounted.current) setBusy(false); }
  }
  return <section className="assistant">
    <div className="assistant-head"><div className="assistant-title"><Icon name="chat"/><div><h3>Ask about this message</h3><p>{mode==='ai'?'On-device AI enabled':'Source search is active'}</p></div></div>
      {mode!=='ai' && ['available','downloadable','downloading'].includes(availability) && <button className="btn ai-button" disabled={busy} onClick={enable}><Icon name="sparkle" size={16}/> Enable AI</button>}</div>
    {mode!=='ai' && <p className="assistant-note">{availability==='downloadable' || availability==='downloading' ? 'Enabling AI may download a browser model.' : availability==='available' ? 'Use your browser’s on-device model for answers.' : 'On-device AI is unavailable in this browser. Source search can still find relevant passages.'}</p>}
    {history.length===0 && <div className="assistant-suggestions">{['What is the budget?','What is the deadline?','What details are missing?'].map(q => <button key={q} disabled={busy} onClick={() => ask(q)}>{q}</button>)}</div>}
    <div className="assistant-history" aria-live="polite">{history.map((h,i) => <div className="answer" key={i}><strong>{h.question}</strong><small>{h.kind}</small><p>{h.answer}</p>{h.quotes.map((q,n) => <blockquote key={n}>{q}</blockquote>)}</div>)}</div>
    {notice && <p className="assistant-note">{notice}</p>}
    <form className="ask-form" onSubmit={e => {e.preventDefault();ask(question);}}><input aria-label="Question about this message" placeholder="Ask a question about the message…" value={question} onChange={e => setQuestion(e.target.value)} maxLength={1000}/>
      <button className="btn ask-submit" disabled={busy || !question.trim()} type="submit"><Icon name="sparkle" size={17}/>{busy?'Working…':mode==='ai'?'Ask AI':'Ask'}</button></form>
    <p className="assistant-note">Review answers against the original message. AI can make mistakes.</p>
  </section>;
}
