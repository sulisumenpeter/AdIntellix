/** Free, manual-first organic placement planner. No external APIs, scraping or posting. */
export const SERVICES = {
  websites: { label: 'Custom websites & ecommerce', audience: 'owners who need a website that converts enquiries', pain: 'Are visitors finding what they need and taking the next step on your website?', offer: 'I build custom websites and online stores around the customer journey, performance and accessibility.' },
  automation: { label: 'AI & workflow automation', audience: 'owners with repetitive admin or fragmented business tools', pain: 'Which recurring task is taking more time than it should?', offer: 'I help businesses connect their existing tools and build reliable automation with human review where needed.' },
  software: { label: 'Custom software & integrations', audience: 'owners whose existing tools do not fit their operations', pain: 'What part of your process still needs a spreadsheet or manual handoff because your tools do not connect?', offer: 'I build custom software and API integrations for specific business workflows.' },
  visibility: { label: 'SEO, AEO & GEO', audience: 'owners who want more relevant search discovery', pain: 'Can a prospective customer find clear answers about your services before contacting you?', offer: 'I help improve crawlability, structured information and discoverability across search and answer engines.' },
  security: { label: 'Cybersecurity & IT', audience: 'owners who need reliable, secure systems', pain: 'When did you last check who can access your business tools and how you would recover from an outage?', offer: 'I help assess practical IT and cybersecurity gaps and prepare a proportionate improvement plan.' },
  data: { label: 'Data, BI & reconciliation', audience: 'owners who need consistent reporting and dependable records', pain: 'How much manual work goes into reconciling numbers before you trust a report?', offer: 'I build structured data workflows, reporting dashboards and reconciliation systems with traceable checks.' },
  training: { label: 'Technology training & consulting', audience: 'owners and training teams who need practical technical skills', pain: 'What technical workflow does your team need to perform confidently rather than only learn about?', offer: 'I deliver practical live-online technology workshops and guided labs.' },
  media: { label: 'Video editing & clipping', audience: 'owners with useful footage that needs to become effective content', pain: 'Do you have footage or product images that are not yet turning into useful promotional videos?', offer: 'I help shape existing footage into clear, focused promotional clips.' },
  lisumenq: { label: 'LisumenQ', audience: 'owner-run product and service businesses handling customer enquiries', pain: 'How do you handle customer questions when you are busy, while still finding relevant new buyers?', offer: 'LisumenQ answers questions using approved business information and surfaces relevant buyer opportunities.' },
  renewable: { label: 'Renewable-energy referrals', audience: 'owners considering solar and backup power', pain: 'What equipment needs dependable backup power during an outage?', offer: 'I can help connect qualified requests to a suitable renewable-energy provider, subject to availability and quotations.' },
  cac: { label: 'CAC registration support', audience: 'Nigerian founders seeking business registration support', pain: 'Are you preparing to register your business and unsure what information or steps are required?', offer: 'I offer practical support with the registration process, without promising approval or processing times.' },
} as const;
export type Service = keyof typeof SERVICES;
export const MARKETS = ['Nigeria', 'Africa', 'Middle East', 'Europe', 'North America', 'Asia-Pacific', 'Worldwide'] as const;
export type Market = typeof MARKETS[number];
export type PlacementMode = 'organic-post' | 'one-listing' | 'reply-only' | 'educational' | 'owned';
export type Venue = { id: string; name: string; url: string; policy: string; rule: string; mode: PlacementMode; services: Service[] | 'all'; markets: Market[] | 'all'; relevance: number; checked: string; cost: 0; audience: string };
const checked = '2026-12-31';
/** Official rule links reviewed on the indicated date. These are venues, not leads, and no reach is promised. */
export const VENUES: Venue[] = [
 {id:'linkedin',name:'LinkedIn personal profile',url:'https://www.linkedin.com/feed/',policy:'https://www.linkedin.com/help/linkedin/answer/a1341387/prohibited-software-and-extensions',rule:'Organic human-authored post; no scraping, automated DMs or automated engagement. Publish manually or through a separately approved official integration.',mode:'organic-post',services:'all',markets:'all',relevance:35,checked,cost:0,audience:'Professional networks; business owners and decision-makers'},
 {id:'own-site',name:'Your service landing page',url:'https://sulisumen.com.ng/',policy:'https://sulisumen.com.ng/',rule:'Publish only on an authorized site. Use a real case study, clear offer and one enquiry action. Requires no ad placement fee; traffic is not guaranteed.',mode:'owned',services:'all',markets:'all',relevance:28,checked,cost:0,audience:'People already researching your services'},
 {id:'n8n-jobs',name:'n8n Community project requests',url:'https://community.n8n.io/c/jobs/13',policy:'https://community.n8n.io/t/jobs-category-update/323708',rule:'Respond only to current relevant paid buyer requests via the method in the original post. No for-hire ads or replies in closed threads. Verify scope, geography and open status first.',mode:'reply-only',services:['automation','software','data','training','security'],markets:'all',relevance:40,checked,cost:0,audience:'People and firms hiring integration specialists'},
 {id:'make-offer',name:'Make Community Offer Help',url:'https://community.make.com/t/want-to-offer-your-services-promote-yourself-in-offer-help/96842',policy:'https://community.make.com/t/want-to-offer-your-services-promote-yourself-in-offer-help/96842',rule:'One permanent service listing per account; update the existing topic rather than creating duplicates. Only Make-related work; follow the category rules.',mode:'one-listing',services:['automation','software','data','training'],markets:'all',relevance:34,checked,cost:0,audience:'Businesses and agencies looking for Make specialists'},
 {id:'make-buyer',name:'Make Community Hire Help',url:'https://community.make.com/c/hire-a-pro/hire-help/74',policy:'https://community.make.com/t/want-to-hire-an-expert-find-one-in-hire-help/96841',rule:'Only respond to a real open request, follow the poster’s instructions, and do not advertise elsewhere in the forum.',mode:'reply-only',services:['automation','software','data','training'],markets:'all',relevance:39,checked,cost:0,audience:'Businesses requesting Make automation'},
 {id:'dev',name:'DEV technical article',url:'https://dev.to/',policy:'https://dev.to/terms',rule:'Write a substantial original practical tutorial, not a promotional article or backlink drop. Review editorial rules and disclose any applicable affiliation.',mode:'educational',services:['websites','software','automation','security','data','training','visibility'],markets:'all',relevance:20,checked,cost:0,audience:'Technical readers and potential agency partners'},
 {id:'enterprise-league',name:'Enterprise League B2B directory',url:'https://enterpriseleague.com/business-directory',policy:'https://enterpriseleague.com/business-directory',rule:'Free company profile only; use actual operating country, verified services and existing profile if present. Skip optional paid visibility and any address requirement you cannot satisfy.',mode:'one-listing',services:'all',markets:'all',relevance:30,checked,cost:0,audience:'Companies comparing suppliers and services across 200+ countries (provider-reported coverage)'},
 {id:'trusted-it-firms',name:'Trusted IT Firms',url:'https://trusteditfirms.com/about-us/',policy:'https://trusteditfirms.com/about-us/',rule:'Free direct company listing, screened before publication. Use actual location, technologies and publicly available proof; skip paid featured placement and any mandatory unapproved badge or address.',mode:'one-listing',services:['websites','software','automation','visibility','security','data','media','training'],markets:'all',relevance:33,checked,cost:0,audience:'Business clients comparing technical service providers by skills and country'},
 {id:'one-click-africa',name:'One Click Africa',url:'https://www.oneclickafricatech.com/',policy:'https://www.oneclickafricatech.com/',rule:'Free reviewed business page. Use truthful country and operating area; home-based businesses may hide their exact address. Choose permitted direct contact methods and do not claim an unverified local address.',mode:'one-listing',services:'all',markets:['Nigeria','Africa'],relevance:39,checked,cost:0,audience:'African business customers and local or regional suppliers'},
 {id:'gateofai',name:'GateOfAI community tools',url:'https://gateofai.com/community-tools/lisumenq/',policy:'https://gateofai.com/community-tools/lisumenq/',rule:'Existing LisumenQ bilingual listing; use or update only via the provider-approved free route. Do not submit a duplicate or claim UAE premises.',mode:'one-listing',services:['lisumenq'],markets:['Middle East','Worldwide'],relevance:32,checked,cost:0,audience:'AI tool discovery audience, including Arabic-language visitors'},
];

/** Disallow Meta/Google routes, deceptive hosts and known excluded marketplaces. */
export function safeUrl(value: string): URL | null {
 try {
  const url=new URL(value.trim()); const h=url.hostname.toLowerCase().replace(/\.$/,'');
  if(url.protocol!=='https:' || url.username || url.password || url.port || !h.includes('.') || /^(\d|\[)/.test(h) || /(^|\.)(local|localhost|internal|test|example)$/.test(h))return null;
  const excluded=['facebook.com','fb.com','fb.me','meta.com','instagram.com','threads.com','threads.net','whatsapp.com','wa.me','google.com','googleusercontent.com','youtube.com','youtu.be','gmail.com','googleapis.com','upwork.com','fiverr.com','contra.com','tekedia.com','fasmicro.com'];
  if(excluded.some(d=>h===d||h.endsWith('.'+d)) || /(^|\.)google\.[a-z.]+$/.test(h))return null;
  return url;
 } catch {return null;}
}
export function trackedUrl(base: string, service: Service, market: Market, venueId: string, campaign: string): string | null {
 const u=safeUrl(base); if(!u || !/^[a-z0-9-]{1,64}$/.test(campaign) || !/^[a-z0-9-]{1,40}$/.test(venueId))return null;
 u.searchParams.set('utm_source',venueId);u.searchParams.set('utm_medium','organic');u.searchParams.set('utm_campaign',campaign);u.searchParams.set('utm_content',service+'-'+market.toLowerCase().replace(/[^a-z0-9]+/g,'-'));return u.toString();
}
export type RankedVenue=Venue & { score:number; why:string };
export function rankVenues(service:Service,market:Market,now=new Date()):RankedVenue[] {
 return VENUES.filter(v=>v.cost===0&&safeUrl(v.url)&&safeUrl(v.policy)&&(v.services==='all'||v.services.includes(service))&&(v.markets==='all'||v.markets.includes(market))&&Math.abs(now.getTime()-Date.parse(v.checked))<45*86400000)
 .map(v=>({...v,score: Math.min(100,v.relevance+20+(v.mode==='reply-only'?20:v.mode==='organic-post'?12:0)+(v.markets!=='all'?10:0)),why:v.markets==='all'?'Global channel; confirm individual buyer location.':'Matches selected market; audience reach unmeasured.'}))
 .sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
}
export type BuyerSignal={id:string;title:string;sourceUrl:string;market:Market;service:Service;observedAt:string;need:string;responseRoute:string;paid:boolean;open:boolean;verifiedByOwner:boolean};
export function signalEligible(s:BuyerSignal,service:Service,market:Market,now=new Date()):boolean{
 const age=now.getTime()-Date.parse(s.observedAt);
 return s.service===service && (market==='Worldwide'||s.market===market) && s.market!=='Worldwide' && s.paid===true && s.open===true && s.verifiedByOwner===true && !!safeUrl(s.sourceUrl) && !!safeUrl(s.responseRoute) && s.title.trim().length>=3 && s.need.trim().length>=10 && Number.isFinite(age)&&age>=0&&age<=14*86400000;
}
export function validSignal(raw:unknown):raw is BuyerSignal{
 if(!raw||typeof raw!=='object')return false;
 const s=raw as Record<string,unknown>;
 return ['id','title','sourceUrl','market','service','observedAt','need','responseRoute'].every(k=>typeof s[k]==='string'&&String(s[k]).length<=2000)&&Object.hasOwn(SERVICES,String(s.service))&&MARKETS.includes(s.market as Market)&&['paid','open','verifiedByOwner'].every(k=>typeof s[k]==='boolean');
}
export type Draft={id:string;service:Service;market:Market;venueId:string;body:string;url:string;status:'draft'|'approved'|'owner-reported-published';evidence?:string;approvedAt?:string;publishedAt?:string;clicks:number|null;enquiries:number|null;bookings:number|null;cashMinor:number|null;currency:'USD'|'NGN'|'GBP'|'EUR'|'AED';};
export function makeDraft(service:Service,market:Market,venue:Venue,base:string,id:string,signal?:BuyerSignal):Draft|null {
 const url=trackedUrl(base,service,market,venue.id,id); if(!url||venue.cost!==0||!safeUrl(venue.url)||!safeUrl(venue.policy)||!(venue.services==='all'||venue.services.includes(service))||!(venue.markets==='all'||venue.markets.includes(market)))return null;
 if(venue.mode==='reply-only'&&(!signal||!signalEligible(signal,service,market)||safeUrl(signal.sourceUrl)?.hostname!==safeUrl(venue.url)?.hostname))return null;
 const p=SERVICES[service];
 const body=venue.mode==='educational'? `Article outline: ${p.pain}\n\n1. Describe the actual workflow and its problem.\n2. Walk through a working example using synthetic data.\n3. Explain limitations and what to verify.\n4. Include relevant proof and a practical takeaway.\n\nWrite the full original article before submitting; this outline is not a publication-ready advert.` :
 venue.mode==='reply-only'? `Hello, I saw your request about ${signal!.need}.\n\n${p.offer} Could you confirm your current scope, expected outcome and timeline so I can determine whether I can help?\n\nRelevant work: ${url}`:
 `${p.pain}\n\n${p.offer}\n\nIf this is something you are working on, I'd be happy to discuss one specific workflow or requirement.\n\n${url}`;
 return {id,service,market,venueId:venue.id,body,url,status:'draft',clicks:null,enquiries:null,bookings:null,cashMinor:null,currency:'USD'};
}
export function approveDraft(d:Draft):Draft{
 return d.status==='draft'&&d.body.trim()&&safeUrl(d.url)?{...d,status:'approved',approvedAt:new Date().toISOString()}:d;
}
export function recordPublication(d:Draft,evidence:string):Draft{
 const u=safeUrl(evidence);if(d.status!=='approved'||!u)return d;
 const venue=VENUES.find(v=>v.id===d.venueId);if(!venue)return d;
 // A user-entered link is a receipt, not independently verified publication.
 const expected=new URL(venue.url).hostname.replace(/^www\./,'');
 if(venue.mode!=='reply-only'&&venue.mode!=='owned'&&u.hostname.replace(/^www\./,'')!==expected)return d;
 return {...d,status:'owner-reported-published',evidence:u.toString(),publishedAt:new Date().toISOString()};
}
export function nonnegativeInt(raw:string,max=1000000000):number|null{
 if(raw.trim()==='')return null;
 return /^\d+$/.test(raw)&&Number.isSafeInteger(Number(raw))&&Number(raw)<=max?Number(raw):null;
}
