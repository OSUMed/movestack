import type { Metadata } from 'next';
import { Providers } from './providers';
import './globals.css';
import { Inter, Geist } from 'next/font/google';
import { cn } from '@/lib/utils';

const geistHeading = Geist({ subsets: ['latin'], variable: '--font-heading' });

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });

export const metadata: Metadata = {
  title: 'MoveStack',
  description: 'Your movement practice library.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn('font-sans', inter.variable, geistHeading.variable)}
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
