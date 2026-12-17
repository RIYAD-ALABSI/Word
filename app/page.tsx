'use client'

import {useCallback, useEffect, useState} from 'react'

type Entry = {word: string; meaning: string}
type View = 'search' | 'saved' | 'review'
type WordStore = 'checking' | 'account' | 'device'
const deviceKey = 'mufrada:words:device:v1'

const examples: Record<string, string> = {
  journey: 'رِحلة', curious: 'فُضولي', brave: 'شُجاع', calm: 'هادئ، ساكن',
  dream: 'حُلم', hope: 'أمل، يأمل', wonder: 'يتعجّب، يتساءل', learn: 'يتعلّم، يحفظ',
  beat: 'يهزم، ينبض، يضرب', spill: 'يُريق، يَدلق',
  beating: 'يَنبض أو يَضرب، بحسب السياق', spilt: 'أراقَ، دَلَقَ',
}

const valid = /^[a-z][a-z '’-]{0,79}$/
function isEntry(value: unknown): value is Entry {
  if (!value || typeof value !== 'object') return false
  const entry = value as Partial<Entry>
  return typeof entry.word === 'string' && valid.test(entry.word) && typeof entry.meaning === 'string' && entry.meaning.length <= 500
}
function readDeviceWords(): Entry[] {
  const raw = window.localStorage.getItem(deviceKey)
  if (raw === null) return []
  const data: unknown = JSON.parse(raw)
  if (!Array.isArray(data) || !data.every(isEntry)) throw new Error('Invalid local words')
  return data
}
const normalize = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ')
function dictionary(word: string) {
  const base = word === 'spilt' ? 'spill' : word === 'beating' ? 'beat' : word
  return 'https://dictionary.cambridge.org/dictionary/english-arabic/' + encodeURIComponent(base.replaceAll(' ', '-'))
}

export default function Home() {
  const [query, setQuery] = useState('')
  const [entry, setEntry] = useState<Entry | null>(null)
  const [words, setWords] = useState<Entry[]>([])
  const [view, setView] = useState<View>('search')
  const [status, setStatus] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [store, setStore] = useState<WordStore>('checking')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [reviewIndex, setReviewIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/words', {cache: 'no-store'})
      if (response.status === 401) {
        const local = readDeviceWords()
        setWords(local)
        setStore('device')
      } else {
        if (!response.ok) throw new Error()
        const data: unknown = await response.json()
        if (!Array.isArray(data) || !data.every(isEntry)) throw new Error()
        setWords(data)
        setStore('account')
      }
      setLoadFailed(false)
    } catch {
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {void load()}, [load])

  function open(word: string) {
    setQuery(word)
    setEntry({word, meaning: words.find(item => item.word === word)?.meaning ?? examples[word] ?? ''})
    setStatus('')
    setView('search')
  }

  async function save(remove = false) {
    if (!entry || busy || store === 'checking' || (remove && !window.confirm('Remove this word from My Words?'))) return
    const next = {...entry, meaning: entry.meaning.trim()}
    setBusy(true)
    try {
      const apply = (previous: Entry[]) => [ ...(remove ? [] : [next]), ...previous.filter(item => item.word !== next.word) ]
      if (store === 'device') {
        const updated = apply(readDeviceWords())
        window.localStorage.setItem(deviceKey, JSON.stringify(updated))
        setWords(updated)
      } else {
        const response = await fetch('/api/words', {
          method: remove ? 'DELETE' : 'POST',
          headers: {'content-type': 'application/json', 'x-words': '1'},
          body: JSON.stringify(next),
        })
        if (!response.ok) throw new Error()
        setWords(apply)
      }
      if (remove) setEntry({...next, meaning: examples[next.word] ?? ''})
      setStatus(remove ? 'Word removed.' : store === 'device' ? 'Saved in this browser.' : 'Saved to My Words.')
    } catch {
      setStatus('Could not save your change. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function pronounce(word: string) {
    if (!('speechSynthesis' in window)) {
      setStatus('Pronunciation is not available in this browser.')
      return
    }
    const speech = new SpeechSynthesisUtterance(word)
    speech.lang = 'en-GB'
    speech.rate = 0.85
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(speech)
  }

  const saved = !!entry && words.some(item => item.word === entry.word)
  const review = words[reviewIndex]

  return <main className="word-app">
    <h1 lang="en" dir="ltr"><button type="button" className="word-title" onClick={() => {setView('search'); setEntry(null); setQuery(''); setStatus('')}}>Word</button></h1>
    <form className="word-search" role="search" onSubmit={event => {
      event.preventDefault()
      const word = normalize(query)
      if (!valid.test(word)) {setEntry(null); setStatus('Enter a word or phrase in English.'); return}
      open(word)
    }}>
      <input type="search" dir="ltr" lang="en" enterKeyHint="search" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={80} aria-label="Search for an English word" placeholder="Search a word" value={query} onChange={event => {setQuery(event.target.value); setStatus('')}} />
      <button type="submit" aria-label="Search" className="search-icon"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.7 4.7"/></svg></button>
    </form>

    {view === 'search' && entry && <section className="word-card" aria-label="Search result">
      <div className="result-head"><h2 dir="ltr" lang="en">{entry.word}</h2><button type="button" onClick={() => pronounce(entry.word)}>Listen</button></div>
      {Object.hasOwn(examples, entry.word)
        ? <div className="word-translation"><span>Example translation</span><p lang="ar" dir="rtl">{examples[entry.word]}</p></div>
        : <p className="word-status">No built-in translation for this word yet. You can add your own Arabic meaning below.</p>}
      <a className="word-reference" href={dictionary(entry.word)} target="_blank" rel="noreferrer">Reference: Cambridge Dictionary</a>
      <label>Arabic meaning<textarea dir="auto" rows={2} maxLength={500} value={entry.meaning} placeholder="Enter the meaning you want to save" onChange={event => setEntry({...entry, meaning: event.target.value})} /></label>
      {loadFailed && <button type="button" onClick={() => void load()}>Retry loading your words</button>}
      <div className="word-actions"><button className="word-primary" type="button" disabled={busy || store === 'checking'} onClick={() => void save()}>{saved ? 'Save changes' : 'Save to My Words'}</button>
      {saved && <button type="button" disabled={busy} onClick={() => void save(true)}>Remove</button>}</div>
    </section>}

    {view === 'saved' && <section className="word-card" aria-label="My Words">
      <div className="result-head"><h2>My Words</h2>{words.length > 0 && <button type="button" onClick={() => {setReviewIndex(0); setRevealed(false); setView('review')}}>Review</button>}</div>
      {store === 'device' && <p>Your words are saved in this browser only.</p>}
      {loading ? <p>Loading…</p> : loadFailed ? <button type="button" onClick={() => void load()}>Could not load words. Try again.</button> : !words.length ? <p>You have no saved words yet.</p> : <ul className="word-list">{words.map(item => <li key={item.word}><button type="button" onClick={() => open(item.word)}><b dir="ltr" lang="en">{item.word}</b><span dir="auto" lang={item.meaning ? 'ar' : 'en'}>{item.meaning || 'Add a meaning'}</span></button></li>)}</ul>}
    </section>}

    {view === 'review' && <section className="word-card" aria-label="Review words">
      {review ? <><div className="result-head"><h2 dir="ltr" lang="en">{review.word}</h2><button type="button" onClick={() => pronounce(review.word)}>Listen</button></div>
      {revealed && <p dir="auto" lang={review.meaning ? 'ar' : 'en'}>{review.meaning || 'No meaning saved for this word.'}</p>}
      <button className="word-primary" type="button" onClick={() => {if (!revealed) setRevealed(true); else {setReviewIndex(reviewIndex + 1); setRevealed(false)}}}>{revealed ? 'Next word' : 'Show meaning'}</button></> : <p>Review complete.</p>}
    </section>}

    {status && <p className="word-status" role="status">{status}</p>}
    <footer><button type="button" onClick={() => {setView(view === 'search' ? 'saved' : 'search'); setStatus('')}}>{view === 'search' ? 'My Words' : 'Back to search'}</button></footer>
  </main>
}
