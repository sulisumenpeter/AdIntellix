import * as crypto from 'crypto';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

// In Supabase, the JWT secret is either an explicit secret or derived from the project
// Let's check if we can verify tokens via Supabase Auth client directly
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

async function check() {
  console.log('Testing Supabase getUser with empty token:');
  const r1 = await supabase.auth.getUser('');
  console.log('Empty token error:', r1.error?.message);

  console.log('Testing Supabase getUser with forged token:');
  const forged = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0In0.fake_sig';
  const r2 = await supabase.auth.getUser(forged);
  console.log('Forged token error:', r2.error?.message, 'status:', r2.error?.status);
}

check().catch(console.error);
