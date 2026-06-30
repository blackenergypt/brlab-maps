import type { Metadata, Viewport } from 'next'
import { Outfit } from 'next/font/google'
import 'mapbox-gl/dist/mapbox-gl.css'
import './globals.css'

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['300', '400', '600'],
  variable: '--font-outfit',
})

export const metadata: Metadata = {
  title: 'BRLab Maps — Monitoramento Satélite',
  description: 'Plataforma de monitoramento geoespacial em tempo real.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="h-full">
      <body className={`${outfit.variable} font-[family-name:var(--font-outfit)] h-full bg-black text-white antialiased`}>
        {children}
      </body>
    </html>
  )
}
