import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/authorization';
import { SERVICES, type Service } from '@/lib/organic/engine';
import { N8N_FEED, screenFeed } from '@/lib/organic/discovery';
import {readDiscoveryFeed} from '@/lib/organic/n8n-source';

export async function GET(req: NextRequest) {
  try { await getSessionUser(); } catch { return NextResponse.json({error:'Sign in required'}, {status:401}); }
  const service=req.nextUrl.searchParams.get('service');
  if(!service||!Object.hasOwn(SERVICES,service))return NextResponse.json({error:'Select a valid service'}, {status:400});
  // Fixed feed and optional verified staging-only n8n receipt; no sensitive data, no paid provider.
  try {
    const {xml,provider}=await readDiscoveryFeed();
    const candidates=screenFeed(xml,service as Service);
    return NextResponse.json({source:N8N_FEED,provider,screenedAt:new Date().toISOString(),candidates,verificationRequired:true});
  }catch{return NextResponse.json({error:'Live source unavailable. Use reviewed venues and existing evidence.'},{status:503});}
}
