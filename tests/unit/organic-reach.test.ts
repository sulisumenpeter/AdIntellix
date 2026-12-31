import {describe,it,expect} from 'vitest';
import {SERVICES,MARKETS,VENUES,safeUrl,rankVenues,trackedUrl,makeDraft,approveDraft,recordPublication,signalEligible,validSignal,nonnegativeInt,type BuyerSignal} from '../../src/lib/organic/engine';

const now=new Date('2027-01-02T00:00:00Z');
describe('organic reach',()=>{
 it.each(Object.keys(SERVICES))('provides free routes for %s',s=>{
  const result=rankVenues(s as keyof typeof SERVICES,'Nigeria',now);
  expect(result.length).toBeGreaterThan(0);expect(result.every(x=>x.cost===0)).toBe(true);
 });
 it('respects service and target market',()=>{
  expect(rankVenues('websites','Nigeria',now).some(x=>x.id==='n8n-jobs')).toBe(false);
  expect(rankVenues('lisumenq','Middle East',now).some(x=>x.id==='gateofai')).toBe(true);
  expect(rankVenues('lisumenq','Nigeria',now).some(x=>x.id==='gateofai')).toBe(false);
  expect(MARKETS.length).toBe(7);
 });
 it('expires stale verified venues rather than claiming availability',()=>expect(rankVenues('automation','Nigeria',new Date('2027-04-01'))).toEqual([]));
 it.each(['http://example.org','javascript:alert(1)','https://facebook.com/','https://www.threads.net/','https://www.google.co.uk/','https://youtube.com/','https://instagram.com/','https://www.upwork.com/','https://tekedia.com/','https://real.com@evil.com','https://127.0.0.1/','https://x.local/','https://example.org:8080'])('rejects %s',u=>expect(safeUrl(u)).toBeNull());
 it('adds explicit organic attribution and preserves destination params',()=>{
  const u=new URL(trackedUrl('https://sulisumen.com.ng/?page=services','automation','Nigeria','linkedin','campaign-1')!);
  expect(u.searchParams.get('page')).toBe('services');expect(u.searchParams.get('utm_medium')).toBe('organic');expect(u.searchParams.get('utm_source')).toBe('linkedin');
 });
 it('makes an advert with service-specific question and no metric fabrication',()=>{
  const v=VENUES.find(v=>v.id==='linkedin')!;
  const d=makeDraft('websites','Nigeria',v,'https://sulisumen.com.ng/','campaign-1')!;
  expect(d.body).toContain(SERVICES.websites.pain);expect(d.status).toBe('draft');expect(d.clicks).toBeNull();expect(d.cashMinor).toBeNull();
 });
 it('blocks an unsupported service in a venue',()=>{
  const v=VENUES.find(v=>v.id==='make-offer')!;
  expect(makeDraft('media','Nigeria',v,'https://sulisumen.com.ng/','campaign-1')).toBeNull();
 });
 it('does not generate an unsolicited ad for a reply-only venue',()=>{
  const v=VENUES.find(v=>v.id==='n8n-jobs')!;
  expect(makeDraft('automation','Nigeria',v,'https://sulisumen.com.ng/','campaign-1')).toBeNull();
 });
 it('requires proof and explicit approval for publication state',()=>{
  const d=makeDraft('automation','Nigeria',VENUES[0],'https://sulisumen.com.ng/','campaign-1')!;
  expect(recordPublication(d,'https://www.linkedin.com/posts/test')).toEqual(d);
  const approved=approveDraft(d);expect(approved.status).toBe('approved');expect(recordPublication(approved,'javascript:alert(1)')).toEqual(approved);
  expect(recordPublication(approved,'https://unrelated.org/test')).toEqual(approved);
  expect(recordPublication(approved,'https://www.linkedin.com/posts/example').status).toBe('owner-reported-published');
 });
 it('requires real evidence criteria, market, payment, open status, and freshness',()=>{
  const s:BuyerSignal={id:'fixture',title:'Synthetic integration request',sourceUrl:'https://community.n8n.io/t/synthetic/321',market:'Nigeria',service:'automation',observedAt:'2027-01-01T00:00:00Z',need:'A synthetic example of an integration project',responseRoute:'https://community.n8n.io/t/synthetic/321',paid:true,open:true,verifiedByOwner:true};
  expect(validSignal(s)).toBe(true);expect(signalEligible(s,'automation','Nigeria',now)).toBe(true);
  expect(signalEligible({...s,market:'Europe'},'automation','Nigeria',now)).toBe(false);expect(signalEligible({...s,market:'Worldwide'},'automation','Nigeria',now)).toBe(false);
  expect(signalEligible({...s,open:false},'automation','Nigeria',now)).toBe(false);expect(signalEligible({...s,paid:false},'automation','Nigeria',now)).toBe(false);expect(signalEligible({...s,verifiedByOwner:false},'automation','Nigeria',now)).toBe(false);
  expect(signalEligible({...s,observedAt:'2026-11-01'},'automation','Nigeria',now)).toBe(false);expect(validSignal({...s,paid:'true'})).toBe(false);
 });
 it('unknown is distinct from a measured zero and invalid metrics fail closed',()=>{expect(nonnegativeInt('')).toBeNull();expect(nonnegativeInt('0')).toBe(0);expect(nonnegativeInt('-1')).toBeNull();expect(nonnegativeInt('2.4')).toBeNull();expect(nonnegativeInt('1000000001')).toBeNull();});
});
