import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Navbar } from '@/components/layout/Navbar';
import { ServiceWorkerRegistrar } from '@/components/pwa/ServiceWorkerRegistrar';

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export const metadata: Metadata = {
  title: 'GymVision — AI Gym Form Monitoring & Muscle Education',
  description:
    'Aplikasi web & mobile untuk memantau form latihan gym dengan MediaPipe Vision, edukasi spesifik per otot, dan animasi prosedural 2D.',
  manifest: `${basePath}/manifest.json`,
};

export const viewport: Viewport = {
  themeColor: '#090d16',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="dark">
      <body className="min-h-screen bg-[#060a12] text-slate-100 antialiased selection:bg-emerald-500/30">
        <ServiceWorkerRegistrar />
        <Navbar />
        <main className="mx-auto max-w-6xl px-4 pt-6 pb-24 md:pb-12">{children}</main>
      </body>
    </html>
  );
}
