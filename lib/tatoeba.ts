type Sentence = {
  id: number; text: string; lang: string; license: 'CC BY 2.0 FR' | 'CC0'
  owner: string | null; is_unapproved?: boolean; is_direct?: boolean; translations?: unknown[]
}

function licensed(value: unknown, lang: string): value is Sentence {
  if (!value || typeof value !== 'object') return false
  const row = value as Partial<Sentence>
  return Number.isSafeInteger(row.id) && Number(row.id) > 0 && row.lang === lang
    && (row.license === 'CC BY 2.0 FR' || row.license === 'CC0')
    && row.is_unapproved === false && typeof row.text === 'string'
    && row.text.trim().length > 0 && row.text.length <= 260
}
function item(row: Sentence) {
  return {id: row.id, text: row.text, license: row.license,
    owner: typeof row.owner === 'string' ? row.owner.slice(0, 100) : null}
}
function matches(text: string, word: string) {
  const normalize = (v: string) => v.toLowerCase().replaceAll('’', "'").replace(/[^a-z0-9'-]+/g, ' ').trim()
  const value = normalize(word)
  if (!value) return false
  const forms = value === 'spill' ? ['spill','spills','spilled','spilt','spilling']
    : value === 'beat' ? ['beat','beats','beaten','beating']
    : value.includes(' ') ? [value] : [value, value+'s', value+'es', value+'ed', value+'ing',
      ...(value.endsWith('e') ? [value+'d', value.slice(0,-1)+'ing'] : []),
      ...(value.endsWith('y') ? [value.slice(0,-1)+'ies', value.slice(0,-1)+'ied'] : [])]
  const sentence = ' '+normalize(text)+' '
  return forms.some(form => sentence.includes(' '+form+' '))
}
export type Result = ReturnType<typeof item> & {translation: ReturnType<typeof item> | null}
const memory = new Map<string, {data:Result[]; until:number}>()
async function search(word: string, bilingual: boolean): Promise<Result[]> {
  const url = new URL('https://api.tatoeba.org/v1/sentences')
  url.search = new URLSearchParams({lang:'eng',q:'"'+word+'"',sort:'relevance',limit:'12',word_count:'4-18'}).toString()
  if (bilingual) {
    url.searchParams.set('trans:lang','ara')
    url.searchParams.set('showtrans:lang','ara')
  }
  const response = await fetch(url,{headers:{accept:'application/json'},redirect:'error',credentials:'omit', referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)})
  if (!response.ok) throw new Error('Example source unavailable')
  const payload = await response.json() as {data?: unknown[]}
  if (!Array.isArray(payload.data)) throw new Error('Invalid example response')
  return payload.data.filter((row):row is Sentence=>licensed(row,'eng'))
    .filter(row=> matches(row.text,word))
    .map(row=>{
      const translation = row.translations?.find((trans): trans is Sentence=>licensed(trans,'ara') && trans.is_direct===true)
      return {...item(row),translation:translation ? item(translation) : null}
    })
}
import seeds from './tatoeba-seeds.json'
const fallback = seeds as Record<string,Result[]>
export async function lookupExamples(word: string): Promise<Result[]> {
  const cached = memory.get(word)
  if (cached && cached.until > Date.now()) return cached.data
  const seeded = fallback[word]
  if (seeded?.length) return seeded
  try {
    const [translated, plain] = await Promise.allSettled([search(word,true),search(word,false)])
    if (translated.status==='rejected' && plain.status==='rejected') throw new Error()
    const pairs = translated.status==='fulfilled' ? translated.value.filter(e=>e.translation) : []
    const seen = new Set<string>()
    const data = [...pairs,...(plain.status==='fulfilled' ? plain.value : []),...(translated.status==='fulfilled' ? translated.value : [])]
      .filter(e=>{const key=e.text.toLowerCase(); if(seen.has(key)) return false; seen.add(key); return true}).slice(0,2)
    if (memory.size>=128) memory.delete(memory.keys().next().value!)
    memory.set(word,{data,until:Date.now()+30*60*1000})
    return data
  } catch {
    throw new Error('Example source unavailable')
  }
}
