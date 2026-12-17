'use client'
import {useState,useEffect} from 'react'
import {BookOpen,Bookmark,Search,Volume2,Moon,Sun,Layers,Compass,Shuffle,Check,Trash2,CalendarDays,X,Plus} from 'lucide-react'
const dict:Record<string,string>={journey:'رِحلة',curious:'فُضولي',brave:'شُجاع',calm:'هادئ، ساكن',dream:'حُلم',hope:'أمل، يأمل',wonder:'يتعجّب، يتساءل',learn:'يتعلّم، يحفظ',beat:'يهزم، ينبض، يضرب',spill:'يُريق، يَدلق',beating:'يَنبض أو يَضرب، بحسب السياق',spilt:'أراقَ، دَلَقَ'}
const keys=Object.keys(dict)
type Entry={word:string,meaning:string}
const link=(w:string)=>'https://dictionary.cambridge.org/dictionary/english-arabic/'+encodeURIComponent(({spilt:'spill',beating:'beat'} as any)[w]||w.replaceAll(' ','-'))
const cap=(w:string)=>w.charAt(0).toUpperCase()+w.slice(1)
export default function Home(){
 const [tab,T]=useState(0),[words,W]=useState<Entry[]>([]),[q,Q]=useState(''),[word,S]=useState(''),[meaning,M]=useState(''),[dark,D]=useState(false),[offset,O]=useState(0),[msg,N]=useState(''),[busy,B]=useState(false),[index,I]=useState(0),[show,H]=useState(false),[offline,F]=useState(false),[filter,A]=useState('')
 const saved=(w:string)=>words.find(e=>e.word===w)
 async function load(){try{let r=await fetch('/api/words',{cache:'no-store'});if(!r.ok)throw Error();W(await r.json());F(false)}catch{F(true)}}
 useEffect(()=>{load();D(localStorage.theme==='dark');window.addEventListener('focus',load);return()=>window.removeEventListener('focus',load)},[])
 useEffect(()=>{if(msg){let t=setTimeout(()=>N(''),3400);return()=>clearTimeout(t)}},[msg])
 function go(n:number){T(n);S('');Q('');A('');I(0);H(false)}
 function open(w:string){S(w);M(saved(w)?.meaning||dict[w]||'')}
 async function save(w:string,m:string,del=false){
 if(busy)return
 if(del&&!confirm('حذف '+cap(w)+' من كلماتي؟'))return
 B(true)
 try{const r=await fetch('/api/words',{method:del?'DELETE':'POST',headers:{'x-words':'1','content-type':'application/json'},body:JSON.stringify({word:w,meaning:m.trim()})})
 if(!r.ok)throw Error()
 W(old=>[...del?[]:[{word:w,meaning:m.trim()}],...old.filter(e=>e.word!==w)])
 F(false);S('');Q('');N(del?'حُذفت الكلمة':'تم الحفظ في كلماتي')
 }catch{N('تعذّر الحفظ، حاول مرة ثانية')}finally{B(false)}
 }
 function sound(w:string){return <button className="sound" aria-label={'نطق '+w} onClick={()=>{if(!window.speechSynthesis)return N('النطق غير متاح في هذا المتصفح');speechSynthesis.cancel();let u=new SpeechSynthesisUtterance(w);u.lang='en-GB';u.rate=.85;u.onerror=()=>N('تعذّر تشغيل النطق');speechSynthesis.speak(u)}}><Volume2 size={19}/></button>}
 function mark(w:string){let yes=saved(w);return <button disabled={busy} className="mark" aria-label={yes?'تعديل '+w:'حفظ '+w} onClick={()=>yes?open(w):save(w,dict[w])}><Bookmark fill={yes?'currentColor':'none'} size={21}/></button>}
 const list=tab===1?words.filter(e=>(e.word+' '+e.meaning).includes(filter.trim().toLowerCase())):Array.from({length:3},(_,i)=>({word:keys[1+(i+offset)%10],meaning:dict[keys[1+(i+offset)%10]]}))
 const review=words[index]
 return <div className={dark?'app night':'app'}>
 <header><div className="bar"><button className="brand" onClick={()=>go(0)}><img src="/favicon.svg" width="39" alt=""/>مُفردة</button>
 <nav>{['القاموس','كلماتي','المراجعة'].map((n,i)=>{const Icon=[BookOpen,Bookmark,Layers][i];return <button key={i} className={tab===i?'active':''} onClick={()=>go(i)}><Icon size={19}/>{n}</button>})}</nav>
 <button className="theme" aria-label="تبديل المظهر" onClick={()=>{localStorage.theme=dark?'light':'dark';D(!dark)}}>{dark?<Sun/>:<Moon/>}</button></div></header>
 <main>{offline&&<button className="error" onClick={load}>تعذّر تحميل كلماتك. اضغط لإعادة المحاولة</button>}
 {tab===0?<><h1>ما الكلمة التي تبحث عنها؟</h1>
 <form className="search" onSubmit={e=>{e.preventDefault();let w=q.trim().toLowerCase().replace(/\s+/g,' ');if(!/^[a-z][a-z '’-]{0,79}$/.test(w))return N('اكتب كلمة أو عبارة بالإنجليزية');open(w);if(!saved(w)?.meaning&&!dict[w])window.open(link(w),'_blank','noopener,noreferrer')}}>
 <Search className="lens"/><input value={q} onChange={e=>Q(e.target.value)} maxLength={80} dir={q?'auto':'rtl'} placeholder="اكتب كلمة بالإنجليزية..." aria-label="البحث بالإنجليزية"/><button className="primary">بحث</button></form>
 <div className="source">إنجليزي – عربي <span>•</span> <a href="https://dictionary.cambridge.org/dictionary/english-arabic/" target="_blank" rel="noreferrer">Cambridge Dictionary</a></div>
 <section className="hero"><div className="heroText"><b className="tag"><CalendarDays size={17}/>كلمة مختارة</b>
 <div className="term" dir="ltr"><button onClick={()=>open('journey')}>Journey</button>{sound('journey')}</div>
 <div className="arabic">رِحلة</div>
 <button disabled={busy} className="add" onClick={()=>saved('journey')?open('journey'):save('journey',dict.journey)}>{saved('journey')?<Check size={18}/>:<Bookmark size={18}/>}{saved('journey')?'محفوظة في كلماتي':'حفظ الكلمة'}</button></div></section></>:<><h1>{tab===1?'كلماتي':'مراجعة الكلمات'}</h1>
 {words.length===0?<section className="panel"><BookOpen size={39}/><h2>ما عندك كلمات محفوظة بعد</h2><button className="primary" onClick={()=>go(0)}>ابحث عن كلمة</button></section>:tab===1?<input className="filter" placeholder="ابحث في كلماتك..." value={filter} onChange={e=>A(e.target.value)}/>:<section className="panel">{review?<><span>{index+1} من {words.length}</span><div className="term" dir="ltr">{cap(review.word)}{sound(review.word)}</div>
 {show?<><h2>{review.meaning||<a href={link(review.word)} target="_blank" rel="noreferrer">عرض المعنى في كامبريدج</a>}</h2><button className="primary" onClick={()=>{H(false);I(index+1)}}>{index+1===words.length?'إنهاء المراجعة':'الكلمة التالية'}</button></>:<button className="primary" onClick={()=>H(true)}>إظهار المعنى</button>}</>:<><h2>أكملت المراجعة</h2><button className="primary" onClick={()=>I(0)}>مراجعة مرة ثانية</button></>}</section>}</>}
 {tab!==2&&(!tab||words.length>0)&&<><div className="heading"><h2>{tab?<Bookmark/>:<Compass/>}{tab?'الكلمات المحفوظة ('+words.length+')':'كلمات مقترحة'}</h2>{tab?<button onClick={()=>go(0)}><Plus size={18}/>إضافة كلمة</button>:<button onClick={()=>O((offset+3)%10)}><Shuffle size={17}/>تغيير الكلمات</button>}</div>
 <div className="grid">{list.map(e=><article key={e.word}>{mark(e.word)}<div dir="ltr"><button className="title" onClick={()=>open(e.word)}>{cap(e.word)}</button>{sound(e.word)}</div><button dir="rtl" className="def" onClick={()=>open(e.word)}>{e.meaning||'إضافة معنى'}</button></article>)}</div>{!list.length&&<p>ما لقينا كلمة مطابقة</p>}</>}
 </main>
 {word&&<div className="shade" onClick={()=>S('')}><section className="modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><button aria-label="إغلاق" onClick={()=>S('')}><X/></button><div className="term" dir="ltr">{cap(word)}{sound(word)}</div>
 <a href={link(word)} target="_blank" rel="noreferrer">عرض الترجمة في قاموس كامبريدج</a>
 <label>المعنى بالعربي<textarea value={meaning} onChange={e=>M(e.target.value)} maxLength={500} placeholder="اكتب المعنى من كامبريدج أو احفظ الكلمة وأضفه لاحقًا"/></label>
 <div className="actions"><button disabled={busy} className="primary" onClick={()=>save(word,meaning)}><Bookmark size={18}/>{saved(word)?'حفظ التعديل':'حفظ في كلماتي'}</button>{saved(word)&&<button disabled={busy} onClick={()=>save(word,'',true)}><Trash2 size={18}/>حذف</button>}</div></section></div>}
 {msg&&<div className="toast" role="status">{msg}</div>}</div>
}
