"use client";
import {lazy,Suspense,useEffect,useState} from 'react';
import {Leaf,Lock,CalendarDays,Sparkles,Sprout} from 'lucide-react';
import ExternalBrowser from './external-browser';
import FamilyCalendar from './family-calendar';
const Habits=lazy(()=>import('./habits'));
const FortuneRoom=lazy(()=>import('./fortune-room'));
export default function Page(){
const [tab,T]=useState('calendar');
function navigate(v:string){T(v);window.location.hash=v==='calendar'?'':v}
useEffect(()=>{const sync=()=>T(['#fortune','#habits'].includes(location.hash)?location.hash.slice(1):'calendar');sync();window.addEventListener('hashchange',sync);return()=>window.removeEventListener('hashchange',sync)},[]);
return <div className={"shell "+(tab==="calendar"?"calendarShell":tab==="fortune"?"calendarShell fortuneShell":"calendarShell habitShell")}><aside><a href="./" className="brand"><Leaf/> 우리집 마당<span>.</span></a><small className="brandSub">OUR LITTLE FAMILY SPACE</small><div className="family"><span>🏡</span><b>함께라서, 우리 가족</b><p>평범한 날도 특별한 추억으로</p><small><Lock size={11}/> 링크로 함께하는 공간</small></div><div className="navTitle">우리의 공간</div><nav>
{(['calendar','habits','fortune'] as const).map(v=><button key={v} className={tab===v?'active':''} aria-current={tab===v?'page':undefined} onClick={()=>navigate(v)}>{v==='calendar'?<><CalendarDays size={19}/>우리 가족 달력</>:v==='habits'?<><Sprout size={19}/>습관 달력</>:<><Sparkles size={19}/>우리집 운세방</>}</button>)}
</nav><div className="sideNote"><Leaf size={22}/><p>작은 안부가 모여<br/>우리의 하루가 됩니다.</p><small>오늘도 편하게 들렀다 가요.</small></div><div className="profile"><span>☺</span><div><b>반가운 가족</b><small>오늘도 좋은 하루 보내요</small></div></div></aside><main><header><span>● &nbsp; 우리만의 이야기가 자라는 곳</span><span><Lock size={12}/> 누구나 참여 가능</span></header><div className="content"><ExternalBrowser/><div hidden={tab!=="calendar"}><FamilyCalendar active={tab==="calendar"}/></div>{tab==="habits"&&<Suspense fallback="달력을 여는 중…"><Habits/></Suspense>}{tab==="fortune"&&<Suspense fallback={<div className="fortuneLoading" role="status">별빛 다락방을 여는 중이에요…</div>}><FortuneRoom onBack={()=>navigate("calendar")}/></Suspense>}</div></main></div>
}
