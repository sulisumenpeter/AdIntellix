import { randomUUID } from 'node:crypto';
import { N8N_FEED, MAX_FEED_BYTES } from './discovery';

type Env=Record<string,string|undefined>;
export function n8nConfig(env:Env):{url:URL;token:string}|null {
 if(env.VERCEL_ENV!=='preview'||!env.ORGANIC_REACH_N8N_PREVIEW_URL||!env.ORGANIC_REACH_N8N_PREVIEW_TOKEN||env.ORGANIC_REACH_N8N_PREVIEW_TOKEN.length<32)return null;
 try{
  const url=new URL(env.ORGANIC_REACH_N8N_PREVIEW_URL);
  if(url.protocol!=='https:'||url.username||url.password||url.port||url.search||url.hash||!['n8n.marksman.blitz.cloud','n8n.marksman.prod.page'].includes(url.hostname)||!/^\/webhook(?:-test)?\/organic-reach-stage-discover$/.test(url.pathname))return null;
  return {url,token:env.ORGANIC_REACH_N8N_PREVIEW_TOKEN};
 }catch{return null;}
}
export async function boundedText(res:Response,maxBytes:number):Promise<string>{
 if(!res.ok||!res.body||Number(res.headers.get('content-length')||0)>maxBytes)throw new Error('Source unavailable');
 const reader=res.body.getReader();let bytes=0;let out='';const decoder=new TextDecoder();
 while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>maxBytes){await reader.cancel();throw new Error('Source response too large');}out+=decoder.decode(value,{stream:true});}
 return out+decoder.decode();
}
export function validateFeed(xml:string):string{
 if(xml.length>MAX_FEED_BYTES||!/<rss\b/i.test(xml)||/<!DOCTYPE|<!ENTITY/i.test(xml))throw new Error('Unexpected source response');return xml;
}
export async function verifiedN8nFeed(config:{url:URL;token:string},fetcher:typeof fetch=fetch,now=Date.now()):Promise<string>{
 const id=randomUUID(),url=new URL(config.url);url.searchParams.set('id',id);
 const res=await fetcher(url,{signal:AbortSignal.timeout(5000),redirect:'error',cache:'no-store',headers:{Authorization:'Bearer '+config.token,Accept:'application/json'}});
 const obj=JSON.parse(await boundedText(res,2*MAX_FEED_BYTES));
 const age=now-Date.parse(obj.fetchedAt);
 if(obj.requestId!==id||obj.source!==N8N_FEED||obj.ok!==true||typeof obj.xml!=='string'||!Number.isFinite(age)||age<-15000||age>600000)throw Error('n8n response not verified');
 return validateFeed(obj.xml);
}
let cooldown=0;
let cached:{xml:string;at:number}|undefined;
/** Read-only, bounded and idempotent. A sleeping workflow is expected, not an error that stops the user. */
export async function readDiscoveryFeed(env:Env=process.env):Promise<{xml:string;provider:'n8n'|'direct-public-feed'}>{
 const c=n8nConfig(env);
 if(c&&Date.now()>cooldown){
  if(cached&&Date.now()-cached.at<600000)return {xml:cached.xml,provider:'n8n'};
  try{const xml=await verifiedN8nFeed(c);cached={xml,at:Date.now()};return {xml,provider:'n8n'};}catch{cooldown=Date.now()+600000;}
 }
 const res=await fetch(N8N_FEED,{redirect:'error',signal:AbortSignal.timeout(8000),next:{revalidate:600},headers:{Accept:'application/rss+xml, application/xml, text/xml'}});
 return {xml:validateFeed(await boundedText(res,MAX_FEED_BYTES)),provider:'direct-public-feed'};
}
