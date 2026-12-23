"use client";
import {useState,useEffect,useRef} from 'react';
import {Trophy,Camera,ChevronLeft,ChevronRight,X,ZoomIn,Plus} from 'lucide-react';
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
const held=(p?:Proof)=>!!p&&['pending','uncertain','duplicate'].includes(p.status);
type View='rank'|'prize'|'win'|''|'day'|'detail'|'zoom'|'goal'|'pick'|'add'|'edit'|'remove';
export default function Habits(){
 const [now,setNow]=useState(Date.now),today=dayAt(now);
 const [day,D]=useState(today),month=day.slice(0,7);
 const [member,M]=useState(''),[view,V]=useState<View>(''),[data,set]=useState<Data>();
 const [goal,G]=useState(''),[guide,H]=useState(''),[memo,N]=useState('');
 const [photo,P]=useState<Blob>(),[preview,U]=useState('');
 const [decision,J]=useState(''),[reviewer,F]=useState(''),[seen,mark]=useState('');
 const ai=useRef<Worker|null>(null);
 function stop(){ai.current?.terminate();ai.current=null;J('pending')}
 useEffect(()=>()=>ai.current?.terminate(),[]);
 function check(image:Blob){
  stop();
  try{
   const worker=new Worker(new URL('habit-check.js',document.baseURI),{type:'module'});
   ai.current=worker;J('checking');
   worker.onmessage=e=>{if(ai.current===worker){stop();J(e.data)}};
   worker.onerror=()=>{if(ai.current===worker)stop()};
   worker.postMessage({image,goal:proof?.goal||current?.goal,guide:proof?'':current?.guide});
  }catch{stop()}
 }
 const [busy,B]=useState(false),[error,E]=useState(''),[loadError,L]=useState(false),[tick,R]=useState(0);
 const modal=useRef<HTMLDialogElement>(null),resume=useRef(false);
 const [title,T]=useState(''),[sponsor,S]=useState(''),[clear,C]=useState(false),[notice,A]=useState('');
 const prize=data?.prizes.find(p=>p.month===month);
 const closed=data?.closed||'',final=month<=closed;
 function ranking(m:string){
  return people.map(person=>({...person,points:m<=closed?
   data?.scores.find(s=>s.id===m+':'+person.id)?.points||0:
   data?.proofs.filter(p=>!held(p)&&p.id.endsWith(':'+person.id)).length||0})).sort((a,b)=>b.points-a.points);
 }
 const rows=ranking(month);
 function leaders(m:string){const list=ranking(m);return list.filter(r=>r.points&&r.points===list[0].points)}
 function winners(m:string){return leaders(m).map(r=>r.name).join(' · ')}
 const history=[...new Set(data?.scores.map(s=>s.id.slice(0,7)))];
 const award=view==='win'?closed:month;
 const winningPrize=data?.prizes.find(p=>p.month===award);
 const finished=award<=closed;
 const awardName=(finished?'우승':'1위');
 const summary=(m:string)=>winners(m)?winners(m)+' · '+ranking(m)[0].points+'일':'아직 인증이 없어요';
 const elapsed=data&&month===data.today.slice(0,7)?+data.today.slice(8):+shift(monthAt(month,1)+'-01',-1).slice(8);
 useEffect(()=>{
  if(!data||view||!winners(closed)||closed!==monthAt(data.today.slice(0,7),-1))return;
  try{const key='habit-winner-'+closed;if(!localStorage.getItem(key)){localStorage.setItem(key,'1');A('');V('win')}}catch{}
 },[data]);
 async function share(){
  const text=['🏆 '+award+' 우리 가족 습관 챌린지',awardName+' '+summary(award),...ranking(award).map(r=>r.name+' '+r.points+'일'),winningPrize?'🎁 '+winningPrize.title:''].filter(Boolean).join('\n');
  try{if(navigator.share)await navigator.share({text});else{await navigator.clipboard.writeText(text);A('결과를 복사했어요.')}}catch(e){if((e as Error).name!=='AbortError')A(text)}
 }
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
  stop();J('');F('');mark('');A('');E('');P(undefined);N(record(id,date)?.memo||'');D(date);M(id);
  resume.current=v==='add'&&!target(id);
  if(v==='goal'||resume.current){G(target(id)?.goal||'');H(target(id)?.guide||'');V('goal')}
  else V(v);
 }
 function close(){if(!busy){stop();J('');V('');P(undefined);E('')}}
 async function save(action:string){
  B(true);E('');
  try{
   await request({action,month,member,day,goal,guide,memo,reviewer,decision,checkedGoal:proof?.goal||current?.goal||"",title,sponsor,clear:clear?'yes':'',revision:(action==='prize'?prize:proof)?.revision||''},photo);
   P(undefined);
   const next=action==='prize'?'rank':action==='goal'?(resume.current?'add':''):action==='delete'?'day':'detail';
   try{set(await request({action:'read',month}));V(next)}
   catch{V('');set(undefined);L(true)}
  }catch(e){E(e instanceof Error?e.message:'저장에 실패했어요.')}
  finally{B(false)}
 }
 async function select(file?:File){
  if(!file)return;
  B(true);E('');
  try{const compressed=await compress(file);P(compressed);if(view!=='prize')check(compressed)}catch{E('사진을 열지 못했어요. 다른 사진을 골라 주세요.')}finally{B(false)}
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
   <div className="hbPeople">{people.map(m=><button key={m.id} style={paint(m)} disabled={!ready} onClick={()=>open('goal',m.id)}><b>{ready&&leaders(month).some(r=>r.id===m.id)?'👑':''}{m.name}</b><span>{ready?target(m.id)?.goal||(allowGoal?'목표 설정':'기록 없음'):'…'}</span></button>)}</div>
   {ready&&<button className="challenge" onClick={()=>open('rank')}>
    <Trophy size={21}/><span><strong>{+month.slice(5)}월 습관 챌린지</strong>{prize&&<small>🎁 {prize.title}</small>}</span>
    <b>{rows[0].points?(final?'우승 ':'1위 ')+summary(month):'순위 보기'}</b><ChevronRight size={17}/>
   </button>}
   {ready&&data.proofs.some(held)&&<p style={{padding:'0 12px 10px',fontSize:13}}>점선 이름은 {final?'미승인 기록이에요.':'점수 보류 중이에요. 이름을 눌러 사진을 확인해 주세요.'}</p>}
   {loadError?retry:!ready?<p role="status">기록을 불러오는 중…</p>:<div className="hbGrid">
    {[...weekdays].map(w=><b key={w}>{w}</b>)}
    {Array.from({length:Math.ceil((offset+ +last.slice(8))/7)*7},(_,i)=>{
     const date=shift(first,i-offset),inside=date.startsWith(month);
     return <div key={date} className={date===today?'isToday':inside?'':'outside'}>
      <button className="hbDate" aria-label={label(date)+' 인증 보기'} onClick={()=>open('day','',date)}><span>{+date.slice(8)}</span></button>
      {inside&&people.map(m=>record(m.id,date)&&<button key={m.id} className={'hbBrick'+(held(record(m.id,date))?' hbHeld':'')} style={paint(m)} aria-label={label(date)+' '+m.name+' 인증 사진'} onClick={()=>open('detail',m.id,date)}>{m.name}</button>)}
     </div>
    })}
   </div>}
  </div>
  <dialog ref={modal} aria-label="습관 인증" onCancel={e=>{e.preventDefault();if(view==='zoom')V('detail');else close()}} onClick={e=>{if(e.target===modal.current)close()}}>
   <div className="hbBody">
    <button className="hbClose" aria-label="닫기" disabled={busy} onClick={()=>view==='zoom'?V('detail'):close()}><X/></button>
    {!ready?(loadError?retry:'불러오는 중…'):<>
     {(view==='rank'||view==='win')&&<>
      <h2>🏆 {+award.slice(5)}월 {view==='win'?'습관왕을 축하해요!':'습관 챌린지'}</h2>
      {view==='win'?<strong>{summary(award)}</strong>:<>
       <p>{final?'최종 결과':month<data!.today.slice(0,7)?'마지막 날 인증 접수 중':'하루에 한 번, 인증하면 1점'} · 동점은 공동 우승</p>
       {rows.map(r=>{
        const pct=Math.round(100*r.points/elapsed);
        return <div className="hbScore" key={r.id}>
         <b>{r.points?rows.findIndex(x=>x.points===r.points)+1+'위':'–'}</b><strong>{r.name}</strong>
         <div style={{background:r.soft}}><div style={{width:pct+'%',background:r.color}}/></div>
         <span>{r.points}일</span><span>{pct}%</span>
        </div>
       })}
       <small>달성률은 이달 {elapsed}일 기준이에요. 다음 달 1일 오전 10시(한국 시간)에 결과가 확정돼요.</small>
      </>}
      {winningPrize&&<div className="hbAward"><strong>🎁 {winningPrize.title}</strong>{winningPrize.sponsor&&<p>제공 · {winningPrize.sponsor}</p>}{!!winningPrize.picture&&<img alt={winningPrize.title} src={apiUrl('/api/habits?photo='+winningPrize.revision)}/>}</div>}
      {!finished&&(!prize||!!prize.mine)&&<button onClick={()=>{T(prize?.title||'');S(prize?.sponsor||'');C(false);V('prize')}}>{prize?'상품 수정':'이달의 상품 등록'}</button>}
      {!!leaders(award).length&&<button className="hbPrimary" onClick={share}>{finished?'결과 공유하기':'현재 순위 공유하기'}</button>}
      {notice&&<p>{notice}</p>}
      {view==='rank'&&<details><summary>역대 습관왕</summary>{!history.length&&<p>아직 확정된 우승자가 없어요.</p>}
       {history.map(m=><button className="hbPast" key={m} onClick={()=>{D(m+'-01');A('')}}>{m}　{summary(m)}<br/>{data?.prizes.find(p=>p.month===m)?.title}</button>)}</details>}
     </>}
     {view==='prize'&&<>
      <h2>{+month.slice(5)}월 상품</h2>
      <fieldset disabled={busy}>
       <label>상품명<input value={title} maxLength={40} placeholder="예) 치킨 한 마리" onChange={e=>T(e.target.value)}/></label>
       <label>제공자 (선택)<input value={sponsor} maxLength={20} onChange={e=>S(e.target.value)}/></label>
       <label className="hbUpload">{preview||(!clear&&prize?.picture)?<img alt="상품" src={preview||apiUrl('/api/habits?photo='+prize?.revision)}/>:<Camera/>}상품 사진 선택 (선택)<input type="file" accept="image/*" onChange={e=>{select(e.target.files?.[0]);e.target.value=''}}/></label>
       {(preview||!!(!clear&&prize?.picture))&&<button onClick={()=>{P(undefined);C(true)}}>사진 빼기</button>}
       <small>누구나 볼 수 있어요. 기프티콘 바코드나 쿠폰 번호는 올리지 마세요. 상품은 직접 전달해 주세요.</small>
       <button className="hbPrimary" disabled={!title.trim()} onClick={()=>save('prize')}>상품 저장</button>
      </fieldset>
     </>}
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
        <b style={paint(m)}>{m.name}</b><span>{p?held(p)?'점수 보류':time(p)+' 인증':view==='day'?'미인증':target(m.id)?.goal||'목표 설정'}</span>{!p&&view==='pick'&&<Plus size={16}/>}
       </button>
      })}</div>
      {day!==today&&canPost(day,now)&&<p>어제 인증은 오늘 오전 10시까지 가능해요.</p>}
     </>}
     {view==='zoom'&&proof&&<div className="hbZoom"><img src={src(proof)} alt={proof.goal} onClick={()=>V('detail')}/></div>}
     {view==='detail'&&proof&&<>
      <h2>{person?.name} · {proof.goal}</h2>
      <p>{label(day)} · {dayAt(proof.created)!==day?'다음 날 ':''}{time(proof)} 인증 (한국 시간)</p>
      <button className="hbImage" aria-label="사진 확대" onClick={()=>V('zoom')}><img src={src(proof)} onLoad={()=>mark(proof.revision)} alt={proof.goal}/><ZoomIn/></button>
      {held(proof)?<div className="hbAward">
       <strong>{proof.status==='duplicate'?'같은 사진이 이미 있어요':proof.status==='uncertain'?'목표와의 관련성이 불분명해요':'AI 확인이 끝나지 않았어요'} · {final?'마감':'점수 보류'}</strong>
       {final?<p>마감 전 승인이 없어 점수에서 제외됐어요.</p>:proof.mine?<p>다른 가족이 자기 기기에서 이 사진을 확인하면 1점이 반영돼요.</p>:<>
       <p>목표에 맞는 사진인지 확인하고 본인 이름을 선택해 주세요.</p>
       <div className="hbReview">{people.filter(m=>m.id!==member).map(m=><button key={m.id} style={reviewer===m.id?paint(m):undefined} aria-pressed={reviewer===m.id} onClick={()=>F(m.id)}>{m.name}</button>)}</div>
       <button className="hbPrimary" disabled={!reviewer||busy||seen!==proof.revision} onClick={()=>save('approve')}>사진 확인하고 1점 인정</button></>}
      </div>:proof.status==='approved'?<p>{people.find(m=>m.id===proof.reviewer)?.name} 확인 완료</p>:proof.status==='ai'?<p>AI가 목표와 관련된 사진으로 판단했어요.</p>:null}
      {proof.memo&&<p>{proof.memo}</p>}
      <div className="hbRow"><button onClick={()=>open('day')}>이날 사진 모아보기</button>{!!proof.mine&&<div><button onClick={()=>V('edit')}>수정</button><button onClick={()=>V('remove')}>삭제</button></div>}</div>
     </>}
     {view==='remove'&&<><h2>인증을 삭제할까요?</h2><p>{label(day)} {person?.name}의 사진과 메모가 사라져요.</p><div className="hbRow"><button disabled={busy} onClick={()=>V('detail')}>취소</button><button disabled={busy} onClick={()=>save('delete')}>삭제하기</button></div></>}
     {(view==='add'||view==='edit')&&<>
      <h2>{person?.name} · {proof?.goal||current?.goal}</h2><p>{label(day)} {view==='edit'?'인증 수정':'인증'}</p>
      {!proof&&current?.guide&&<p>{current.guide}</p>}
      <fieldset disabled={busy}>
       {!photo&&<small>사진을 선택하면 기기에서 AI가 목표와 비교해요. 첫 다운로드 약 430MB · Wi-Fi 권장</small>}
       <label className="hbUpload">{preview||proof?<img src={preview||src(proof!)} alt="인증 미리보기"/>:<Camera size={34}/>}
        {photo||proof?'사진 바꾸기':'사진 찍기 또는 선택 (필수)'}<input type="file" accept="image/*" onChange={e=>{select(e.target.files?.[0]);e.target.value=''}}/>
       </label>
       <input aria-label="한 줄 메모" placeholder="한 줄 메모 (선택)" maxLength={100} value={memo} onChange={e=>N(e.target.value)}/>
       <small>링크가 있는 누구나 사진과 메모를 볼 수 있어요.</small>
       {photo&&(decision==='checking'?<><p role="status">사진과 목표를 비교하는 중이에요…</p><button onClick={stop}>기다리지 않고 가족 확인으로 전환</button></>:<p>{decision==='match'?'목표와 관련 있어 보여요. 중복 사진은 보류돼요.':'가족 한 명이 확인하면 점수가 반영돼요.'}</p>)}
       <button className="hbPrimary" disabled={decision==='checking'||(!photo&&!proof)} onClick={()=>save(view)}>{photo&&decision==='pending'||photo&&decision==='uncertain'?'가족 확인 요청':proof?'수정 저장':'인증하기'}</button>
      </fieldset>
     </>}
    </>}
    {busy&&<p role="status">처리 중…</p>}{error&&<p role="alert">{error}</p>}
   </div>
  </dialog>
 </section>
}
