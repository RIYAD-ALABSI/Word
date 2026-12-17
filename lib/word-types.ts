const openClasses = ['Noun', 'Verb', 'Adjective', 'Adverb']
const otherClasses: Readonly<Record<string, readonly string[]>> = {
  i: ['Pronoun'], me: ['Pronoun'], you: ['Pronoun'], he: ['Pronoun'],
  she: ['Pronoun'], it: ['Pronoun'], we: ['Pronoun'], they: ['Pronoun'],
  them: ['Pronoun'], who: ['Pronoun'], whom: ['Pronoun'], us: ['Pronoun'],
  my: ['Determiner'], your: ['Determiner'], our: ['Determiner'], their: ['Determiner'],
  the: ['Article'], a: ['Article'], an: ['Article'],
  and: ['Conjunction'], or: ['Conjunction'], because: ['Conjunction'],
  although: ['Conjunction'], if: ['Conjunction'],
  in: ['Preposition'], on: ['Preposition'], at: ['Preposition'], with: ['Preposition'],
  from: ['Preposition'], by: ['Preposition'], of: ['Preposition'],
  but: ['Conjunction', 'Preposition'], for: ['Preposition', 'Conjunction'],
  as: ['Conjunction', 'Preposition'], to: ['Preposition', 'Particle'],
  that: ['Determiner', 'Pronoun', 'Conjunction'],
  this: ['Determiner', 'Pronoun'], these: ['Determiner', 'Pronoun'], those: ['Determiner', 'Pronoun'],
  wow: ['Interjection'], oh: ['Interjection'], hey: ['Interjection'], ouch: ['Interjection'],
}
const shards = new Map<string, Promise<Map<string, number>>>()

export async function wordTypes(word: string): Promise<string[]> {
  const key = word.toLowerCase().trim().replaceAll('’', "'").replace(/\s+/g, '_')
  if (!/^[a-z][a-z_'-]{0,79}$/.test(key)) return []
  // Articles and pronouns like “a” and “I” would also pick up alphabet-letter senses.
  if (key.length === 1 && Object.hasOwn(otherClasses, key)) return [...otherClasses[key]]
  const letter = key[0]
  let request = shards.get(letter)
  if (!request) {
    request = fetch('/wordnet-pos/' + letter + '.txt').then(async response => {
      if (!response.ok) throw new Error('Could not load word types')
      const words = new Map<string, number>()
      for (const row of (await response.text()).split('\n')) {
        const [term, bits] = row.split(' ')
        if (term && bits) words.set(term, parseInt(bits, 16))
      }
      return words
    }).catch(error => {shards.delete(letter); throw error})
    shards.set(letter, request)
  }
  const extra = Object.hasOwn(otherClasses, key) ? otherClasses[key] : []
  const words = await request
  const bits = words.get(key) ?? 0
  return [...openClasses.filter((_, index) => bits & (1 << index)), ...extra]
}
