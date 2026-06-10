import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta' });
const jetbrains = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains' });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'https://vaanihq.in'),
  title: { default: 'Vaani HQ — AI captions in 7 Indian languages', template: '%s · Vaani HQ' },
  description:
    'Generate, translate, and schedule social content that sounds natural — not machine-translated — in Hindi, Kannada, Tamil, Telugu, Malayalam, Bengali, and Marathi.',
  icons: { icon: '/favicon.svg', apple: '/icon.svg' },
  openGraph: {
    title: 'Vaani HQ — Vernacular Content Platform for Indian Creators',
    description: 'AI captions, translation, scheduling, and creator intelligence in 7 Indian languages.',
    url: 'https://vaanihq.in',
    siteName: 'Vaani HQ',
    locale: 'en_IN',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable} ${jetbrains.variable}`}>
      <body>{children}</body>
    </html>
  );
}
