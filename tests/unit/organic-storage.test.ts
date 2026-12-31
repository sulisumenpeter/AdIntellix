import {describe,it,expect} from 'vitest';
import {storageEnabled,WorkspaceSchema,SyncSchema} from '@/lib/organic/storage';
import {makeDraft,approveDraft,recordPublication,VENUES} from '@/lib/organic/engine';
const url='https://fixturestaging.supabase.co';
const env={VERCEL_ENV:'preview',ORGANIC_REACH_PERSISTENCE_ENABLED:'true',ORGANIC_REACH_EXPECTED_DB_URL:url,NEXT_PUBLIC_SUPABASE_URL:url};
const draft=makeDraft('automation','Nigeria',VENUES[0],'https://sulisumen.com.ng/','39b4f14f-5338-4d40-9e4e-920be2d39271')!;
describe('isolated workspace store',()=>{
 it('defaults off and fails closed across environments',()=>{expect(storageEnabled({})).toBe(false);expect(storageEnabled(env)).toBe(true);expect(storageEnabled({...env,VERCEL_ENV:'production'})).toBe(false);expect(storageEnabled({...env,NEXT_PUBLIC_SUPABASE_URL:'https://other.supabase.co'})).toBe(false);});
 it('preserves draft evidence and rejects fabricated metrics',()=>{expect(WorkspaceSchema.safeParse({drafts:[draft],signals:[]}).success).toBe(true);expect(WorkspaceSchema.safeParse({drafts:[{...draft,clicks:2}],signals:[]}).success).toBe(false);expect(WorkspaceSchema.safeParse({drafts:[{...draft,status:'owner-reported-published'}],signals:[]}).success).toBe(false);});
 it('allows approved and receipt-bearing records',()=>{const approved=approveDraft(draft);expect(WorkspaceSchema.safeParse({drafts:[approved],signals:[]}).success).toBe(true);const published=recordPublication(approved,'https://www.linkedin.com/posts/example');expect(published.status).toBe('owner-reported-published');expect(WorkspaceSchema.safeParse({drafts:[published],signals:[]}).success).toBe(true);});
 it('rejects unbounded arrays and invalid version',()=>{expect(WorkspaceSchema.safeParse({drafts:Array(201).fill(draft),signals:[]}).success).toBe(false);expect(SyncSchema.safeParse({expectedVersion:-1,data:{drafts:[],signals:[]}}).success).toBe(false);expect(SyncSchema.safeParse({organizationId:'invalid',expectedVersion:0,data:{drafts:[],signals:[]}}).success).toBe(false);});
});
