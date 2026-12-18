'use client'

import {useCallback, useEffect, useState} from 'react'
import {lookupExamples} from '../lib/tatoeba'
import {spellingSuggestions} from '../lib/spelling'
import {wordTypes} from '../lib/word-types'
import {wordDefinitions} from '../lib/word-definitions'
import {downloadWordExport} from '../lib/word-export'

type Entry = {word: string; meaning: string}
type View = 'search' | 'saved' | 'review'
type Credit = {id:number; text:string; owner:string|null; license:'CC BY 2.0 FR'|'CC0'}
type Usage = Credit & {translation:Credit|null}
type WordStore = 'checking' | 'account' | 'device'
const deviceKey = 'mufrada:words:device:v1'

const examples: Record<string, string> = {
  journey: 'رِحلة', curious: 'فُضولي', brave: 'شُجاع', calm: 'هادئ، ساكن',
  dream: 'حُلم', hope: 'أمل، يأمل', wonder: 'يتعجّب، يتساءل', learn: 'يتعلّم، يحفظ',
  furniture: 'أثاث', beat: 'يهزم، ينبض، يضرب', spill: 'يُريق، يَدلق',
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

function PronunciationButton({word, onSpeak}: {word:string; onSpeak:(word:string)=>void}) {
  return <button className="pronunciation-button" type="button" aria-label={'Listen to ' + word} title="Listen" onClick={() => onSpeak(word)}>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M11 5 6 9H3v6h3l5 4zM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>
    </svg>
  </button>
}

function WordTypes({word}: {word:string}) {
  const [types, setTypes] = useState<string[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let canceled = false
    void wordTypes(word).then(labels => {if (!canceled) setTypes(labels)})
      .catch(() => {if (!canceled) setFailed(true)})
    return () => {canceled = true}
  }, [word])
  return <div className="word-types" aria-live="polite" aria-label="Part of speech">
    {failed ? 'Word type unavailable' : types === null ? 'Checking word type…' : !types.length ? 'Word type not found' :
      types.map(type => <span key={type}>{type}</span>)}
  </div>
}

function WordDefinitions({word}: {word:string}) {
  const [definitions, setDefinitions] = useState<Awaited<ReturnType<typeof wordDefinitions>>>([])
  useEffect(() => {
    let canceled = false
    void wordDefinitions(word).then(items => {if (!canceled) setDefinitions(items)}).catch(() => {})
    return () => {canceled = true}
  }, [word])
  if (!definitions.length) return null
  return <section className="word-definitions" aria-label="English definitions">
    <h3>English definition{definitions.length > 1 ? 's' : ''}</h3>
    <dl>{definitions.map(({type, text}) => <div key={type}><dt>{type}</dt><dd>{text}</dd></div>)}</dl>
    <details className="example-sources"><summary>Dictionary source</summary><small>Princeton WordNet 3.0 · <a href="/wordnet-pos/LICENSE.txt" target="_blank" rel="noreferrer">License</a></small></details>
  </section>
}

function Attribution({line}: {line:Credit}) {
  const source = 'https://tatoeba.org/en/sentences/show/'+line.id
  const license = line.license==='CC0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : 'https://creativecommons.org/licenses/by/2.0/fr/'
  return <small className="example-credit"><a href={source} target="_blank" rel="noreferrer">Tatoeba{line.owner ? ' · '+line.owner : ''}</a> · <a href={license} target="_blank" rel="noreferrer">{line.license}</a></small>
}

function looksLikeSentence(text: string) {
  const words = text.trim().split(/\s+/)
  if (words.length < 2) return false
  return words.length >= 5 || /[.!?,:;“”]/.test(text)
    || /^(?:i(?:[’'](?:m|ve|d|ll))?|you(?:[’'](?:re|ve|d|ll))?|he(?:[’']s)?|she(?:[’']s)?|it(?:[’']s)?|we(?:[’'](?:re|ve|ll))?|they(?:[’'](?:re|ve|ll))?|please|don[’']t)\s/i.test(text)
    || /^(?:how|what|where|when|why|who|can|could|would|should|do|does|did|will|is|are|have|has)\s+(?:i|you|he|she|it|we|they|this|that|there|my|your|the)\b/i.test(text)
}

export default function Home() {
  const [query, setQuery] = useState('')
  const [correction, setCorrection] = useState<{query:string; options:string[]}>({query:'',options:[]})
  const [sentence, setSentence] = useState('')
  const [usage, setUsage] = useState<Usage[]>([])
  const [usageState, setUsageState] = useState<'idle'|'loading'|'ready'|'error'>('idle')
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
  const spellingQuery = normalize(query)
  const knownWord = Object.hasOwn(examples,spellingQuery) || words.some(item=>item.word===spellingQuery)
  useEffect(() => {
    if (view!=='search' || knownWord || !/^[a-z]{3,27}$/.test(spellingQuery)) return
    let active=true
    const timer = window.setTimeout(() => {
      spellingSuggestions(spellingQuery).then(options => {
        if (active) setCorrection({query:spellingQuery,options})
      }).catch(()=>{if(active)setCorrection({query:spellingQuery,options:[]})})
    },180)
    return () => {active=false; window.clearTimeout(timer)}
  },[spellingQuery,knownWord,view])
  const corrections = view==='search' && !knownWord && correction.query===spellingQuery ? correction.options : []
  const selectedWord = view === 'search' ? entry?.word : undefined
  useEffect(() => {
    setUsage([])
    if (!selectedWord) {setUsageState('idle'); return}
    const controller = new AbortController()
    setUsageState('loading')
    lookupExamples(selectedWord).then(result => {
      if (!controller.signal.aborted) {setUsage(result); setUsageState('ready')}
    }).catch(() => {if (!controller.signal.aborted) setUsageState('error')})
    return () => controller.abort()
  },[selectedWord])

  function open(word: string) {
    setQuery(word)
    setSentence('')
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

  function exportWords() {
    if (loading || loadFailed || busy || store === 'checking') return
    try {
      const list = store === 'device' ? readDeviceWords() : words
      if (!list.length) {
        setStatus('There are no saved words to export.')
        return
      }
      downloadWordExport(list)
      setStatus('Export file ready.')
    } catch {
      setStatus('Could not export your words. Please try again.')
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
    <h1 lang="en" dir="ltr"><button type="button" className="word-title" onClick={() => {setView('search'); setEntry(null); setSentence(''); setQuery(''); setStatus('')}}>Word</button></h1>
    <form className="word-search" role="search" onSubmit={event => {
      event.preventDefault()
      const entered = String(new FormData(event.currentTarget).get('lookup') ?? query).trim().replace(/\s+/g, ' ')
      const word = normalize(entered.replace(/[.!?,:;]+$/, ''))
      if (looksLikeSentence(entered)) {
        if (!/[a-z]/i.test(entered)) {setStatus('Enter a sentence in English.'); return}
        setEntry(null); setSentence(entered); setView('search'); setStatus(''); return
      }
      if (!valid.test(word)) {setEntry(null); setSentence(''); setStatus('Enter a word or phrase in English.'); return}
      open(word)
    }}>
      <input type="search" name="lookup" dir="ltr" lang="en" enterKeyHint="search" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={300} aria-label="Search" value={query} onChange={event => {setQuery(event.target.value); setStatus('')}} />
      <button type="submit" aria-label="Search" className="search-icon"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.7 4.7"/></svg></button>
    </form>
    {corrections.length > 0 && <section className="spelling-hints" aria-label="Spelling suggestions" aria-live="polite">
      <p>Did you mean?</p>
      <div>{corrections.map(word=><button key={word} type="button" onClick={()=>open(word)}>{word}</button>)}</div>
    </section>}
    {view === 'search' && sentence && <section className="word-card" aria-label="Sentence lookup">
      <h2>Sentence</h2><p dir="auto">{sentence}</p>
      <p>Full-sentence translation is not available here yet.</p>
      <div className="word-actions">
        <button type="button" onClick={async ()=>{try {await navigator.clipboard.writeText(sentence); setStatus('Sentence copied.')} catch {setStatus('Select the sentence and copy it manually.')}}}>Copy sentence</button>

      </div>
    </section>}

    {view === 'search' && entry && <section className="word-card" aria-label="Search result">
      <div className="result-head"><h2 dir="ltr" lang="en">{entry.word}</h2><PronunciationButton word={entry.word} onSpeak={pronounce}/></div>
      <WordTypes key={entry.word} word={entry.word}/>
      <WordDefinitions key={entry.word} word={entry.word}/>
      <a className="word-reference" href={dictionary(entry.word)} target="_blank" rel="noreferrer">Reference: Cambridge Dictionary</a>
      <label>Arabic meaning<textarea dir="auto" rows={2} maxLength={500} value={entry.meaning} placeholder="Enter the meaning you want to save" onChange={event => setEntry({...entry, meaning: event.target.value})} /></label>
      {loadFailed && <button type="button" onClick={() => void load()}>Retry loading your words</button>}
      <div className="word-actions"><button className="word-primary" type="button" disabled={busy || store === 'checking'} onClick={() => void save()}>{saved ? 'Save changes' : 'Save to My Words'}</button>
      {saved && <button type="button" disabled={busy} onClick={() => void save(true)}>Remove</button>}</div>
      <section className="usage-examples" aria-label="Usage examples" aria-busy={usageState==='loading'}>
        <h3>Usage examples</h3>
        {usageState==='loading' && <p>Looking up examples…</p>}
        {usageState==='error' && <p>Examples are temporarily unavailable.</p>}
        {usageState==='ready' && !usage.length && <p>No matching examples found.</p>}
        {usage.map(line=><div className="usage-example" key={line.id}>
          <p lang="en">{line.text}</p>
          {line.translation && <p lang="ar" dir="rtl">{line.translation.text}</p>}
        </div>)}
        {usage.length > 0 && <details key={entry.word} className="example-sources">
          <summary>Example sources</summary>
          <ol>{usage.map(line => <li key={line.id}>
            <Attribution line={line}/>
            {line.translation && <div>Arabic translation: <Attribution line={line.translation}/></div>}
          </li>)}</ol>
        </details>}
      </section>
    </section>}

    {view === 'saved' && <section className="word-card" aria-label="My Words">
      <div className="result-head"><h2>My Words</h2>{words.length > 0 && <button type="button" onClick={() => {setReviewIndex(0); setRevealed(false); setView('review')}}>Review</button>}</div>
      {store === 'device' && <p>Your words are saved in this browser only.</p>}
      {!loading && !loadFailed && words.length > 0 && <div className="word-actions">
        <button className="word-primary" type="button" onClick={exportWords} disabled={busy}>Export words</button>
      </div>}
      {loading ? <p>Loading…</p> : loadFailed ? <button type="button" onClick={() => void load()}>Could not load words. Try again.</button> : !words.length ? <p>You have no saved words yet.</p> : <ul className="word-list">{words.map(item => <li key={item.word}><button type="button" onClick={() => open(item.word)}><b dir="ltr" lang="en">{item.word}</b><span dir="auto" lang={item.meaning ? 'ar' : 'en'}>{item.meaning || 'Add a meaning'}</span></button></li>)}</ul>}
    </section>}

    {view === 'review' && <section className="word-card" aria-label="Review words">
      {review ? <><div className="result-head"><h2 dir="ltr" lang="en">{review.word}</h2><PronunciationButton word={review.word} onSpeak={pronounce}/></div>
      {revealed && <p dir="auto" lang={review.meaning ? 'ar' : 'en'}>{review.meaning || 'No meaning saved for this word.'}</p>}
      <button className="word-primary" type="button" onClick={() => {if (!revealed) setRevealed(true); else {setReviewIndex(reviewIndex + 1); setRevealed(false)}}}>{revealed ? 'Next word' : 'Show meaning'}</button></> : <p>Review complete.</p>}
    </section>}

    {status && <p className="word-status" role="status">{status}</p>}
    <footer><button type="button" onClick={() => {setView(view === 'search' ? 'saved' : 'search'); setStatus('')}}>{view === 'search' ? 'My Words' : 'Back to search'}</button></footer>
  </main>
}
