import { ReactNode } from 'react';
import { logout } from '../login/actions';
import { DashboardShell } from '@/components/dashboard/sidebar-shell';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const logoutForm = (
    <form action={logout}>
      <button
        type="submit"
        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[var(--color-sidebar-muted)] hover:bg-[var(--color-sidebar-hover)] hover:text-[#f29aa3] text-[13px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cea5c0]"
      >
        <svg className="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
        </svg>
        Log out
      </button>
    </form>
  );

  return <DashboardShell logoutForm={logoutForm}>{children}</DashboardShell>;
}
