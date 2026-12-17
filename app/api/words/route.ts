import {env} from 'cloudflare:workers'
async function handle(req:Request){
 const id=req.headers.get('oai-authenticated-user-id')
 if(!id)return new Response(null,{status:401})
 const db=env.DB
 if(req.method==='GET'){
 const {results}=await db.prepare('SELECT word,meaning FROM words WHERE owner=? ORDER BY created DESC').bind(id).all()
 return Response.json(results,{headers:{'cache-control':'private, no-store'}})
 }
 if(req.headers.get('x-words')!=='1')return new Response(null,{status:403})
 const {word,meaning}=await req.json() as any
 if(typeof word!=='string'||!/^[a-z][a-z '’-]{0,79}$/.test(word)||typeof meaning!=='string'||meaning.length>500)return new Response(null,{status:400})
 if(req.method==='DELETE')await db.prepare('DELETE FROM words WHERE owner=? AND word=?').bind(id,word).run()
 else await db.prepare('INSERT INTO words VALUES(?,?,?,?) ON CONFLICT(owner,word) DO UPDATE SET meaning=excluded.meaning').bind(id,word,meaning,Date.now()).run()
 return Response.json({ok:true})
}
export {handle as GET,handle as POST,handle as DELETE}
