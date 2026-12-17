import {lookupExamples} from '../../../lib/tatoeba'

export async function GET(req:Request) {
  const word = (new URL(req.url).searchParams.get('word') ?? '').trim().toLowerCase().replaceAll('’',"'").replace(/\s+/g,' ')
  if (!/^[a-z][a-z '-]{0,79}$/.test(word)) return Response.json({examples:[]},{status:400})
  try {
    const examples = await lookupExamples(word)
    return Response.json({examples},{headers:{'cache-control':'public,max-age=300,s-maxage=1800'}})
  } catch {
    return Response.json({examples:[]},{status:503,headers:{'cache-control':'no-store'}})
  }
}
