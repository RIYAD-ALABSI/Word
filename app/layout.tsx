import './globals.css'

import type { Metadata, Viewport } from 'next'

export const viewport: Viewport = {themeColor: '#d7efff'}

export const metadata: Metadata = {
  title: 'Word | Personal Vocabulary',
  manifest: '/manifest.webmanifest',
  icons: {icon: '/word-192.png', apple: '/apple-touch-icon.png'},
  appleWebApp: {capable: true, title: 'Word', statusBarStyle: 'default'},
  description: 'Look up English words, save Arabic meanings, and review your vocabulary.',
}

export default function Layout({children}: {children: React.ReactNode}) {
  return <html lang="en" dir="ltr"><body>{children}</body></html>
}
