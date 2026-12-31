'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Candidate } from '@/lib/organic/discovery';
import { SERVICES, MARKETS, VENUES, rankVenues, makeDraft, approveDraft, recordPublication, validSignal, signalEligible, safeUrl, nonnegativeInt, type Draft, type Service, type Market, type BuyerSignal, type RankedVenue } from '@/lib/organic/engine';

type LocalData = {drafts: Draft[]; signals: BuyerSignal[]};
const EMPTY: LocalData = {drafts:[], signals:[]};
const modeLabel={ 'organic-post':'Organic post', 'one-listing':'One listing', 'reply-only':'Buyer request only', 'educational':'Educational article', 'owned':'Your website' } as const;
const panel='rounded-xl bg-surface border border-border p-5 sm:p-6';
const field='w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-[var(--accent-brand)]';
const primary='rounded-lg bg-[var(--accent-brand)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2';
const secondary='rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2';
function localData(raw:string|null):LocalData {
 if(!raw)return EMPTY;
 try {
  const value=JSON.parse(raw);
  if(!Array.isArray(value.drafts)||!Array.isArray(value.signals))return EMPTY;
  const drafts=value.drafts.filter((d:Draft)=>typeof d.id==='string'&&Object.hasOwn(SERVICES,d.service)&&MARKETS.includes(d.market)&&VENUES.some(v=>v.id===d.venueId)&&typeof d.body==='string'&&safeUrl(d.url)&&['draft','approved','owner-reported-published'].includes(d.status)&&(!d.evidence||safeUrl(d.evidence))
   &&[d.clicks,d.enquiries,d.bookings,d.cashMinor].every(v=>v===null||(Number.isSafeInteger(v)&&v>=0)));
  return {drafts:drafts.slice(0,200),signals:value.signals.filter(validSignal).slice(0,200)};
 }catch{return EMPTY;}
}
export default function OrganicReach({storageScope,cloudAvailable=false}:{storageScope:string;cloudAvailable?:boolean}){
 const [service,setService]=useState<Service>('automation');
 const [market,setMarket]=useState<Market>('Nigeria');
 const [site,setSite]=useState('https://sulisumen.com.ng/');
 const [data,setData]=useState<LocalData>(EMPTY);
 const [loaded,setLoaded]=useState(false);
 const [cloudVersion,setCloudVersion]=useState(0);
 const [cloudOrg,setCloudOrg]=useState<string|null>(null);
 const [syncing,setSyncing]=useState(false);
 async function cloudSync(mode:'load'|'save'){
  if(!cloudAvailable||syncing)return;
  setSyncing(true);
  try{
   const selected=localStorage.getItem('adintelix_org_id')||null;
   if(selected&&cloudOrg&&selected!==cloudOrg){setMessage('Your organization changed. Reload this page before syncing.');return;}
   const org=selected||cloudOrg||null;
   const validOrg=org&&/^[a-f0-9-]{36}$/i.test(org)?org:undefined;
   if(mode==='save'&&!window.confirm('Save these browser records to your authorized organization workspace?'))return;
   const res=mode==='load'?await fetch('/api/organic-reach/workspace'+(validOrg?'?organizationId='+encodeURIComponent(validOrg):''),{credentials:'same-origin'}):
    await fetch('/api/organic-reach/workspace',{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({organizationId:validOrg,expectedVersion:cloudVersion,data})});
   const out=await res.json();
   if(!res.ok){setMessage(out.error||'Cloud sync unavailable. Local records preserved.');return;}
   if(out.organizationId)setCloudOrg(out.organizationId);
   if(mode==='load'){
    if(!out.record){setCloudVersion(0);setMessage('No saved workspace yet; your local records remain.');return;}
    if(data.drafts.length||data.signals.length){
     // Export local material first, and require an explicit decision before replacing it.
     if(!window.confirm('Loading the cloud workspace replaces this browser copy. Export your local records first if you need them. Load saved version?'))return;
    }
    const parsed=localData(JSON.stringify(out.record.data));update(parsed);setCloudVersion(out.record.version);setMessage('Saved workspace loaded.');
   }else{setCloudVersion(out.record.version);setMessage('Workspace saved to the isolated cloud database.');}
  }catch{setMessage('Cloud sync unavailable. Local records preserved.');}
  finally{setSyncing(false);}
 }

 const [message,setMessage]=useState('');
 const [signalDraft,setSignalDraft]=useState('');
 const [receipt,setReceipt]=useState<Record<string,string>>({});
 const [candidates,setCandidates]=useState<Candidate[]>([]);
 const [scanning,setScanning]=useState(false);
 const [scanNote,setScanNote]=useState('');
 const [scanService,setScanService]=useState<Service|null>(null);
 const [reviewCandidate,setReviewCandidate]=useState<Candidate|null>(null);
 const [reviewNeed,setReviewNeed]=useState('');
 const [reviewRoute,setReviewRoute]=useState('');
 const [reviewMarket,setReviewMarket]=useState<Market|' '>();
 const [reviewVerified,setReviewVerified]=useState(false);
 function saveReview(){
  if(!reviewCandidate||!reviewMarket||reviewMarket===' '||reviewMarket==='Worldwide'||!reviewVerified||reviewNeed.trim().length<10||!safeUrl(reviewRoute)){
   setMessage('Verify the original paid request, choose its market, and enter the specific scope and response route.');return;
  }
  const signal:BuyerSignal={id:crypto.randomUUID(),title:reviewCandidate.title,sourceUrl:reviewCandidate.sourceUrl,market:reviewMarket,service,observedAt:new Date().toISOString(),need:reviewNeed.trim(),responseRoute:reviewRoute.trim(),paid:true,open:true,verifiedByOwner:true};
  if(!validSignal(signal)){setMessage('Evidence is too long or incomplete.');return;}
  const existing=data.signals.filter(s=>s.sourceUrl!==signal.sourceUrl);
  update({...data,signals:[signal,...existing].slice(0,200)});setReviewCandidate(null);setMessage('Reviewed request saved. Prepare a response from its card below.');
 }

 const scanVersion=useRef(0);
 async function scan(){
  const requested=service;const version=++scanVersion.current;setScanning(true);setCandidates([]);setScanService(requested);setScanNote('');
  try{
   const res=await fetch('/api/organic-reach/discover?service='+encodeURIComponent(requested),{credentials:'same-origin'});
   const out=await res.json();
   if(version!==scanVersion.current)return;
   if(!res.ok){setScanNote(out.error||'Live source unavailable.');return;}
   setCandidates(Array.isArray(out.candidates)?out.candidates.filter((x:Candidate)=>typeof x.title==='string'&&safeUrl(x.sourceUrl)):[]);
   setScanNote('Screened public n8n Community topics. These are research candidates, not verified leads. Other service sources are available through reviewed evidence import.');
  }catch{if(version===scanVersion.current)setScanNote('Could not reach live source. Try later or use the reviewed channels.');}
  finally{if(version===scanVersion.current)setScanning(false);}
 }

 const key='adintellix-organic-v1:'+storageScope;
 useEffect(()=>{
  // Scope only non-secret drafts and non-personal evidence to this authenticated browser identity.
  const timer=setTimeout(()=>{try{setData(localData(localStorage.getItem(key)));}catch{setMessage('Local saving is unavailable. Export your drafts before leaving.');}setLoaded(true);},0);
  return ()=>clearTimeout(timer);
 },[key]);
 function update(next:LocalData){
  setData(next);
  try{localStorage.setItem(key,JSON.stringify(next));}catch{setMessage('Saved in this session only. Export before leaving.');}
 }
 const venues=useMemo(()=>rankVenues(service,market),[service,market]);
 const signals=useMemo(()=>data.signals.filter(s=>signalEligible(s,service,market)),[data.signals,service,market]);
 function add(venue:RankedVenue,signal?:BuyerSignal){
  const duplicate=data.drafts.find(d=>d.venueId===venue.id&&d.service===service&&d.market===market&&venue.mode==='one-listing');
  if(duplicate){setMessage('This is a one-listing channel. Update your existing entry instead of duplicating it.');return;}
  const id=crypto.randomUUID();
  const draft=makeDraft(service,market,venue,site,id,signal);
  if(!draft){setMessage('Use a valid HTTPS service page outside restricted platforms and verify any buyer request first.');return;}
  update({...data,drafts:[draft,...data.drafts]});setMessage('Draft created. Review it before publishing.');
 }
 function changeDraft(id:string,fn:(d:Draft)=>Draft){update({...data,drafts:data.drafts.map(d=>d.id===id?fn(d):d)});}
 function importSignals(){
  try{
   const parsed:unknown=JSON.parse(signalDraft);
   if(!Array.isArray(parsed)||parsed.length>100||!parsed.every(validSignal))throw new Error();
   const unique=new Map(data.signals.map(x=>[x.sourceUrl,x]));
   for(const s of parsed){if(safeUrl(s.sourceUrl)&&safeUrl(s.responseRoute)){unique.set(s.sourceUrl,s);}}
   update({...data,signals:[...unique.values()].slice(0,200)});setSignalDraft('');setMessage('Evidence imported. Only verified, current, paid and market-matched requests qualify.');
  }catch{setMessage('Import an array of valid evidence records using the documented format.');}
 }
 function exportData(){
  const file=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const u=URL.createObjectURL(file);const a=document.createElement('a');a.href=u;a.download='organic-reach-pilot.json';a.click();URL.revokeObjectURL(u);
 }
 const reported=data.drafts.filter(d=>d.status==='owner-reported-published');
 const sum=(field:'clicks'|'enquiries'|'bookings')=>reported.some(d=>d[field]!==null)?String(reported.reduce((n,d)=>n+(d[field]??0),0)):'Not recorded';
 const cashTotals=reported.reduce<Record<string,number>>((acc,d)=>{if(d.cashMinor!==null)acc[d.currency]=(acc[d.currency]||0)+d.cashMinor;return acc;},{});
 return <div className="max-w-6xl mx-auto space-y-6 pb-10">
  <div className="flex flex-wrap justify-between gap-4 items-end">
   <div><h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">Organic Reach</h1><p className="mt-2 text-muted-fg max-w-2xl">Get your services in front of relevant business owners without buying ad space.</p></div>
   <div className="flex flex-wrap gap-2">{cloudAvailable&&<><button className={secondary} disabled={!loaded||syncing} onClick={()=>cloudSync('load')}>Load saved records</button><button className={secondary} disabled={!loaded||syncing} onClick={()=>cloudSync('save')}>Save to workspace</button></>}<button className={secondary} onClick={exportData} disabled={!loaded}>Export campaign records</button></div>
  </div>
  <div className="rounded-xl border border-border bg-background p-4 text-sm"><strong>Free placement pilot.</strong> No Meta or Google distribution, automated messages, paid ads or guaranteed reach. Drafts and owner-entered receipts {cloudAvailable?'can be saved to your workspace as well.':'stay in this browser.'} Nothing publishes automatically.</div>
  <section className={panel}>
   <h2 className="text-xl font-semibold">1. Choose what to promote</h2>
   <div className="mt-4 grid md:grid-cols-3 gap-4">
    <label className="space-y-2 text-sm font-medium">Service<select className={field} value={service} onChange={e=>{scanVersion.current++;setService(e.target.value as Service);setScanning(false);setCandidates([]);setScanNote('');setReviewCandidate(null);}}>{Object.entries(SERVICES).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}</select></label>
    <label className="space-y-2 text-sm font-medium">Target market<select className={field} value={market} onChange={e=>setMarket(e.target.value as Market)}>{MARKETS.map(m=><option key={m}>{m}</option>)}</select></label>
    <label className="space-y-2 text-sm font-medium">Your enquiry or service page<input type="url" className={field} value={site} onChange={e=>setSite(e.target.value)} /></label>
   </div>
   <p className="mt-4 text-sm text-muted-fg">Target: {SERVICES[service].audience} in {market}. Global channels require individual location verification.</p>
  </section>
  <section className={panel}>
   <h2 className="text-xl font-semibold">2. Find places to advertise for free</h2>
   <p className="mt-1 text-sm text-muted-fg">Ranked by service fit, market match and available response method. Scores are transparent fit estimates, not audience size or conversion forecasts.</p>
   <div className="mt-4 grid lg:grid-cols-2 gap-3">
    {venues.map(v=><article key={v.id} className="border border-border rounded-xl p-4 flex flex-col gap-3">
     <div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">{v.name}</h3><p className="text-xs text-muted-fg mt-1">{v.audience}</p></div><div className="text-sm font-semibold text-[var(--accent-brand)] whitespace-nowrap">{v.score}/100 fit</div></div>
     <div className="flex gap-2 text-xs"><span className="bg-background border border-border px-2 py-1 rounded">$0 placement</span><span className="bg-background border border-border px-2 py-1 rounded">{modeLabel[v.mode]}</span></div>
     <p className="text-sm text-muted-fg">{v.rule}</p>
     <p className="text-xs text-muted-fg">{v.why} Rules reviewed {v.checked}.</p>
     <div className="flex flex-wrap gap-2 items-center mt-auto"><a className={secondary} href={v.mode==='owned'?(safeUrl(site)?.toString()||v.url):v.url} target="_blank" rel="noopener noreferrer">Open venue ↗</a><a className="text-xs underline text-muted-fg" href={v.policy} target="_blank" rel="noopener noreferrer">Rules</a>
     {v.mode==='reply-only' ? <span className="text-xs ml-auto text-muted-fg">{signals.length?'Select an eligible request below':'Needs verified request'}</span>:<button className={primary+' ml-auto'} onClick={()=>add(v)} disabled={!loaded||!safeUrl(site)}>{v.mode==='educational'?'Create outline':'Create advert'}</button>}</div>
    </article>)}
   </div>
   {venues.length===0&&<p className="text-sm text-muted-fg mt-6">No current reviewed free channel matches this selection. Recheck source rules before adding new venues.</p>}
   <div className="mt-5 border-t border-border pt-4">
    <div className="flex flex-wrap gap-3 items-center justify-between"><div><h3 className="font-semibold">Find live buyer requests</h3><p className="text-xs text-muted-fg mt-1">Free, read-only n8n Community feed. Results need review for your selected market.</p></div><button className={primary} onClick={scan} disabled={scanning}>{scanning?'Checking…':'Check live requests'}</button></div>
    {scanNote&&<p className="text-sm text-muted-fg mt-3" role="status">{scanNote}</p>}
    {scanService===service&&candidates.map(c=><div key={c.sourceUrl} className="mt-3 border border-border p-3 rounded-lg"><a className="font-medium underline" href={c.sourceUrl} target="_blank" rel="noopener noreferrer">{c.title}</a><p className="text-xs text-muted-fg mt-1">{c.reason} Posted {c.publishedAt.slice(0,10)}.</p><button className={secondary+' mt-2'} onClick={()=>{setReviewCandidate(c);setReviewNeed('');setReviewRoute('');setReviewMarket(market==='Worldwide'?' ':market);setReviewVerified(false);}}>Review request</button></div>)}
   </div>
   {reviewCandidate&&<div className="mt-4 border border-border p-4 rounded-xl space-y-3">
    <h3 className="font-semibold">Review: {reviewCandidate.title}</h3>
    <a href={reviewCandidate.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-sm underline">Open original buyer request ↗</a>
    <label className="block text-sm">Verified buyer market<select className={field} value={reviewMarket??' '} onChange={e=>setReviewMarket(e.target.value as Market|' ')}><option value=" ">Select market</option>{MARKETS.filter(x=>x!=='Worldwide').map(x=><option key={x}>{x}</option>)}</select></label>
    <label className="block text-sm">What does this business need?<textarea className={field} maxLength={1000} value={reviewNeed} onChange={e=>setReviewNeed(e.target.value)} placeholder="Summarize the current paid scope from the original request"/></label>
    <label className="block text-sm">Permitted HTTPS response page<input className={field} type="url" value={reviewRoute} onChange={e=>setReviewRoute(e.target.value)} /></label>
    <label className="flex gap-2 items-start text-sm"><input type="checkbox" className="mt-1" checked={reviewVerified} onChange={e=>setReviewVerified(e.target.checked)} />I verified this is an open paid request, relevant and eligible in the selected market, and this is a permitted response route.</label>
    <div className="flex gap-2"><button className={primary} disabled={!reviewVerified||!safeUrl(reviewRoute)||reviewNeed.trim().length<10} onClick={saveReview}>Save reviewed request</button><button className={secondary} onClick={()=>setReviewCandidate(null)}>Cancel</button></div>
   </div>}
   <details className="mt-5 border-t border-border pt-4"><summary className="cursor-pointer font-medium">Import verified buyer requests from your research workflow</summary>
    <p className="mt-2 text-xs text-muted-fg">Import JSON records from your own reviewed research pipeline. No external automation connected yet. A request must have an exact original source URL, paid scope, current open status, market and approved response route. No contacts or personal information.</p>
    <textarea className={field+' mt-3 min-h-24'} value={signalDraft} onChange={e=>setSignalDraft(e.target.value)} placeholder='[{"id":"…","title":"…","sourceUrl":"https://…","market":"Nigeria","service":"automation","observedAt":"…","need":"…","responseRoute":"https://…","paid":true,"open":true,"verifiedByOwner":true}]'/>
    <button className={secondary+' mt-2'} onClick={importSignals} disabled={!loaded}>Import evidence</button>
   </details>
   {signals.map(s=><div key={s.id} className="mt-3 border border-border rounded-lg p-3"><a className="font-medium underline" href={s.sourceUrl} target="_blank" rel="noopener noreferrer">{s.title}</a><p className="text-sm text-muted-fg mt-1">{s.need}</p><p className="text-xs text-muted-fg mt-1">Owner-reviewed evidence, not independently verified by AdIntellix.</p><div className="flex gap-2 mt-2"><a className={secondary} href={s.responseRoute} target="_blank" rel="noopener noreferrer">Response route</a><button className={primary} onClick={()=>{const venue=venues.find(v=>v.mode==='reply-only'&&new URL(s.sourceUrl).hostname===new URL(v.url).hostname);if(venue)add(venue,s);else setMessage('No matching reviewed venue. Review the request manually.');}}>Prepare response</button></div></div>)}
  </section>
  <section className={panel}>
   <h2 className="text-xl font-semibold">3. Review and track results</h2>
   <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">{[['Reported live',String(reported.length)],['Clicks',sum('clicks')],['Enquiries',sum('enquiries')],['Bookings',sum('bookings')]].map(([label,val])=><div key={label} className="border border-border rounded-lg p-3"><p className="text-xs text-muted-fg">{label}</p><p className="text-lg font-semibold mt-1">{val}</p></div>)}</div>
   <p className="text-xs text-muted-fg mt-3">Metrics are entered by you from real evidence. Unknown values are not zeros. Actual cash collected: {Object.entries(cashTotals).map(([currency,value])=>currency+' '+(value/100).toFixed(2)).join(' · ')||'Not recorded'}.</p>
   {!data.drafts.length&&<div className="text-center text-muted-fg text-sm p-10">Create a draft from one of the recommended venues above.</div>}
   {data.drafts.map(d=><article key={d.id} className="border border-border rounded-xl p-4 mt-4 space-y-3">
    <div className="flex justify-between flex-wrap gap-3"><strong>{SERVICES[d.service].label} · {VENUES.find(v=>v.id===d.venueId)?.name}</strong><span className="text-xs border rounded px-2 py-1">{d.status.replaceAll('-',' ')}</span></div>
    <textarea aria-label="Advert draft" value={d.body} className={field+' min-h-36'} readOnly={d.status!=='draft'} onChange={e=>changeDraft(d.id,x=>({...x,body:e.target.value.slice(0,5000)}))}/>
    <div className="flex flex-wrap gap-2"><button className={secondary} onClick={async()=>{try{await navigator.clipboard.writeText(d.body);setMessage('Copied. Follow venue rules before posting.');}catch{setMessage('Copy unavailable; select the draft text manually.');}}}>Copy draft</button>{d.status==='draft'&&<button className={primary} onClick={()=>changeDraft(d.id,approveDraft)}>Approve draft locally</button>}</div>
    {d.status==='approved'&&<div className="flex flex-col sm:flex-row gap-2"><input className={field} aria-label="Publication evidence URL" placeholder="Actual published page or response evidence URL" value={receipt[d.id]||''} onChange={e=>setReceipt({...receipt,[d.id]:e.target.value})}/><button className={secondary} onClick={()=>{const n=recordPublication(d,receipt[d.id]||'');if(n===d){setMessage('Enter a real HTTPS page link for this venue.');return;}changeDraft(d.id,()=>n);setMessage('Owner-reported publication recorded.');}}>Record published</button></div>}
    {d.status==='owner-reported-published'&&<><a className="text-sm underline" href={d.evidence} target="_blank" rel="noopener noreferrer">Owner-reported receipt ↗</a><div className="grid grid-cols-2 lg:grid-cols-5 gap-2">{(['clicks','enquiries','bookings'] as const).map(name=><label className="text-xs text-muted-fg" key={name}>{name}<input className={field} inputMode="numeric" value={d[name]??''} onChange={e=>{const v=nonnegativeInt(e.target.value);if(v!==null||e.target.value==='')changeDraft(d.id,x=>({...x,[name]:v}));}}/></label>)}<label className="text-xs">Actual cash collected<input inputMode="decimal" className={field} defaultValue={d.cashMinor===null?'':(d.cashMinor/100).toFixed(2)} onBlur={e=>{const value=e.target.value.trim();if(value===''){changeDraft(d.id,x=>({...x,cashMinor:null}));return;}if(!/^\d+(\.\d{1,2})?$/.test(value)||Number(value)>10000000){setMessage('Enter the collected amount, using up to two decimal places.');return;}changeDraft(d.id,x=>({...x,cashMinor:Math.round(Number(value)*100)}));}}/></label><label className="text-xs">Currency<select className={field} value={d.currency} onChange={e=>changeDraft(d.id,x=>({...x,currency:e.target.value as Draft['currency']}))}>{['USD','NGN','GBP','EUR','AED'].map(c=><option key={c}>{c}</option>)}</select></label></div></>}
    <button className="text-xs text-muted-fg underline" onClick={()=>{if(d.status==='draft')update({...data,drafts:data.drafts.filter(x=>x.id!==d.id)});else setMessage('Keep the approved/publication record for audit.');}}>Remove draft</button>
   </article>)}
  </section>
  {message&&<p role="status" className="sticky bottom-2 bg-surface border border-border shadow-lg rounded-xl p-4 text-sm">{message} <button className="ml-2 underline" onClick={()=>setMessage('')}>Dismiss</button></p>}
 </div>;
}
