type SavedWord = {word: string; meaning: string}

export function makeWordExport(words: readonly SavedWord[], date = new Date()) {
  return {
    filename: 'word-my-words-' + date.toISOString().slice(0, 10) + '.json',
    json: JSON.stringify({
      format: 'word-my-words',
      version: 1,
      words: words.map(({word, meaning}) => ({word, meaning})),
    }, null, 2) + '\n',
  }
}

export function downloadWordExport(words: readonly SavedWord[]) {
  const {filename, json} = makeWordExport(words)
  const url = URL.createObjectURL(new Blob([json], {type: 'application/json;charset=utf-8'}))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  try {
    document.body.appendChild(link)
    link.click()
  } finally {
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }
}
