'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const PAGES = [
  { href: '/', label: 'Calculator' },
  { href: '/scenarios', label: 'Saved' },
  { href: '/lenders', label: 'Lenders' },
];

export function SiteNav() {
  const pathname = usePathname();
  return (
    <header className="bg-brand-dark text-white print:hidden">
      <div className="mx-auto flex max-w-[100rem] items-center justify-between gap-4 px-3 sm:px-6">
        <Link href="/" className="py-3 text-sm font-bold whitespace-nowrap sm:text-base">
          Borrowing power
        </Link>
        <nav aria-label="Main" className="flex">
          {PAGES.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? 'page' : undefined}
              className="border-b-2 border-transparent px-2 py-3 sm:px-3 text-sm text-white/75 hover:text-white aria-[current=page]:border-white aria-[current=page]:font-semibold aria-[current=page]:text-white"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
