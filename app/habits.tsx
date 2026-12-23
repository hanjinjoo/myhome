"use client";
import {useState,useEffect,useRef} from 'react';
import {Camera,ChevronLeft,ChevronRight,X,ZoomIn,Plus} from 'lucide-react';
import {familyMembers as people} from '../lib/family';
import {apiFetch,apiUrl} from '../lib/client-api';
import {canPost,dayAt,monthAt,shift,type Data,type Proof} from '../lib/habits';
import './habits.css';

const weekdays='일월화수목금토';
const label=(d:string)=>+d.slice(5,7)+'월 '+ +d.slice(8)+'일 '+weekdays[new Date(d).getUTCDay()]+'요일';
const time=(p:Proof)=>new Date(p.created+32400000).toISOString().slice(11,16);
const src=(p:Proof)=>apiUrl('/api/habits?photo='+p.revision);
const paint=(m:typeof people[number])=>({color:m.color,background:m.soft});
async function request(fields:Record<string,string>,photo?:Blob){
 const body=new FormData();
 for(const [key,value] of Object.entries(fields))body.append(key,value);
 if(photo)body.append('photo',photo,'habit.jpg');
 const res=await apiFetch('/api/habits',{method:'POST',body});
 const data=await res.json() as Data & {error?:string};
 if(!res.ok)throw Error(data.error||'다시 시도해 주세요.');
 return data as Data;
}
async function compress(file:File){
 const image=new Image(),url=URL.createObjectURL(file);
 try{
  image.src=url;await image.decode();
  const canvas=document.createElement('canvas');
  const ratio=Math.min(1,1280/Math.max(image.naturalWidth,image.naturalHeight));
  canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));
  canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  for(const quality of [.86,.73,.58,.42]){
   const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
   if(blob&&blob.size<=(quality===.42?1500000:500000))return blob;
  }
  throw Error();
 }finally{URL.revokeObjectURL(url)}
}
type View=''|'day'|'detail'|'zoom'|'goal'|'pick'|'add'|'edit'|'remove';
export default function Habits(){
 const [now,setNow]=useState(Date.now),today=dayAt(now);
 const [day,D]=useState(today),month=day.slice(0,7);
 const [member,M]=useState(''),[view,V]=useState<View>(''),[data,set]=useState<Data>();
 const [goal,G]=useState(''),[guide,H]=useState(''),[memo,N]=useState('');
 const [photo,P]=useState<Blob>(),[preview,U]=useState('');
 const [busy,B]=useState(false),[error,E]=useState(''),[loadError,L]=useState(false),[tick,R]=useState(0);
 const modal=useRef<HTMLDialogElement>(null),resume=useRef(false);
 const ready=data?.month===month;
 const target=(id:string,mo=month)=>data?.goals.find(g=>g.id===mo+':'+id);
 const record=(id:string,date=day)=>data?.proofs.find(p=>p.id===date+':'+id);
 const person=people.find(m=>m.id===member),proof=record(member),current=target(member),previous=target(member,monthAt(month,-1));
 const first=month+'-01',offset=new Date(first).getUTCDay(),last=shift(monthAt(month,1)+'-01',-1);
 const allowGoal=month>=today.slice(0,7)||canPost(last,now);
 useEffect(()=>{
  const refresh=()=>{setNow(Date.now());if(!document.hidden&&!modal.current?.open)R(n=>n+1)};
  const timer=setInterval(refresh,60000);
  document.addEventListener('visibilitychange',refresh);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
 },[]);
 useEffect(()=>{
  let live=true;
  L(false);
  request({action:'read',month}).then(d=>{if(live)set(d)}).catch(()=>{if(live)L(true)});
  return()=>{live=false};
 },[month,tick]);
 useEffect(()=>{
  if(!photo){U('');return}
  const url=URL.createObjectURL(photo);U(url);return()=>URL.revokeObjectURL(url);
 },[photo]);
 useEffect(()=>{
  const node=modal.current!;
  if(view){if(!node.open)node.showModal();node.scrollTop=0}
  else node.close();
 },[view]);
 function open(v:View,id='',date=day){
  E('');P(undefined);N(record(id,date)?.memo||'');D(date);M(id);
  resume.current=v==='add'&&!target(id);
  if(v==='goal'||resume.current){G(target(id)?.goal||'');H(target(id)?.guide||'');V('goal')}
  else V(v);
 }
 function close(){if(!busy){V('');P(undefined);E('')}}
 async function save(action:string){
  B(true);E('');
  try{
   await request({action,month,member,day,goal,guide,memo,revision:proof?.revision||''},photo);
   P(undefined);
   const next=action==='goal'?(resume.current?'add':''):action==='delete'?'day':'detail';
   try{set(await request({action:'read',month}));V(next)}
   catch{V('');set(undefined);L(true)}
  }catch(e){E(e instanceof Error?e.message:'저장에 실패했어요.')}
  finally{B(false)}
 }
 async function select(file?:File){
  if(!file)return;
  B(true);E('');
  try{P(await compress(file))}catch{E('사진을 열지 못했어요. 다른 사진을 골라 주세요.')}finally{B(false)}
 }
 const nav=(daily:boolean)=><div className="hbNav">
  {!daily&&<button onClick={()=>D(today)}>오늘</button>}
  {[-1,1].map(n=><button key={n} aria-label={(n<0?'이전':'다음')+(daily?' 날짜':' 달')} onClick={()=>D(daily?shift(day,n):monthAt(month,n)+'-01')}>{n<0?<ChevronLeft/>:<ChevronRight/>}</button>)}
 </div>;
 const retry=<button onClick={()=>R(n=>n+1)}>기록을 불러오지 못했어요. 다시 시도</button>;
 return <section className="hb">
  <div className="hbRow"><h1>습관 달력</h1><button className="hbPrimary" onClick={()=>open('pick','',today)}><Camera size={18}/> 오늘 인증하기</button></div>
  <div className="hbPanel">
   <div className="hbRow"><h2>{month.slice(0,4)}년 {+month.slice(5)}월</h2>{nav(false)}</div>
   <div className="hbPeople">{people.map(m=><button key={m.id} style={paint(m)} disabled={!ready} onClick={()=>open('goal',m.id)}><b>{m.name}</b><span>{ready?target(m.id)?.goal||(allowGoal?'목표 설정':'기록 없음'):'…'}</span></button>)}</div>
   {loadError?retry:!ready?<p role="status">기록을 불러오는 중…</p>:<div className="hbGrid">
    {[...weekdays].map(w=><b key={w}>{w}</b>)}
    {Array.from({length:Math.ceil((offset+ +last.slice(8))/7)*7},(_,i)=>{
     const date=shift(first,i-offset),inside=date.startsWith(month);
     return <div key={date} className={date===today?'isToday':inside?'':'outside'}>
      <button className="hbDate" aria-label={label(date)+' 인증 보기'} onClick={()=>open('day','',date)}><span>{+date.slice(8)}</span></button>
      {inside&&people.map(m=>record(m.id,date)&&<button key={m.id} className="hbBrick" style={paint(m)} aria-label={label(date)+' '+m.name+' 인증 사진'} onClick={()=>open('detail',m.id,date)}>{m.name}</button>)}
     </div>
    })}
   </div>}
  </div>
  <dialog ref={modal} aria-label="습관 인증" onCancel={e=>{e.preventDefault();if(view==='zoom')V('detail');else close()}} onClick={e=>{if(e.target===modal.current)close()}}>
   <div className="hbBody">
    <button className="hbClose" aria-label="닫기" disabled={busy} onClick={()=>view==='zoom'?V('detail'):close()}><X/></button>
    {!ready?(loadError?retry:'불러오는 중…'):<>
     {view==='goal'&&<><h2>{person?.name} · {+month.slice(5)}월의 습관</h2>
      <fieldset disabled={busy||!allowGoal||!!(current&&!current.mine)}>
       <label>매일 할 일<input maxLength={40} value={goal} placeholder="예) 저녁에 20분 걷기" onChange={e=>G(e.target.value)}/></label>
       <label>인증할 사진 (선택)<input maxLength={80} value={guide} placeholder="예) 산책길이나 걸음 수 화면" onChange={e=>H(e.target.value)}/></label>
       {previous&&!current&&<button onClick={()=>{G(previous.goal);H(previous.guide)}}>지난달 목표 가져오기</button>}
       {allowGoal&&(!current||current.mine)&&<button disabled={!goal.trim()} className="hbPrimary" onClick={()=>save('goal')}>{resume.current?'저장하고 인증하기':'목표 저장'}</button>}
      </fieldset>{current&&!current.mine&&<p>목표를 만든 브라우저에서 수정할 수 있어요.</p>}</>}
     {(view==='day'||view==='pick')&&<>
      <h2>{label(day)}</h2>
      {view==='day'?nav(true):<p>누가 인증하나요?</p>}
      <div className={view==='day'?'hbGallery':'hbList'}>{people.map(m=>{
       const p=record(m.id);
       return <button key={m.id} disabled={!p&&!canPost(day,now)} onClick={()=>open(p?'detail':'add',m.id)}>
        {view==='day'&&(p?<img src={src(p)} alt={p.goal}/>:<div>{canPost(day,now)?<Camera/>:'—'}</div>)}
        <b style={paint(m)}>{m.name}</b><span>{p?time(p)+' 인증':view==='day'?'미인증':target(m.id)?.goal||'목표 설정'}</span>{!p&&view==='pick'&&<Plus size={16}/>}
       </button>
      })}</div>
      {day!==today&&canPost(day,now)&&<p>어제 인증은 오늘 오전 10시까지 가능해요.</p>}
     </>}
     {view==='zoom'&&proof&&<div className="hbZoom"><img src={src(proof)} alt={proof.goal} onClick={()=>V('detail')}/></div>}
     {view==='detail'&&proof&&<>
      <h2>{person?.name} · {proof.goal}</h2>
      <p>{label(day)} · {dayAt(proof.created)!==day?'다음 날 ':''}{time(proof)} 인증 (한국 시간)</p>
      <button className="hbImage" aria-label="사진 확대" onClick={()=>V('zoom')}><img src={src(proof)} alt={proof.goal}/><ZoomIn/></button>
      {proof.memo&&<p>{proof.memo}</p>}
      <div className="hbRow"><button onClick={()=>open('day')}>이날 사진 모아보기</button>{!!proof.mine&&<div><button onClick={()=>V('edit')}>수정</button><button onClick={()=>V('remove')}>삭제</button></div>}</div>
     </>}
     {view==='remove'&&<><h2>인증을 삭제할까요?</h2><p>{label(day)} {person?.name}의 사진과 메모가 사라져요.</p><div className="hbRow"><button disabled={busy} onClick={()=>V('detail')}>취소</button><button disabled={busy} onClick={()=>save('delete')}>삭제하기</button></div></>}
     {(view==='add'||view==='edit')&&<>
      <h2>{person?.name} · {proof?.goal||current?.goal}</h2><p>{label(day)} {view==='edit'?'인증 수정':'인증'}</p>
      {!proof&&current?.guide&&<p>{current.guide}</p>}
      <fieldset disabled={busy}>
       <label className="hbUpload">{preview||proof?<img src={preview||src(proof!)} alt="인증 미리보기"/>:<Camera size={34}/>}
        {photo||proof?'사진 바꾸기':'사진 찍기 또는 선택 (필수)'}<input type="file" accept="image/*" onChange={e=>{select(e.target.files?.[0]);e.target.value=''}}/>
       </label>
       <input aria-label="한 줄 메모" placeholder="한 줄 메모 (선택)" maxLength={100} value={memo} onChange={e=>N(e.target.value)}/>
       <small>링크가 있는 누구나 사진과 메모를 볼 수 있어요.</small>
       <button className="hbPrimary" disabled={!photo&&!proof} onClick={()=>save(view)}>{proof?'수정 저장':'인증하기'}</button>
      </fieldset>
     </>}
    </>}
    {busy&&<p role="status">처리 중…</p>}{error&&<p role="alert">{error}</p>}
   </div>
  </dialog>
 </section>
}