import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Providers } from '../components/providers';
import './globals.css';

export const metadata: Metadata = { title: 'İş Takibi', description: 'Görevler, firma takibi ve iş raporları', manifest: '/manifest.json', appleWebApp: { capable: true }, icons: { icon: '/icon-192.png', apple: '/icon-192.png' } };
export const viewport: Viewport = { themeColor: '#132238' };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="tr" data-type="software" data-radius="soft" data-buttons="solid" data-motion="" suppressHydrationWarning>
    <head><meta name="page-type" content="software" /><meta name="site-kind" content="software" />
      <link rel="stylesheet" href="/assets/motion/motion.css" />
      <Script id="taste-motion-start" strategy="beforeInteractive">{`document.documentElement.classList.add('m-enter');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700)`}</Script>
    </head>
    <body><Providers>{children}</Providers><Script src="/assets/motion/motion.js" type="module" strategy="afterInteractive" /></body>
  </html>;
}
