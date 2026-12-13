import type { Metadata, Viewport } from 'next';
import { Toaster } from '@/components/ui/sonner';
import { AppProvider } from '@/context/AppContext';
import { getSiteUrl, SITE_NAME, THEME_COLOR } from '@/lib/site';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  // Staff screens use the default; the public menu sets its own title.
  title: { default: `${SITE_NAME} POS`, template: `%s | ${SITE_NAME}` },
  description: 'Urban Spice point of sale, kitchen and order management.',
  applicationName: SITE_NAME,
  formatDetection: { telephone: true, address: false, email: false },
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
  },
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="bg-slate-950 text-slate-100 antialiased selection:bg-amber-500 selection:text-slate-950">
        <AppProvider>{children}</AppProvider>
        <Toaster />
      </body>
    </html>
  );
}
