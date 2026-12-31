import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/authorization';
import { SERVICES, type Service } from '@/lib/organic/engine';
import { N8N_FEED, MAX_FEED_BYTES, screenFeed } from '@/lib/organic/discovery';

export async function GET(req: NextRequest) {
  try { await getSessionUser(); } catch { return NextResponse.json({error:'Sign in required'}, {status:401}); }
  const service=req.nextUrl.searchParams.get('service');
  if(!service||!Object.hasOwn(SERVICES,service))return NextResponse.json({error:'Select a valid service'}, {status:400});
  // No arbitrary endpoint, no paid provider, and no user or campaign data sent to the forum.
  try {
    const res=await fetch(N8N_FEED,{redirect:'error',signal:AbortSignal.timeout(8000),next:{revalidate:600},headers:{Accept:'application/rss+xml, application/xml, text/xml'}});
    if(!res.ok||!res.body)return NextResponse.json({error:'Live source unavailable. Use reviewed venues and existing evidence.'},{status:503});
    const length=Number(res.headers.get('content-length')||0);
    if(length>MAX_FEED_BYTES)return NextResponse.json({error:'Source response too large'},{status:503});
    const reader=res.body.getReader();let bytes=0;let xml='';const decoder=new TextDecoder();
    while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>MAX_FEED_BYTES){await reader.cancel();return NextResponse.json({error:'Source response too large'},{status:503});}xml+=decoder.decode(value,{stream:true});}xml+=decoder.decode();
    if(!/<rss\b/i.test(xml)||/<!DOCTYPE|<!ENTITY/i.test(xml))return NextResponse.json({error:'Unexpected source response'},{status:503});
    const candidates=screenFeed(xml,service as Service);
    return NextResponse.json({source:N8N_FEED,screenedAt:new Date().toISOString(),candidates,verificationRequired:true});
  }catch{return NextResponse.json({error:'Live source unavailable. Use reviewed venues and existing evidence.'},{status:503});}
}
