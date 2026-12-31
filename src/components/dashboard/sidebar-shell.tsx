'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

const ANALYTICS_LINKS: NavItem[] = [
  {
    href: '/dashboard',
    label: 'Overview',
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />,
  },
  {
    href: '/how-it-works',
    label: 'How it Works',
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />,
  },
  {
    href: '/dashboard/organic-reach',
    label: 'Organic Reach',
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3 11l16-7v16L3 13v-2zm4 3l2 6h3l-2-5M22 9v6" />,
  },
  {
    href: '/dashboard/competitor-ads',
    label: 'Competitor Ads',
    icon: (
      <>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
      </>
    ),
  },
  {
    href: '/dashboard/patterns',
    label: 'Ad Patterns',
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />,
  },
  {
    href: '/dashboard/creative-briefs',
    label: 'Creative Briefs',
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />,
  },
  {
    href: '/dashboard/ad-fatigue',
    label: 'Ad Fatigue',
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M13 10V3L4 14h7v7l9-11h-7z" />,
  },
  {
    href: '/dashboard/landing-page-match',
    label: 'Landing Page Match',
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />,
  },
  {
    href: '/dashboard/google-search-terms',
    label: 'Search Terms',
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />,
  },
  {
    href: '/dashboard/icp',
    label: 'ICP Scoring',
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />,
  },
  {
    href: '/dashboard/reports',
    label: 'Reports & Exports',
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />,
  },
];

const SETTINGS_LINKS: NavItem[] = [
  {
    href: '/dashboard/projects',
    label: 'Projects',
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />,
  },
  {
    href: '/dashboard/organizations',
    label: 'Organizations',
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />,
  },
  {
    href: '/dashboard/billing',
    label: 'Billing',
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />,
  },
  {
    href: '/dashboard/integrations/n8n',
    label: 'n8n Automation',
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />,
  },
  {
    href: '/dashboard/integrations/google-ads',
    label: 'Google Ads',
    icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />,
  },
];

function pageTitleFromPath(pathname: string): string {
  const all = [...ANALYTICS_LINKS, ...SETTINGS_LINKS];
  const exact = all.find((item) => item.href === pathname);
  if (exact) return exact.label === 'Overview' ? 'Dashboard Overview' : exact.label;
  return 'Dashboard Overview';
}

export function DashboardShell({
  children,
  logoutForm,
}: {
  children: React.ReactNode;
  logoutForm: React.ReactNode;
}) {
  const pathname = usePathname() || '/dashboard';
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const renderNavGroup = (label: string, items: NavItem[]) => (
    <div>
      <p className="px-2.5 text-[11px] font-medium text-[var(--color-sidebar-muted)] uppercase tracking-wider mb-1.5">
        {label}
      </p>
      <nav aria-label={label} className="space-y-0.5">
        {items.map((item) => {
          const isActive =
            item.href === '/dashboard'
              ? pathname === '/dashboard'
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a5bacb] ${
                isActive
                  ? 'bg-[var(--color-sidebar-hover)] text-[var(--color-sidebar-fg)] border-l-2 border-[#7794ab]'
                  : 'text-[var(--color-sidebar-muted)] hover:bg-[var(--color-sidebar-hover)] hover:text-[var(--color-sidebar-fg)]'
              }`}
            >
              <svg className="w-4 h-4 shrink-0 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {item.icon}
              </svg>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="flex min-h-screen lg:h-screen bg-background text-foreground antialiased font-sans">
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
        />
      )}

      {/* Sidebar Rail (fixed overlay on mobile when open, persistent on lg+) */}
      <aside
        id="dashboard-sidebar"
        className={`fixed inset-y-0 left-0 z-40 w-56 bg-[var(--color-sidebar-bg)] border-r border-[var(--color-sidebar-border)] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 shrink-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 flex items-center justify-between px-4 border-b border-[var(--color-sidebar-border)] shrink-0">
          <Link
            href="/"
            aria-label="AdIntelix home"
            className="flex items-center gap-2.5 hover:opacity-90 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a5bacb] rounded"
          >
            <div className="w-7 h-7 rounded bg-[var(--accent-brand)] flex items-center justify-center text-[#faf9f6] font-display font-semibold text-base">
              A
            </div>
            <span className="text-base font-semibold text-[var(--color-sidebar-fg)] tracking-tight">
              AdIntelix
            </span>
          </Link>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded text-[var(--color-sidebar-muted)] hover:text-white focus-visible:outline-2 focus-visible:outline-[#a5bacb]"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar px-3 py-4 space-y-5">
          {renderNavGroup('Analytics', ANALYTICS_LINKS)}
          {renderNavGroup('Settings', SETTINGS_LINKS)}
        </div>

        <div className="p-3 border-t border-[var(--color-sidebar-border)] bg-[var(--color-sidebar-bg)] shrink-0">
          {logoutForm}
        </div>
      </aside>

      {/* Main Workspace Canvas */}
      <main className="flex-1 flex flex-col min-w-0 lg:h-screen lg:overflow-hidden bg-background">
        <header className="h-14 bg-surface border-b border-border flex items-center justify-between px-4 sm:px-6 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              aria-controls="dashboard-sidebar"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 -ml-1 rounded-md border border-border bg-background text-foreground hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-[var(--accent-brand)]"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h2 className="text-sm sm:text-base font-semibold text-foreground tracking-tight truncate">
              {pageTitleFromPath(pathname)}
            </h2>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline-block text-xs text-muted-fg">Workspace</span>
            <div
              aria-label="Account profile"
              className="w-7 h-7 rounded-full bg-[#eef2f6] border border-[#cbd6e0] flex items-center justify-center text-[var(--accent-brand)] text-xs font-semibold"
            >
              U
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8 custom-scrollbar">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
