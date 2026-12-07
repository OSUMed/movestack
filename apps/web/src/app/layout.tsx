import type { Metadata } from 'next';
import Script from 'next/script';
import { Providers } from './providers';
import './globals.css';
import { Inter, Lora } from 'next/font/google';
import { cn } from '@/lib/utils';

// Lora for headings and Inter for UI text, the mobile app's pairing.
const loraHeading = Lora({ subsets: ['latin'], variable: '--font-heading' });

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });

export const metadata: Metadata = {
  title: 'MoveKeep',
  description: 'Your movement practice library.',
};

// Sets `data-theme` before first paint, mirroring what next-themes already
// does internally for `.dark` - without this, a saved non-default theme
// would flash as Coastal Night (the CSS-authored default) for one frame
// before React hydrates. `next/script`'s `beforeInteractive` strategy is
// the App-Router-correct way to do this (a plain <script> tag renders
// fine in the static HTML but logs a React warning on every client
// reconciliation, since React doesn't know it's meant to run outside its
// own lifecycle).
const SET_THEME_SCRIPT = `
try {
  var t = localStorage.getItem('movestack:theme');
  if (t) document.documentElement.setAttribute('data-theme', t);
} catch (e) {}
`;

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn('font-sans', inter.variable, loraHeading.variable)}
    >
      <body>
        <Script
          id="set-theme"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: SET_THEME_SCRIPT }}
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
