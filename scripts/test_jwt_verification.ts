import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = createClient(url, anonKey);

async function testTokens() {
  console.log('Testing invalid token:');
  const { data: res1, error: err1 } = await supabase.auth.getUser('invalid.fake.jwt');
  console.log('Result for fake token:', { res1, error: err1?.message, status: err1?.status });

  // Test with a forged HS256 token claiming to be demo user
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({
    sub: 'e46fcab3-fd74-4128-aaba-a7d0e345120c',
    email: 'demo@adintelix.com',
    role: 'authenticated',
    exp: Math.round(Date.now() / 1000) + 3600
  })).toString('base64url');
  const fakeSignature = 'bad_signature_12345';
  const forgedJwt = `${header}.${payload}.${fakeSignature}`;

  console.log('Testing forged JWT token:');
  const { data: res2, error: err2 } = await supabase.auth.getUser(forgedJwt);
  console.log('Result for forged token:', { res2, error: err2?.message, status: err2?.status });
}

testTokens().catch(console.error);
