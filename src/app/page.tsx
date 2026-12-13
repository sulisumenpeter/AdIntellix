import Link from 'next/link';
import {
  InteractiveFeaturesIndex,
  InteractivePrivacySection,
  InteractiveWorkspacePreview,
} from '@/components/landing/interactive-sections';

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      <header className="h-16 bg-background/95 border-b border-border flex items-center justify-between px-4 sm:px-8 z-20 sticky top-0">
        <Link
          href="/"
          aria-label="AdIntelix home"
          className="flex items-center gap-2.5 hover:opacity-85 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-brand)] rounded"
        >
          <div className="w-7 h-7 rounded bg-[var(--accent-brand)] flex items-center justify-center text-[#faf9f6] font-display font-semibold text-base">
            A
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground">AdIntelix</h1>
        </Link>

        <nav aria-label="Primary navigation" className="hidden md:flex gap-7 items-center text-sm font-medium">
          <Link
            href="#features"
            className="text-muted-fg hover:text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-brand)] rounded"
          >
            Features
          </Link>
          <Link
            href="#privacy-governance"
            className="text-muted-fg hover:text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-brand)] rounded"
          >
            Privacy
          </Link>
          <Link
            href="/how-it-works"
            className="text-muted-fg hover:text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-brand)] rounded"
          >
            How it Works
          </Link>
          <Link
            href="/pricing"
            className="text-muted-fg hover:text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-brand)] rounded"
          >
            Pricing
          </Link>
        </nav>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <Link
            href="/login"
            className="px-2.5 py-1.5 text-sm font-medium text-foreground hover:text-[var(--accent-brand)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-brand)] rounded"
          >
            Sign In
          </Link>
          <Link
            href="/signup"
            className="px-3.5 py-1.5 bg-[var(--accent-brand)] text-[#faf9f6] rounded-md text-sm font-medium hover:bg-[var(--accent-brand-hover)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-brand)]"
          >
            Get Started
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {/* Editorial Hero Spread */}
        <section className="py-12 sm:py-16 lg:py-20 px-4 sm:px-8 max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 text-left">
              <h2 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-medium tracking-[-0.02em] text-foreground leading-[1.08] mb-4">
                Competitive Ad Intelligence for B2B SaaS
              </h2>
              <p className="text-base sm:text-lg text-muted-fg mb-7 max-w-md leading-relaxed">
                Track rival ads, score creative briefs, and spot fatigue early.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/signup"
                  className="px-5 py-2.5 bg-[var(--accent-brand)] text-[#faf9f6] rounded-md text-sm sm:text-base font-medium hover:bg-[var(--accent-brand-hover)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-brand)]"
                >
                  Start Free Trial
                </Link>
                <Link
                  href="#features"
                  className="px-5 py-2.5 bg-surface border border-border text-foreground rounded-md text-sm sm:text-base font-medium hover:bg-surface-hover transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-brand)]"
                >
                  Explore Features
                </Link>
              </div>
              <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-fg md:hidden">
                <Link href="#features" className="hover:text-foreground underline underline-offset-4">Features</Link>
                <Link href="#privacy-governance" className="hover:text-foreground underline underline-offset-4">Privacy</Link>
                <Link href="/how-it-works" className="hover:text-foreground underline underline-offset-4">How it Works</Link>
                <Link href="/pricing" className="hover:text-foreground underline underline-offset-4">Pricing</Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <figure className="space-y-2">
                <div className="overflow-hidden rounded-lg border border-border bg-surface">
                  <picture>
                    <source media="(max-width: 639px)" srcSet="/images/hero-media-buyer-mobile.webp" />
                    <img
                      src="/images/hero-media-buyer-desktop.webp"
                      alt="Media buyer reviewing campaign brief notes in daylight"
                      width={835}
                      height={640}
                      className="w-full h-auto aspect-[4/3] object-cover object-center block"
                    />
                  </picture>
                </div>
                <figcaption className="text-xs text-muted-fg">
                  Media buyer brief review in daylight.
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        <InteractiveWorkspacePreview />
        <InteractiveFeaturesIndex />
        <InteractivePrivacySection />
      </main>

      <footer className="bg-background border-t border-border py-9 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-muted-fg">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              aria-label="AdIntelix home"
              className="flex items-center gap-2.5 hover:opacity-85 transition-opacity focus-visible:outline-2 focus-visible:outline-[var(--accent-brand)] rounded"
            >
              <div className="w-6 h-6 rounded bg-[var(--accent-brand)] flex items-center justify-center text-[#faf9f6] font-display font-semibold text-xs">
                A
              </div>
              <span className="font-semibold text-foreground">AdIntelix</span>
            </Link>
            <span suppressHydrationWarning>&copy; {new Date().getFullYear()}</span>
          </div>
          <div className="flex gap-6">
            <Link href="#privacy-governance" className="hover:text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-brand)] rounded">Privacy Policy</Link>
            <Link href="#" className="hover:text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-brand)] rounded">Terms</Link>
            <Link href="#" className="hover:text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-brand)] rounded">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
