import * as fs from 'fs';
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function main() {
  const state = JSON.parse(fs.readFileSync('.playwright/user.json', 'utf-8'));
  const cookie = state.cookies.find((c: { name: string; value: string }) => c.name.includes('-auth-token'));
  const session = JSON.parse(Buffer.from(cookie.value.slice(7), 'base64').toString('utf-8'));

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data, error } = await supabase.auth.getUser(session.access_token);
  console.log('Real token verified successfully:', data.user ? data.user.id : null, 'Error:', error?.message);
}

main().catch(console.error);
