import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {NextRequest} from 'next/server';
import {getSessionUser} from '../../src/lib/authorization';
import {GET} from '../../src/app/api/organic-reach/discover/route';
import {N8N_FEED} from '../../src/lib/organic/discovery';
vi.mock('../../src/lib/authorization',()=>({getSessionUser:vi.fn()}));
const req=(s:string)=>new NextRequest('https://app.example.org/api/organic-reach/discover?service='+encodeURIComponent(s));
describe('authenticated free source API',()=>{
 beforeEach(()=>{vi.clearAllMocks();vi.mocked(getSessionUser).mockResolvedValue({user:{id:'fixture'},supabase:{} as never});});
 afterEach(()=>vi.unstubAllGlobals());
 it('blocks unauthenticated access without fetching',async()=>{vi.mocked(getSessionUser).mockRejectedValueOnce(new Error('Unauthorized'));const f=vi.fn();vi.stubGlobal('fetch',f);expect((await GET(req('automation'))).status).toBe(401);expect(f).not.toHaveBeenCalled();});
 it('rejects arbitrary service input before network request',async()=>{const f=vi.fn();vi.stubGlobal('fetch',f);expect((await GET(req('https://evil.example.org'))).status).toBe(400);expect(f).not.toHaveBeenCalled();});
 it('returns only bounded candidate fields from fixed RSS, not qualified leads',async()=>{const payload='<rss><channel><item><title>Hiring for workflow automation</title><link>https://community.n8n.io/t/sample/12345</link><pubDate>'+new Date(Date.now()-1000).toUTCString()+'</pubDate><description>Paid project</description></item></channel></rss>';const f=vi.fn().mockResolvedValue(new Response(payload,{status:200}));vi.stubGlobal('fetch',f);const r=await GET(req('automation'));expect(r.status).toBe(200);const json=await r.json();expect(json.candidates).toHaveLength(1);expect(json.verificationRequired).toBe(true);expect(f.mock.calls[0][0]).toBe(N8N_FEED);expect(json.candidates[0]).not.toHaveProperty('verifiedByOwner');});
 it('fails closed on rate limit, blocked or malformed feed',async()=>{const f=vi.fn().mockResolvedValueOnce(new Response('blocked',{status:403})).mockResolvedValueOnce(new Response('<html>login</html>',{status:200}));vi.stubGlobal('fetch',f);expect((await GET(req('automation'))).status).toBe(503);expect((await GET(req('automation'))).status).toBe(503);});
});
