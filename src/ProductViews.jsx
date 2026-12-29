import React, { useMemo, useState } from 'react';
import { Icon } from './icons.jsx';
import { MessageAssistant } from './MessageAssistant.jsx';
import { analyze } from './engine.js';
import { groupThreads, clientProfiles, messageStatuses, projectStatuses } from './productivity.js';

export function InboxView({inbox,selectedId,onSelect,onBrief,onReply,onStatus,onImport,onConnection}) {
  const [query,setQuery] = useState('');
  const [filter,setFilter] = useState('All');
  const threads = useMemo(() => groupThreads(inbox),[inbox]);
  const selected = threads.find(t => t.messages.some(m => m.id===selectedId));
  const filtered = threads.filter(t => (filter==='All' || (filter==='Unread'?t.unread>0:t.status===filter)) &&
    (t.subject+' '+t.from+' '+t.messages.map(m => m.body).join(' ')).toLowerCase().includes(query.toLowerCase()));
  const review = selected ? analyze(selected.latest.body) : null;
  return <>
    <div className="pagehead"><div><div className="overline">CLIENT MESSAGES</div><h1>Message inbox</h1><p>Review conversations, prepare replies and create briefs.</p></div>
      <div className="head-actions"><button className="btn secondary" onClick={onConnection}><Icon name="mail" size={16}/> Gmail connection</button>
        <label className="btn primary upload-btn"><Icon name="plus" size={16}/> Import emails<input type="file" accept=".eml,message/rfc822" multiple onChange={onImport}/></label></div></div>
    <div className="inbox-notice"><Icon name="info" size={16}/> Local inbox · Gmail is not connected.</div>
    <div className="surface tri-pane">
      <aside className="thread-list"><h3>Conversations <span className="count-label">{threads.length}</span></h3>
        <input className="search" type="search" placeholder="Search conversations" aria-label="Search conversations" value={query} onChange={e => setQuery(e.target.value)}/>
        <select aria-label="Filter conversations" value={filter} onChange={e => setFilter(e.target.value)}>{['All','Unread',...messageStatuses].map(s => <option key={s}>{s}</option>)}</select>
        {filtered.map(t => <button className={'message-entry '+(selected?.key===t.key?'selected':'')} key={t.key} onClick={() => onSelect(t)}>
          <span className="message-from">{t.unread>0 && <i/>}{t.from}</span><strong>{t.subject}</strong><small>{t.latest.body.slice(0,90)}</small><span className="thread-meta">{t.messages.length} message(s) · {t.status}</span></button>)}
        {!filtered.length && <p className="empty">{threads.length?'No matching conversations.':'Import .eml messages to begin.'}</p>}
      </aside>
      <section className="thread-content">{selected ? <>
        <div className="thread-heading"><h2>{selected.subject}</h2><p>{selected.from}</p></div>
        <div className="thread-actions"><button className="btn primary" onClick={() => onBrief(selected.latest)}><Icon name="doc" size={16}/> Create brief</button>
          <button className="btn secondary" onClick={() => onReply(selected.latest)}><Icon name="mail" size={16}/> Draft reply</button></div>
        <label className="status-control">Conversation status<select value={selected.status} onChange={e => onStatus(selected.latest.id,e.target.value)}>{messageStatuses.map(s => <option key={s}>{s}</option>)}</select></label>
        <div className="thread-messages">{selected.messages.map((m,n) => <details key={m.id} open={n===selected.messages.length-1}>
          <summary><strong>{m.from}</strong><small>{new Date(m.importedAt).toLocaleDateString()}</small></summary><div className="mail-body">{m.body}</div></details>)}</div>
      </> : <div className="pane-empty"><Icon name="inbox" size={28}/><h3>Select a conversation</h3><p>Messages and reply actions appear here.</p></div>}</section>
      <aside className="insight-pane"><div className="insight-title"><Icon name="sparkle"/><h3>Message insights</h3></div>
        {selected ? <><MessageAssistant key={selected.key+selected.latest.id} text={selected.latest.body}/>
          <div className="insight-gaps"><h4>Review gaps</h4>{review.items.filter(i => i.status!=='Confirmed').slice(0,5).map(i => <p key={i.id}><span className={'status '+i.status.toLowerCase()}>{i.status}</span> {i.category}</p>)}
            {!review.items.some(i => i.status!=='Confirmed') && <p>No gaps flagged by the rules.</p>}</div></> : <p className="empty">Select a message to ask questions and review missing details.</p>}
      </aside>
    </div>
  </>;
}
const corbelMetrics = [
  {label:'Active sales',value:'17,180',detail:'In-store sales activity',tone:'violet',icon:'grid'},
  {label:'Revenue',value:'$13,400',detail:'Latest actual · October',tone:'blue',icon:'arrow'},
  {label:'Units sold',value:'1,526',detail:'Latest actual · October',tone:'green',icon:'list'},
  {label:'Conversion rate',value:'7.4%',detail:'Store conversion',tone:'amber',icon:'sparkle'}
];
const corbelRevenue = [
  {month:'Jan',value:7600,type:'actual'}, {month:'Feb',value:8100,type:'actual'},
  {month:'Mar',value:9400,type:'actual'}, {month:'Apr',value:9900,type:'actual'},
  {month:'May',value:10200,type:'actual'}, {month:'Jun',value:13100,type:'actual'},
  {month:'Jul',value:12600,type:'actual'}, {month:'Aug',value:11800,type:'actual'},
  {month:'Sep',value:12900,type:'actual'}, {month:'Oct',value:13400,type:'actual'},
  {month:'Nov',value:14800,type:'forecast'}, {month:'Dec',value:18600,type:'forecast'}
];
function downloadCorbelCsv() {
  const rows = ['Corbel Supply Co.,Dashboard export (in-store)','', 'Key figure,Value',
    'Active sales,17180','Revenue,13400','Units sold,1526','Conversion rate,7.4%','Sales score,74','',
    'Month,Revenue 2026 (USD)', ...corbelRevenue.map(d => d.month+','+d.value)];
  const url = URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'}));
  const a = document.createElement('a'); a.href=url; a.download='corbel-in-store-2026.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}
export function CorbelDashboardView({onNew}) {
  const [selected,setSelected] = useState(corbelRevenue[9]);
  const [period,setPeriod] = useState('2026');
  const chart = useMemo(() => {
    const width=820,height=260,padX=34,padY=24,max=20000,min=0;
    const x=i => padX+i*(width-padX*2)/(corbelRevenue.length-1);
    const y=v => height-padY-(v-min)*(height-padY*2)/(max-min);
    const points=corbelRevenue.map((d,i)=>({x:x(i),y:y(d.value),...d}));
    const actual=points.filter(d=>d.type==='actual');
    const forecast=points.filter(d=>d.type==='forecast'||d.month==='Oct');
    const line=pts=>pts.map((p,i)=>(i?'L':'M')+p.x+' '+p.y).join(' ');
    const area=pts=>line(pts)+' L '+pts.at(-1).x+' '+(height-padY)+' L '+pts[0].x+' '+(height-padY)+' Z';
    return {width,height,padX,padY,x,y,points,actual,forecast,line,area};
  },[]);
  return <div className="corbel-dashboard">
    <div className="pagehead corbel-head"><div><div className="overline">CORBEL SUPPLY CO. · IN-STORE</div><h1>Sales performance</h1><p>2026 store overview, with November and December forecasts.</p></div>
      <div className="head-actions"><label className="period-select"><span>Period</span><select value={period} onChange={e=>setPeriod(e.target.value)}><option>2026</option></select></label>
        <button className="btn secondary" onClick={downloadCorbelCsv}><Icon name="download" size={16}/> Export CSV</button>
        <button className="btn primary" onClick={onNew}><Icon name="plus" size={16}/> New request</button></div></div>
    <div className="corbel-status"><span className="live-dot"/> Data export · {period} <span>Latest actual: October</span></div>
    <div className="corbel-kpis">{corbelMetrics.map(m => <section className={'surface corbel-kpi '+m.tone} key={m.label}>
      <div className="kpi-top"><span>{m.label}</span><i><Icon name={m.icon} size={17}/></i></div><strong>{m.value}</strong><small>{m.detail}</small>
    </section>)}</div>
    <div className="corbel-main-grid">
      <section className="surface corbel-chart-card">
        <div className="surface-head"><div><h2>Revenue trend</h2><p>Monthly revenue in USD · actuals and forecast</p></div><div className="chart-legend"><span><i className="actual"/>Actual</span><span><i className="forecast"/>Forecast</span></div></div>
        <div className="chart-wrap"><svg viewBox={'0 0 '+chart.width+' '+chart.height} role="img" aria-label="Monthly revenue chart from January to December 2026">
          {[0,5000,10000,15000,20000].map(v => <g key={v}><line x1={chart.padX} x2={chart.width-chart.padX} y1={chart.y(v)} y2={chart.y(v)} className="grid-line"/><text x={chart.padX-8} y={chart.y(v)+4} textAnchor="end" className="axis-label">{v===0?'0':'$'+v/1000+'k'}</text></g>)}
          <defs><linearGradient id="corbel-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5459d8" stopOpacity=".23"/><stop offset="1" stopColor="#5459d8" stopOpacity=".01"/></linearGradient></defs>
          <path d={chart.area(chart.actual)} fill="url(#corbel-area)"/>
          <path d={chart.line(chart.actual)} className="revenue-line"/>
          <path d={chart.line(chart.forecast)} className="revenue-line forecast-line"/>
          {chart.points.map(p => <g key={p.month} className={'chart-point '+(selected.month===p.month?'chosen':'')} onClick={()=>setSelected(p)} onMouseEnter={()=>setSelected(p)} tabIndex="0" role="button" aria-label={p.month+' '+p.value+' dollars '+p.type}>
            <circle cx={p.x} cy={p.y} r={selected.month===p.month?6:4}/><text x={p.x} y={chart.height-5} textAnchor="middle" className="month-label">{p.month}</text></g>)}
        </svg></div>
        <div className="chart-selection"><div><span>Selected month</span><strong>{selected.month} 2026</strong></div><div><span>Revenue</span><strong>${selected.value.toLocaleString()}</strong></div><div><span>Type</span><b className={selected.type}>{selected.type}</b></div></div>
      </section>
      <aside className="surface corbel-score-card"><div className="surface-head"><div><h2>Sales score</h2><p>Current store performance</p></div></div>
        <div className="score-ring" style={{'--score':'74%'}}><div><strong>74</strong><span>/ 100</span></div></div>
        <div className="score-copy"><span className="score-badge">Strong performance</span><p>The store is tracking at a 74 sales score, with conversion at 7.4%.</p></div>
        <div className="score-factors"><div><span>Conversion</span><strong>7.4%</strong></div><div><span>Units sold</span><strong>1,526</strong></div></div>
      </aside>
    </div>
    <div className="corbel-bottom-grid">
      <section className="surface corbel-table-card"><div className="surface-head"><div><h2>Monthly revenue</h2><p>2026 actuals and forecast</p></div><span className="count-label">12 months</span></div>
        <div className="revenue-table">{corbelRevenue.map(d => <button key={d.month} className={selected.month===d.month?'selected':''} onClick={()=>setSelected(d)}><span>{d.month}</span><strong>${d.value.toLocaleString()}</strong><b className={d.type}>{d.type}</b></button>)}</div>
      </section>
      <section className="surface corbel-insight-card"><div className="surface-head"><div><h2>Forecast snapshot</h2><p>November and December</p></div><Icon name="sparkle" size={20}/></div>
        <div className="forecast-callout"><span>December forecast</span><strong>$18,600</strong><small>+$3,800 vs November</small></div>
        <div className="forecast-bars">{corbelRevenue.slice(10).map(d => <div key={d.month}><span>{d.month}</span><i><b style={{width:(d.value/18600*100)+'%'}}/></i><strong>${(d.value/1000).toFixed(1)}k</strong></div>)}</div>
        <p className="forecast-note">Forecast values are shown separately from actual monthly revenue.</p>
      </section>
    </div>
  </div>;
}
export function DashboardView({saved,inbox,onOpen,onInbox,onNew}) {
  const pending = saved.filter(b => b.status==='Awaiting client').length;
  const gaps = saved.filter(b => b.result.items.some(i => i.status==='Missing')).length;
  return <>
    <div className="pagehead"><div><div className="overline">WORKSPACE OVERVIEW</div><h1>Project dashboard</h1><p>Track briefs and the conversations that need attention.</p></div><button className="btn primary" onClick={onNew}><Icon name="plus" size={16}/> New request</button></div>
    <div className="stat-grid">{[['Saved briefs',saved.length],['Awaiting client',pending],['Briefs with gaps',gaps],['Unread messages',inbox.filter(m => !m.read).length]].map(([label,value]) => <div className="surface stat" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <div className="surface library"><div className="surface-head"><h2>Recent briefs</h2></div><div className="library-body">
      {saved.slice(0,8).map(b => <div className="library-row" key={b.id}><div><strong>{b.title}</strong><small>{b.client || 'No client assigned'} · {b.status || 'Draft'}</small></div><button className="btn secondary" onClick={() => onOpen(b)}>Open <Icon name="arrow" size={15}/></button></div>)}
      {!saved.length && <p className="empty">Save a brief to see it here.</p>}</div></div>
    <button className="btn secondary dashboard-link" onClick={onInbox}><Icon name="inbox" size={16}/> Open message inbox</button>
  </>;
}
export function ClientsView({inbox,saved,onBrief,onThread}) {
  const clients = clientProfiles(inbox,saved);
  return <>
    <div className="pagehead"><div><div className="overline">RELATIONSHIPS</div><h1>Client profiles</h1><p>Messages and saved briefs grouped by client.</p></div></div>
    <div className="client-grid">{clients.map(c => <section className="surface client-card" key={c.key}>
      <div className="surface-head"><div><h2>{c.name}</h2><p>{c.messages.length} messages · {c.briefs.length} briefs</p></div></div>
      <div className="library-body">{c.briefs.map(b => <button className="client-link" key={b.id} onClick={() => onBrief(b)}><Icon name="doc" size={16}/> {b.title}<Icon name="arrow" size={15}/></button>)}
        {c.messages[0] && <button className="client-link" onClick={() => onThread(c.messages[0])}><Icon name="inbox" size={16}/> View conversation <Icon name="arrow" size={15}/></button>}</div>
    </section>)}</div>
    {!clients.length && <div className="surface library-body"><p className="empty">Import messages or assign a client to a saved brief to create a profile.</p></div>}
  </>;
}
