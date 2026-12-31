import { SERVICES, type Service } from './engine';
export const N8N_FEED='https://community.n8n.io/c/jobs/13.rss';
export const MAX_FEED_BYTES=1024*1024;
export type Candidate={title:string;sourceUrl:string;publishedAt:string;reason:string};
const TERMS:Record<Service,string[]>={
 websites:['website','landing page','ecommerce','e-commerce','web design','web app'],
 automation:['automation','n8n','workflow','make.com','integration','agent'],
 software:['api','software','microservice','integration','developer','web app'],
 visibility:['seo','aeo','geo','lighthouse','search visibility','website audit'],
 security:['security','cyber','audit','compliance','authentication'],
 data:['data','dashboard','reconciliation','reporting','analytics'],
 training:['trainer','training','workshop','instructor','teach'],
 media:['video','editing','content production','clips'],
 lisumenq:['customer enquiry','customer inquiry','customer support','lead qualification','chatbot','appointment'],
 renewable:['solar','renewable','inverter','battery'],
 cac:['company registration','cac registration'],
};

function field(text:string,tag:string):string{
 const body=text.match(new RegExp('<'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+tag+'>','i'))?.[1]??'';
 return body.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
}
/** Bounded deterministic screening: only public topic title/URL/date, no contact extraction. */
export function screenFeed(rss:string,service:Service,now=new Date()):Candidate[]{
 if(!Object.hasOwn(SERVICES,service)||rss.length>MAX_FEED_BYTES||/<!DOCTYPE|<!ENTITY/i.test(rss)||!/<rss\b/i.test(rss))return [];
 const result:Candidate[]=[];const seen=new Set<string>();
 const items=Array.from(rss.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)).slice(0,60);
 for(const [,item] of items){
  const title=field(item,'title').slice(0,220),link=field(item,'link'),date=Date.parse(field(item,'pubDate')),desc=field(item,'description').slice(0,12000);
  const age=now.getTime()-date; if(!title||!/^(https:\/\/community\.n8n\.io\/t\/[a-z0-9-]+\/\d+)(?:\?.*)?$/i.test(link)||!Number.isFinite(age)||age<0||age>14*86400000)continue;
  if(/\bclosed\b|\bposition filled\b|\bnot hiring\b|^\[for hire\]|^for hire|already hired|round is full/i.test(title+' '+desc))continue;
  const hay=(title+' '+desc).toLowerCase();if(/\b(upwork|fiverr|contra|botproof|marketplace|lead resale|pay per verified row)\b/.test(hay))continue;const term=TERMS[service].find(k=>hay.includes(k));
  if(!term||!/\b(hir(e|ing)|looking for|seeking|need|project|contract|freelanc\w+|paid)\b/i.test(title+' '+desc))continue;
  const url=new URL(link);url.search='';url.hash='';if(seen.has(url.toString()))continue;seen.add(url.toString());
  result.push({title,sourceUrl:url.toString(),publishedAt:new Date(date).toISOString(),reason:'Matches the '+term+' keyword. Check actual scope, eligibility, paid status and open status.'});
 }
 return result.slice(0,10);
}
