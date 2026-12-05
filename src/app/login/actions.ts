'use server'

import fs from 'fs'
import path from 'path'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

function getDevTestCredentials(): { email: string; password: string } | null {
  if (process.env.NODE_ENV === 'production') {
    return null
  }

  let email = process.env.E2E_TEST_EMAIL || ''
  let password = process.env.E2E_TEST_PASSWORD || ''

  if (!email || !password) {
    try {
      const envTestPath = path.resolve(process.cwd(), '.env.test')
      if (fs.existsSync(envTestPath)) {
        const lines = fs.readFileSync(envTestPath, 'utf8').split(/\r?\n/)
        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed || trimmed.startsWith('#')) continue
          const eqIdx = trimmed.indexOf('=')
          if (eqIdx === -1) continue
          const key = trimmed.slice(0, eqIdx).trim()
          const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '')
          if (key === 'E2E_TEST_EMAIL' && !email) email = val
          if (key === 'E2E_TEST_PASSWORD' && !password) password = val
        }
      }
    } catch {
      return null
    }
  }

  if (!email || !password) return null
  return { email, password }
}

function formatSupabaseAuthError(error: { message?: string; status?: number }, prefix?: string): string {
  const isUnreachable = error.status === 0 || error.message === 'fetch failed';
  const detail = isUnreachable
    ? 'Unable to reach Supabase Auth (verify NEXT_PUBLIC_SUPABASE_URL in .env.local).'
    : (error.message || 'Invalid credentials');
  return prefix ? `${prefix}: ${detail}` : detail;
}

export async function login(formData: FormData) {
  const supabase = await createClient()

  const email = ((formData.get('email') as string) || '').trim()
  const password = (formData.get('password') as string) || ''

  if (!email || !password) {
    redirect('/login?error=Email and password are required')
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    console.error('Supabase login error:', error);
    redirect(`/login?error=${encodeURIComponent(formatSupabaseAuthError(error))}`)
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function loginAsTestUser() {
  if (process.env.NODE_ENV === 'production') {
    redirect('/login?error=Test login is disabled in production')
  }

  const creds = getDevTestCredentials()
  if (!creds) {
    redirect('/login?error=Test user credentials are not configured in .env.test')
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(creds)

  if (error) {
    console.error('Supabase test login error:', error)
    redirect(`/login?error=${encodeURIComponent(formatSupabaseAuthError(error, 'Test login failed'))}`)
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
