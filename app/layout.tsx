import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import '@fontsource-variable/manrope/wght.css'
import '@fontsource-variable/ibm-plex-sans/wght.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './globals.css'
import './panels.css'
import './research.css'
import './responsive.css'
import './studio.css'

export const metadata: Metadata = {
  title: 'Plan C · NYC elevator maintenance lab',
  description:
    'What happens when your backup plan fails? Follow two riders in a 3D New York subway station, explore live L train reports and test real elevator work schedules.',
  metadataBase: new URL('https://plan-c-transit.vercel.app'),
  openGraph: {
    title: 'Plan C · What happens when your backup plan fails?',
    description: 'Ride through two maintenance schedules in 3D and see which one keeps an exit open.',
    images: [
      {
        url: '/cover.png',
        width: 1600,
        height: 840,
        alt: 'Three-level model of 14 St / 6 Av with one complete subway elevator pair',
      },
    ],
  },
  twitter: { card: 'summary_large_image', images: ['/cover.png'] },
  icons: { icon: '/mark.svg' },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, colorScheme: 'light dark' }
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('pc-theme')!=='light')document.documentElement.dataset.theme='dark'}catch{}",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  )
}
