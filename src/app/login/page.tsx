'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { login, loginAsTestUser } from './actions';
import { Eye, EyeOff } from 'lucide-react';

function LoginForm() {
  const searchParams = useSearchParams();
  const urlError = searchParams.get('error');
  const urlMessage = searchParams.get('message');

  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(urlError || '');

  useEffect(() => {
    if (urlError) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setErrorMsg(urlError);
      setLoading(false);
    }
  }, [urlError]);

  const handleSignIn = async (e?: React.MouseEvent<HTMLButtonElement> | React.FormEvent) => {
    if (e) {
      e.preventDefault();
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg('Please enter your email address');
      return;
    }

    if (!password) {
      setErrorMsg('Please enter your password');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const formData = new FormData();
      formData.append('email', trimmedEmail);
      formData.append('password', password);

      await login(formData);
    } catch (err: unknown) {
      const error = err as { message?: string; digest?: string };
      // In Next.js, redirect() throws an error with NEXT_REDIRECT digest
      if (error?.message === 'NEXT_REDIRECT' || error?.digest?.includes('NEXT_REDIRECT')) {
        return;
      }
      console.error('Sign in error:', err);
      setErrorMsg(error?.message || 'Invalid email or password');
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-background font-sans">
      {/* Left side - Brand/Info */}
      <div className="hidden lg:flex w-1/2 bg-[var(--color-sidebar-bg)] flex-col justify-between p-12 text-[var(--color-sidebar-fg)] relative overflow-hidden">
        <div className="z-10">
          <Link href="/" aria-label="AdIntelix home" className="flex items-center gap-3 mb-12 hover:opacity-80 transition-opacity">
            <div className="w-10 h-10 rounded-lg bg-indigo-500 flex items-center justify-center text-white font-bold text-xl shadow-lg">
              A
            </div>
            <h1 className="text-2xl font-bold tracking-tight">AdIntelix</h1>
          </Link>
          <h2 className="text-4xl font-bold mb-6 max-w-md leading-tight">Master your market with competitive intelligence.</h2>
          <p className="text-[var(--color-sidebar-muted)] text-lg max-w-md">Join top B2B SaaS teams using AI to uncover competitor strategies and optimize their campaigns.</p>
        </div>
        
        {/* Decorative background element */}
        <div className="absolute top-1/4 right-0 transform translate-x-1/3 opacity-10">
          <svg width="404" height="784" fill="none" viewBox="0 0 404 784"><defs><pattern id="b1e6e422-73f8-40a5-b5f9-2fac7f0e1114" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse"><rect x="0" y="0" width="4" height="4" fill="currentColor"></rect></pattern></defs><rect width="404" height="784" fill="url(#b1e6e422-73f8-40a5-b5f9-2fac7f0e1114)"></rect></svg>
        </div>
      </div>

      {/* Right side - Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 lg:p-12">
        <div className="w-full max-w-md">
          <Link href="/" aria-label="AdIntelix home" className="lg:hidden flex items-center gap-3 mb-8 hover:opacity-80 transition-opacity">
            <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center text-white font-bold text-lg shadow-md">
              A
            </div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">AdIntelix</h1>
          </Link>
          
          <h2 className="text-2xl font-bold mb-2 text-foreground">Welcome back</h2>
          <p className="text-muted-fg mb-8">Enter your credentials to access your account.</p>

          {errorMsg && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {errorMsg}
            </div>
          )}
          
          {urlMessage && !errorMsg && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm">
              {urlMessage}
            </div>
          )}
          
          <form className="space-y-5" onSubmit={handleSignIn}>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5" htmlFor="email">Email address</label>
              <input 
                id="email" 
                name="email" 
                type="email" 
                autoComplete="email"
                required 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="block w-full px-4 py-2.5 bg-surface border border-border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors text-foreground shadow-sm"
                placeholder="you@company.com"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5" htmlFor="password">Password</label>
              <div className="relative">
                <input 
                  id="password" 
                  name="password" 
                  type={showPassword ? "text" : "password"} 
                  autoComplete="current-password"
                  required 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-4 pr-12 py-2.5 bg-surface border border-border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors text-foreground shadow-sm" 
                  placeholder="••••••••"
                />
                <button 
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-fg hover:text-foreground transition-colors"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              <div className="flex justify-end mt-2">
                <Link href="#" className="text-sm font-medium text-indigo-600 hover:text-indigo-500 transition-colors">Forgot password?</Link>
              </div>
            </div>
            <button 
              type="submit" 
              id="signin-btn"
              data-testid="signin-button"
              disabled={loading}
              className="w-full bg-indigo-600 text-white py-2.5 rounded-lg hover:bg-indigo-700 font-medium transition-colors shadow-sm flex justify-center items-center mt-6 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Signing in...
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </form>
          
          <p className="mt-8 text-center text-sm text-muted-fg">
            Don&apos;t have an account? <Link href="/signup" className="font-medium text-indigo-600 hover:text-indigo-500 transition-colors">Sign up</Link>
          </p>
          {process.env.NODE_ENV !== 'production' && (
            <form action={loginAsTestUser} className="mt-4 pt-4 border-t border-border text-center">
              <button
                type="submit"
                data-testid="test-dashboard-button"
                className="inline-flex items-center justify-center w-full py-2.5 px-4 rounded-lg border border-border bg-surface text-foreground hover:bg-surface-hover text-sm font-medium transition-colors cursor-pointer"
              >
                Test Dashboard (Instant Workspace Login) &rarr;
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
