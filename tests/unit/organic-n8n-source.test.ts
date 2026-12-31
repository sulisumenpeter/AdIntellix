import {describe,it,expect,vi} from 'vitest';
import {n8nConfig,verifiedN8nFeed,validateFeed,boundedText} from '@/lib/organic/n8n-source';
import {N8N_FEED} from '@/lib/organic/discovery';
const env={VERCEL_ENV:'preview',ORGANIC_REACH_N8N_PREVIEW_URL:'https://n8n.marksman.prod.page/webhook/organic-reach-stage-discover',ORGANIC_REACH_N8N_PREVIEW_TOKEN:'fixture-only-secret-not-real-token'};
const config=n8nConfig(env)!;
const xml='<rss><channel></channel></rss>',now=Date.now();
function mockReceipt(overrides:Record<string,unknown>={}){
 return vi.fn(async (input:URL|RequestInfo,init?:RequestInit)=>{
  expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer '+config.token);
  const reqId=new URL(String(input)).searchParams.get('id');
  return Response.json({requestId:reqId,source:N8N_FEED,ok:true,xml,fetchedAt:new Date(now).toISOString(),...overrides});
 }) as unknown as typeof fetch;
}
describe('read-only staged n8n source',()=>{
 it('restricts to exact authorized preview path and dedicated credential',()=>{expect(config).not.toBeNull();expect(n8nConfig({})).toBeNull();expect(n8nConfig({...env,VERCEL_ENV:'production'})).toBeNull();expect(n8nConfig({...env,ORGANIC_REACH_N8N_PREVIEW_URL:'https://example.com/webhook/organic-reach-stage-discover'})).toBeNull();expect(n8nConfig({...env,ORGANIC_REACH_N8N_PREVIEW_TOKEN:'short'})).toBeNull();});
 it('validates actual matched receipt',async()=>expect(await verifiedN8nFeed(config,mockReceipt(),now)).toBe(xml));
 it.each([{requestId:'wrong'},{source:'https://example.com'},{fetchedAt:'2020-01-01'},{ok:false},{xml:'<!DOCTYPE rss><rss/>'}])('rejects unverified receipt %j',async x=>expect(verifiedN8nFeed(config,mockReceipt(x),now)).rejects.toThrow());
 it('rejects oversized bodies and HTML',async()=>{await expect(boundedText(new Response('too long'),3)).rejects.toThrow();expect(()=>validateFeed('<html>login</html>')).toThrow();});
});
