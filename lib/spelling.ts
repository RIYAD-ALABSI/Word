let dictionary: Promise<{all:string[]; words:Set<string>}> | undefined

function loadDictionary() {
  return dictionary ??= fetch('/spelling-en.txt',{credentials:'same-origin'})
    .then(async response => {
      if (!response.ok) throw new Error('Spelling dictionary unavailable')
      const all = (await response.text()).trim().split('\n')
      if (all.length < 1000) throw new Error('Spelling dictionary unavailable')
      return {all,words:new Set(all)}
    }).catch(error => {dictionary=undefined; throw error})
}

function distance(a: string, b: string) {
  let prevPrev = new Uint8Array(b.length+1)
  let prev = Uint8Array.from({length:b.length+1},(_,i)=>i)
  let current = new Uint8Array(b.length+1)
  for (let i=1;i<=a.length;i++) {
    current[0]=i
    for (let j=1;j<=b.length;j++) {
      const same = a[i-1]===b[j-1]
      current[j]=Math.min(prev[j]+1,current[j-1]+1,prev[j-1]+Number(!same))
      if (!same && i>1 && j>1 && a[i-1]===b[j-2] && a[i-2]===b[j-1]) current[j]=Math.min(current[j],prevPrev[j-2]+1)
    }
    ;[prevPrev,prev,current]=[prev,current,prevPrev]
  }
  return prev[b.length]
}

function recognized(word:string, words:Set<string>) {
  if (words.has(word)) return true
  if (word.length<4) return false
  const suffix = ['ing','ed','er','est','es','s'].find(s=>word.endsWith(s))
  if (suffix) {
    const root = word.slice(0,-suffix.length)
    if(root.length>=3 && (words.has(root) || words.has(root+'e'))) return true
    if(root.length>3 && root.at(-1)===root.at(-2) && words.has(root.slice(0,-1))) return true
    if(root.length>=3 && root.endsWith('i') && words.has(root.slice(0,-1)+'y')) return true
  }
  return false
}

export function rankSpelling(word:string, all:string[], words:Set<string>) {
  if (!/^[a-z]{3,27}$/.test(word) || recognized(word,words)) return []
  const max = word.length <= 4 ? 1 : word.length <= 7 ? 2 : 3
  const choices:{word:string; score:number}[]=[]
  for (const candidate of all) {
    if (Math.abs(candidate.length-word.length)>max) continue
    if (max===3 && candidate[0]!==word[0] && candidate.at(-1)!==word.at(-1) && !candidate.includes(word.slice(0,2))) continue
    const d=distance(word,candidate)
    if (d>max) continue
    let prefix=0
    while(prefix<Math.min(4,word.length,candidate.length) && candidate[prefix]===word[prefix]) prefix++
    const score=d*10 + Math.abs(candidate.length-word.length) - prefix*0.65 - (candidate.at(-1)===word.at(-1) ? 0.5 : 0)
    choices.push({word:candidate,score})
  }
  return choices.sort((a,b)=>a.score-b.score||a.word.localeCompare(b.word)).slice(0,5).map(row=>row.word)
}

export async function spellingSuggestions(word:string) {
  const {all,words}=await loadDictionary()
  return rankSpelling(word,all,words)
}
