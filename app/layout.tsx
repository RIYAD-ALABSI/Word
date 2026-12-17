import './globals.css'

export const metadata = {
  title: 'Word | Personal Vocabulary',
  description: 'Look up English words, save Arabic meanings, and review your vocabulary.',
}

export default function Layout({children}: {children: React.ReactNode}) {
  return <html lang="en" dir="ltr"><body>{children}</body></html>
}
