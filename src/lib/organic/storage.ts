import {z} from 'zod';
import { SERVICES, MARKETS, VENUES,safeUrl, type Draft, type BuyerSignal } from './engine';
const ServiceSchema=z.enum(Object.keys(SERVICES) as [keyof typeof SERVICES,...(keyof typeof SERVICES)[]]);
const MarketSchema=z.enum(MARKETS);
const SafeUrlSchema=z.string().max(2000).refine(v=>!!safeUrl(v),'Use a permitted HTTPS URL');
const DateSchema=z.iso.datetime({offset:true});
const Metric=z.number().int().min(0).max(1000000000).nullable();
const DraftSchema=z.object({
 id:z.string().uuid(),service:ServiceSchema,market:MarketSchema,venueId:z.string().refine(id=>VENUES.some(v=>v.id===id)),body:z.string().max(5000),url:SafeUrlSchema,
 status:z.enum(['draft','approved','owner-reported-published']),evidence:SafeUrlSchema.optional(),approvedAt:DateSchema.optional(),publishedAt:DateSchema.optional(),
 clicks:Metric,enquiries:Metric,bookings:Metric,cashMinor:Metric,currency:z.enum(['USD','NGN','GBP','EUR','AED']),
}).strict().superRefine((d,ctx)=>{
 if(d.status!=='draft'&&!d.approvedAt)ctx.addIssue({code:'custom',message:'Approved draft needs an approval timestamp'});
 if(d.status==='owner-reported-published'&&(!d.evidence||!d.publishedAt))ctx.addIssue({code:'custom',message:'Reported publication needs a receipt and timestamp'});
 if(d.status!=='owner-reported-published'&&(d.evidence||d.publishedAt||[d.clicks,d.enquiries,d.bookings,d.cashMinor].some(x=>x!==null)))ctx.addIssue({code:'custom',message:'Metrics require an owner-reported publication'});
});
const SignalSchema=z.object({
 id:z.string().max(100),title:z.string().min(3).max(220),sourceUrl:SafeUrlSchema,market:MarketSchema,service:ServiceSchema,observedAt:DateSchema,
 need:z.string().max(1000),responseRoute:SafeUrlSchema,paid:z.boolean(),open:z.boolean(),verifiedByOwner:z.boolean()
}).strict();
export type WorkspaceData={drafts:Draft[];signals:BuyerSignal[]};
export const WorkspaceSchema=z.object({drafts:z.array(DraftSchema).max(200),signals:z.array(SignalSchema).max(200)}).strict();
export const SyncSchema=z.object({organizationId:z.string().uuid().optional(),expectedVersion:z.number().int().min(0).max(1000000000),data:WorkspaceSchema}).strict();
export const MAX_WORKSPACE_BYTES=240*1024;

/** Disabled by default. Does not create or alter a database. Exact isolated preview DB must be configured deliberately. */
export function storageEnabled(env:Record<string,string|undefined>=process.env):boolean{
 return env.VERCEL_ENV==='preview'&&env.ORGANIC_REACH_PERSISTENCE_ENABLED==='true'&&!!env.ORGANIC_REACH_EXPECTED_DB_URL&&env.ORGANIC_REACH_EXPECTED_DB_URL===env.NEXT_PUBLIC_SUPABASE_URL&&/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(env.ORGANIC_REACH_EXPECTED_DB_URL);
}
