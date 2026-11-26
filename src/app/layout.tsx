
import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import AppLayout from '@/components/layout/app-layout';
import { cn } from '@/lib/utils';
import { Inter } from 'next/font/google';
import { ThemeProvider } from '@/components/theme-provider';
import { Analytics } from "@vercel/analytics/next"

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

const siteUrl = process.env.SITE_URL || 'https://pixelstudiotools.vercel.app';

export const metadata: Metadata = {
  title: 'PixelStudio - Free Online Image & File Tools',
  description: 'A collection of free, client-side tools for image and file manipulation. Convert, edit, and optimize your files securely in your browser.',
  metadataBase: new URL(siteUrl),
  manifest: '/manifest.json',
  verification: {
    google: 'r6UvpAi_sOxqo2KPO1LByWNFE2v56FgnbKCnOWh3EyI',
  },
  icons: {
    icon: '/favicon.ico',
    apple: '/apple-icon.png',
  },
  appleWebApp: {
    title: "PixelStudio",
    capable: true,
    statusBarStyle: "default",
  },
  openGraph: {
    title: 'PixelStudio - Free Online Image & File Tools',
    description: 'A suite of powerful, free, and privacy-focused tools for file manipulation. All processing happens in your browser.',
    url: siteUrl,
    siteName: 'PixelStudio',
    images: [
      {
        url: `${siteUrl}/og-image.png`,
        width: 1200,
        height: 630,
        alt: 'PixelStudio - All-in-one Digital Toolkit',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PixelStudio - Free Online Image & File Tools',
    description: 'A suite of powerful, free, and privacy-focused tools for file manipulation. All processing happens in your browser.',
    images: [`${siteUrl}/og-image.png`],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
      </head>
      <body className={cn("font-body antialiased", inter.variable)}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <AppLayout>
            {children}
          </AppLayout>
          <Toaster />
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
