import {NextRequest,NextResponse} from 'next/server';
import {getSessionUser} from '@/lib/authorization';
import {MAX_WORKSPACE_BYTES,SyncSchema,storageEnabled} from '@/lib/organic/storage';
import {z} from 'zod';
import {boundedText} from '@/lib/organic/n8n-source';

const TABLE='organic_reach_workspaces';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});

/** Owner/admin-only, with the authenticated user client and RLS as a second boundary. */
async function session(requested:string|null){
 const {supabase,user}=await getSessionUser();
 if(!storageEnabled())return {error:'Cloud sync is not configured for an isolated preview database.',status:503} as const;
 if(requested&&!z.string().uuid().safeParse(requested).success)return {error:'Invalid workspace.',status:400} as const;
 let query=supabase.from('organization_members').select('organization_id').eq('user_id',user.id).in('role',['owner','admin']).limit(2);
 if(requested)query=query.eq('organization_id',requested);
 const {data,error}=await query;
 if(error)return {error:'Workspace lookup failed.',status:503} as const;
 if(!data?.length||(!requested&&data.length!==1))return {error:'Select an authorized organization.',status:403} as const;
 return {supabase,userId:user.id,orgId:String(data[0].organization_id)} as const;
}
export async function GET(req:NextRequest){
 try {
  const s=await session(req.nextUrl.searchParams.get('organizationId'));
  if('error'in s)return reply({error:s.error},s.status);
  const {data,error}=await s.supabase.from(TABLE).select('version,data,updated_at').eq('organization_id',s.orgId).eq('user_id',s.userId).maybeSingle();
  if(error)return reply({error:'Cloud storage unavailable. Keep your local copy.'},503);
  return reply({organizationId:s.orgId,record:data??null});
 }catch{return reply({error:'Sign in required.'},401);}
}
export async function PUT(req:NextRequest){
 try{
  if(!storageEnabled())return reply({error:'Cloud sync is not configured for an isolated preview database.'},503);
  if(Number(req.headers.get('content-length')||0)>MAX_WORKSPACE_BYTES)return reply({error:'Workspace export exceeds size limit.'},413);
  const {user}=await getSessionUser(); if(!user.id)return reply({error:'Sign in required.'},401);
  let raw:string;try{raw=await boundedText(new Response(req.body),MAX_WORKSPACE_BYTES);}catch{return reply({error:'Workspace export exceeds size limit or is empty.'},413);}
  let body:unknown;try{body=JSON.parse(raw);}catch{return reply({error:'Invalid JSON.'},400);}
  const parsed=SyncSchema.safeParse(body);if(!parsed.success)return reply({error:'Invalid workspace evidence or metrics.'},400);
  const {organizationId,expectedVersion,data}=parsed.data;
  const s=await session(organizationId??null);if('error'in s)return reply({error:s.error},s.status);
  if(expectedVersion===0){
   const {data:row,error}=await s.supabase.from(TABLE).insert({organization_id:s.orgId,user_id:s.userId,version:1,data}).select('version,updated_at').single();
   if(error?.code==='23505')return reply({error:'A saved version already exists. Load it first to avoid overwriting records.'},409);
   if(error||!row)return reply({error:'Cloud storage unavailable. Keep your local copy.'},503);
   return reply({organizationId:s.orgId,record:row},201);
  }
  const {data:row,error}=await s.supabase.from(TABLE).update({version:expectedVersion+1,data,updated_at:new Date().toISOString()}).eq('organization_id',s.orgId).eq('user_id',s.userId).eq('version',expectedVersion).select('version,updated_at').maybeSingle();
  if(error)return reply({error:'Cloud storage unavailable. Keep your local copy.'},503);
  if(!row)return reply({error:'Saved version changed. Load it first; your local records were not overwritten.'},409);
  return reply({organizationId:s.orgId,record:row});
 }catch{return reply({error:'Sign in required.'},401);}
}
