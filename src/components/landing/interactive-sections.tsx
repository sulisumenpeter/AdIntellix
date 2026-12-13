'use client';

import React, { useState } from 'react';
import Link from 'next/link';

interface WorkspaceTab {
  id: 'overview' | 'patterns' | 'fatigue';
  label: string;
  url: string;
  caption: string;
  desktopImg: string;
  mobileImg: string;
  alt: string;
}

const WORKSPACE_TABS: WorkspaceTab[] = [
  {
    id: 'overview',
    label: 'Overview',
    url: 'app.adintelix.com/dashboard',
    caption: 'Cross-project signal overview.',
    desktopImg: '/images/product-dashboard-desktop.webp',
    mobileImg: '/images/product-dashboard-mobile.webp',
    alt: 'AdIntelix Overview screen showing tracked ads, patterns, fatigue alerts, and recent activity',
  },
  {
    id: 'patterns',
    label: 'Ad Patterns',
    url: 'app.adintelix.com/dashboard/patterns',
    caption: 'Recurring hooks, offers, and calls to action.',
    desktopImg: '/images/product-patterns-desktop.webp',
    mobileImg: '/images/product-patterns-desktop.webp',
    alt: 'AdIntelix Ad Patterns view comparing recurring hooks, offers, CTAs, and messaging themes',
  },
  {
    id: 'fatigue',
    label: 'Ad Fatigue',
    url: 'app.adintelix.com/dashboard/ad-fatigue',
    caption: 'Early lifecycle wear indicators before performance fades.',
    desktopImg: '/images/product-fatigue-desktop.webp',
    mobileImg: '/images/product-fatigue-desktop.webp',
    alt: 'AdIntelix Ad Fatigue view tracking creative longevity and lifecycle status',
  },
];

export function InteractiveWorkspacePreview() {
  const [activeId, setActiveId] = useState<WorkspaceTab['id']>('overview');
  const current = WORKSPACE_TABS.find((t) => t.id === activeId) || WORKSPACE_TABS[0];

  return (
    <section id="workspace-preview" aria-label="Workspace preview" className="py-12 sm:py-16 bg-surface border-t border-border px-4 sm:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <p className="text-sm font-semibold text-foreground">Workspace</p>
            <p className="text-xs text-muted-fg mt-0.5">{current.caption}</p>
          </div>
          <div role="tablist" aria-label="Workspace views" className="inline-flex rounded-md border border-border bg-background p-0.5 self-start sm:self-auto">
            {WORKSPACE_TABS.map((tab) => {
              const selected = tab.id === activeId;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveId(tab.id)}
                  className={`px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-brand)] ${
                    selected
                      ? 'bg-[var(--accent-brand)] text-[#faf9f6]'
                      : 'text-muted-fg hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-background overflow-hidden">
          <div className="h-8 bg-[var(--bg-subtle)] border-b border-border px-3 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#c5cdd4]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#c5cdd4]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#c5cdd4]" />
            <span className="ml-2 text-[11px] font-mono text-muted-fg truncate">{current.url}</span>
          </div>
          <picture key={current.id}>
            <source media="(max-width: 639px)" srcSet={current.mobileImg} />
            <img
              src={current.desktopImg}
              alt={current.alt}
              width={1360}
              height={840}
              className="w-full h-auto block transition-opacity duration-200"
            />
          </picture>
        </div>
      </div>
    </section>
  );
}

const FEATURES = [
  {
    num: '01',
    title: 'Competitor Intelligence',
    summary: 'Track competitor spend, creatives, and recurring strategies across networks.',
    href: '/dashboard/competitor-ads',
  },
  {
    num: '02',
    title: 'Creative Scoring',
    summary: 'Evaluate campaign briefs on hook, offer, and CTA strength before launch.',
    href: '/dashboard/creative-briefs',
  },
  {
    num: '03',
    title: 'Fatigue Detection',
    summary: 'Spot creative wear early and prioritize timely ad refreshes.',
    href: '/dashboard/ad-fatigue',
  },
];

export function InteractiveFeaturesIndex() {
  const [selectedIdx, setSelectedIdx] = useState(0);

  return (
    <section id="features" className="py-14 sm:py-18 bg-background border-t border-border px-4 sm:px-8">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-8 lg:gap-14 items-start">
        <div className="lg:col-span-5">
          <h3 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-foreground mb-2">
            Built to win.
          </h3>
          <p className="text-sm sm:text-base text-muted-fg max-w-sm">
            Focused tools for modern marketing teams.
          </p>
        </div>

        <div className="lg:col-span-7 border-t border-b border-border divide-y divide-border">
          {FEATURES.map((feat, idx) => {
            const isOpen = idx === selectedIdx;
            return (
              <div key={feat.num} className="py-4">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setSelectedIdx(idx)}
                  className="w-full text-left flex items-center justify-between gap-4 py-1 cursor-pointer group focus-visible:outline-2 focus-visible:outline-[var(--accent-brand)] rounded"
                >
                  <div className="flex items-baseline gap-4 min-w-0">
                    <span className="font-mono text-xs text-[var(--accent-brand)] tabular-nums shrink-0">
                      {feat.num}
                    </span>
                    <h4
                      className={`text-base sm:text-lg font-semibold transition-colors ${
                        isOpen ? 'text-[var(--accent-brand)]' : 'text-foreground group-hover:text-[var(--accent-brand)]'
                      }`}
                    >
                      {feat.title}
                    </h4>
                  </div>
                  <span className="text-xs font-mono text-muted-fg shrink-0">
                    {isOpen ? 'Active' : '+'}
                  </span>
                </button>
                {isOpen && (
                  <div className="pl-8 pt-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-sm text-muted-fg">{feat.summary}</p>
                    <Link
                      href={feat.href}
                      className="text-xs font-medium text-[var(--accent-brand)] hover:underline shrink-0"
                    >
                      Open tool &rarr;
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const PRIVACY_PILLARS = [
  {
    id: 'isolation',
    label: 'Isolation',
    title: 'Database-Enforced Tenant Isolation',
    detail: 'Server-verified membership and project scoping on every request.',
    category: 'Inbound Leads & ICP',
    control: 'Organization-scoped access and role-gated exports',
    outcome: 'Isolated client pipelines',
  },
  {
    id: 'tokens',
    label: 'Tokens',
    title: 'Encrypted & Read-Only Connections',
    detail: 'Vault encryption at rest with read-only permissions and masked API responses.',
    category: 'Ad Account Tokens',
    control: 'Encrypted at rest, server-side access only',
    outcome: 'Zero browser exposure',
  },
  {
    id: 'ai',
    label: 'AI Guard',
    title: 'AI Ownership & Input Sanitization',
    detail: 'Sanitized copy isolated from system prompts with zero cross-tenant model training.',
    category: 'Creative Briefs & Copy',
    control: 'Sanitized, instruction-isolated evaluation',
    outcome: 'No cross-tenant sharing',
  },
  {
    id: 'access',
    label: 'Access',
    title: 'Role Controls & Network Boundaries',
    detail: 'Owner/admin gates on connections and public-web-only URL checks.',
    category: 'Billing & Entitlements',
    control: 'Signed event checks and role gates',
    outcome: 'Tamper-resistant tiers',
  },
];

export function InteractivePrivacySection() {
  const [activeId, setActiveId] = useState('isolation');
  const [showMatrix, setShowMatrix] = useState(false);

  const selected = PRIVACY_PILLARS.find((p) => p.id === activeId) || PRIVACY_PILLARS[0];

  return (
    <section id="privacy-governance" className="py-14 sm:py-18 bg-surface border-t border-border px-4 sm:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <h3 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-foreground mb-2">
              Privacy &amp; Governance
            </h3>
            <p className="text-sm text-muted-fg mb-5">
              Tenant-isolated by default at every layer.
            </p>
            <button
              type="button"
              aria-expanded={showMatrix}
              onClick={() => setShowMatrix((prev) => !prev)}
              className="px-3.5 py-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground hover:bg-surface-hover transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-brand)]"
            >
              {showMatrix ? 'Hide Lifecycle Matrix' : 'View Lifecycle Matrix'}
            </button>
          </div>

          <div className="lg:col-span-7">
            <div role="tablist" aria-label="Privacy controls" className="flex flex-wrap gap-2 mb-4">
              {PRIVACY_PILLARS.map((p) => {
                const isSelected = p.id === activeId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveId(p.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-brand)] ${
                      isSelected
                        ? 'bg-[var(--accent-brand)] text-[#faf9f6] border-[var(--accent-brand)]'
                        : 'bg-background text-muted-fg border-border hover:text-foreground'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <div className="p-5 rounded-lg border border-border bg-background">
              <h4 className="text-base font-semibold text-foreground mb-1">{selected.title}</h4>
              <p className="text-sm text-muted-fg">{selected.detail}</p>
            </div>
          </div>
        </div>

        {showMatrix && (
          <div className="mt-8 bg-background rounded-lg border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border bg-[var(--bg-subtle)] text-[11px] text-muted-fg font-semibold uppercase tracking-wider">
                    <th className="py-2.5 px-4">Data Category</th>
                    <th className="py-2.5 px-4">Control</th>
                    <th className="py-2.5 px-4">Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {PRIVACY_PILLARS.map((row) => (
                    <tr key={row.id}>
                      <td className="py-3 px-4 font-medium text-foreground">{row.category}</td>
                      <td className="py-3 px-4 text-muted-fg">{row.control}</td>
                      <td className="py-3 px-4 text-muted-fg">{row.outcome}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
