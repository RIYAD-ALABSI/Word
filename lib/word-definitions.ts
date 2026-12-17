const names = ['Noun', 'Verb', 'Adjective', 'Adverb'] as const
type Data = [string[], Record<string, [number, number][]>]
const cache = new Map<string, Promise<Data>>()

export async function wordDefinitions(word: string) {
  const key = word.toLowerCase().trim().replaceAll('’', "'").replace(/\s+/g, '_')
  if (!/^[a-z][a-z_'-]{0,79}$/.test(key)) return []
  const letter = key[0]
  let request = cache.get(letter)
  if (!request) {
    request = fetch('/wordnet-definitions/' + letter + '.json.gz').then(async response => {
      if (!response.ok || !response.body) throw new Error('Could not load definitions')
      // The file is stored as a gzip asset. Support hosts that unwrap it in transit too.
      const bytes = await response.arrayBuffer()
      const magic = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength))
      if (magic[0] !== 31 || magic[1] !== 139) return JSON.parse(new TextDecoder().decode(bytes)) as Data
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
      return new Response(stream).json() as Promise<Data>
    }).catch(error => {cache.delete(letter); throw error})
    cache.set(letter, request)
  }
  const [glosses, entries] = await request
  if (!Object.hasOwn(entries, key)) return []
  return entries[key].map(([kind, index]) => ({type:names[kind], text:glosses[index]}))
}
