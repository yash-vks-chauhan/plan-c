import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import '@fontsource-variable/manrope/wght.css'
import '@fontsource-variable/ibm-plex-sans/wght.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './globals.css'
import './panels.css'
import './research.css'
import './responsive.css'

export const metadata: Metadata = {
  title: 'Plan C · NYC elevator maintenance lab',
  description:
    'What happens when your backup plan fails? Test real New York subway elevator work, replay reported outages and build a verified maintenance proposal.',
  metadataBase: new URL('https://plan-c-transit.vercel.app'),
  openGraph: {
    title: 'Plan C · What happens when your backup plan fails?',
    description:
      'Find hidden conflicts in New York subway elevator maintenance and test the alternatives.',
    images: [
      {
        url: '/cover.png',
        width: 1600,
        height: 840,
        alt: 'Plan C station diagram with one complete subway elevator pair',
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
              "try{if(localStorage.getItem('pc-theme')==='dark')document.documentElement.dataset.theme='dark'}catch{}",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  )
}
