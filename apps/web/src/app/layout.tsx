import type { Metadata } from 'next';
import { Public_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import { SiteNav } from '@/components/site-nav';
import './globals.css';

const publicSans = Public_Sans({ subsets: ['latin'], variable: '--font-public-sans' });

export const metadata: Metadata = {
  title: 'Borrowing power calculator',
  description: 'Compare what each lender would lend one client, and ask why the numbers differ.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-AU" className={publicSans.variable}>
      <body>
        <SiteNav />
        <main className="mx-auto max-w-[100rem] px-3 pt-4 pb-24 sm:px-6 lg:pb-10 print:p-0">{children}</main>
      </body>
    </html>
  );
}
