import {env} from 'cloudflare:workers';
import {allowedOrigin,visitorId} from '../../../lib/visitor';
import {familyMembers} from '../../../lib/family';
import {canPost,shift,monthAt,dayAt} from '../../../lib/habits';
const headers={'Cache-Control':'private, no-store'};
const error=(error:string,status=400)=>Response.json({error},{headers,status});
const stale=()=>error('기록이 바뀌었어요. 다시 열어 확인해 주세요.',409);
export async function GET(r:Request){
 const revision=new URL(r.url).searchParams.get('photo');
 if(!revision||!/^[a-f0-9-]{36}$/.test(revision))return error('사진을 찾지 못했어요.',404);
 const row=await env.DB!.prepare('SELECT photo FROM habit_proofs WHERE revision=? UNION ALL SELECT photo FROM habit_prizes WHERE revision=? AND length(photo)>0').bind(revision,revision).first<{photo:string}>();
 const file=row&&await env.BUCKET!.get(row.photo);
 return file?new Response(file.body,{headers:{...headers,'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff'}}):error('사진을 찾지 못했어요.',404);
}
export async function POST(r:Request){
 const owner=visitorId(r);
 if(!allowedOrigin(r)||!owner)return error('브라우저에서 다시 열어 주세요.',403);
 if(Number(r.headers.get('content-length'))>1600000)return error('사진이 너무 커요.');
 const db=env.DB!, bucket=env.BUCKET!;
 const ok=()=>Response.json({ok:true},{headers});
 try{
  const form=await r.formData();
  const val=(k:string)=>String(form.get(k)??'').trim();
  const month=val('month'),member=val('member'),action=val('action'),day=val('day');
  if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(month))return error('월을 확인해 주세요.');
  const now=Date.now(),today=dayAt(now);
  const closed=monthAt(today.slice(0,7),today.endsWith('-01')&&canPost(shift(today,-1),now)?-2:-1);
  if(action==='read'||(action==='delete'&&month<=closed)){
   await db.prepare(`INSERT OR IGNORE INTO habit_scores(id,points)
    SELECT substr(id,1,7)||substr(id,11), count(*) FROM habit_proofs
    WHERE status IN (\'legacy\',\'ai\',\'approved\') AND id < ? GROUP BY substr(id,1,7),substr(id,11)`).bind(monthAt(closed,1)).run();
  }
  if(action==='prize'){
   if(month<=closed)return error('마감된 달이에요.');
   const title=val('title'),sponsor=val('sponsor'),photo=form.get('photo');
   if(!title||title.length>40||sponsor.length>20)return error('상품명과 제공자를 확인해 주세요.');
   const prior=await db.prepare('SELECT owner,photo,revision FROM habit_prizes WHERE month=?').bind(month).first<{owner:string;photo:string;revision:string}>();
   if(prior&&(prior.owner!==owner||prior.revision!==val('revision')))return stale();
   const revision=crypto.randomUUID();
   let path=val('clear')==='yes'?'':prior?.photo||'';
   if(photo instanceof File){
    if(photo.size>1500000||photo.size<100||photo.type!=='image/jpeg')return error('사진을 확인해 주세요.');
    const bytes=new Uint8Array(await photo.arrayBuffer());
    if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-2)!==255||bytes.at(-1)!==217)return error('사진을 다시 선택해 주세요.');
    path='prizes/'+revision+'.jpg';
    await bucket.put(path,bytes,{httpMetadata:{contentType:'image/jpeg'}});
   }
   const saved=await db.prepare(`INSERT INTO habit_prizes(month,title,sponsor,photo,owner,revision) VALUES(?,?,?,?,?,?)
    ON CONFLICT(month) DO UPDATE SET title=excluded.title,sponsor=excluded.sponsor,photo=excluded.photo,revision=excluded.revision
    WHERE owner=excluded.owner AND revision=?`).bind(month,title,sponsor,path,owner,revision,val('revision')).run();
   if(!saved.meta.changes){if(path&&path!==prior?.photo)await bucket.delete(path);return stale()}
   if(prior?.photo&&prior.photo!==path)await bucket.delete(prior.photo).catch(()=>{});
   return ok();
  }
  if(action==='read'){
   const [goals,proofs,prizes,scores]=await db.batch([
    db.prepare('SELECT id,goal,guide,owner=? AS mine FROM habit_goals WHERE id LIKE ? OR id LIKE ?').bind(owner,month+':%',monthAt(month,-1)+':%'),
    db.prepare('SELECT id,status,reviewer,goal,memo,created,revision,owner=? AS mine FROM habit_proofs WHERE id LIKE ?').bind(owner,month+'-%'),
    db.prepare('SELECT month,title,sponsor,revision,owner=? AS mine,length(photo)>0 AS picture FROM habit_prizes WHERE month=? OR month<=?').bind(owner,month,closed),
    db.prepare('SELECT id,points FROM habit_scores ORDER BY id DESC')
   ]);
   return Response.json({month,today,closed,prizes:prizes.results,scores:scores.results,goals:goals.results,proofs:proofs.results},{headers});
  }
  if(!familyMembers.some(m=>m.id===member))return error('이름을 선택해 주세요.');
  const key=month+':'+member;
  if(action==='goal'){
   const goal=val('goal'),guide=val('guide');
   if(!goal||goal.length>40||guide.length>80)return error('목표를 확인해 주세요.');
   if(month<dayAt().slice(0,7)&&!canPost(shift(monthAt(month,1)+'-01',-1)))return error('지난달 목표는 마감됐어요.');
   const result=await db.prepare('INSERT INTO habit_goals(id,goal,guide,owner) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET goal=excluded.goal,guide=excluded.guide WHERE owner=excluded.owner').bind(key,goal,guide,owner).run();
   return result.meta.changes?ok():error('목표를 만든 브라우저에서 수정해 주세요.',403);
  }
  if(!day.startsWith(month+'-')||!/^\d{4}-\d\d-\d\d$/.test(day)||!['add','edit','delete','approve'].includes(action))return error('날짜를 확인해 주세요.');
  const id=day+':'+member;
  const old=await db.prepare('SELECT owner,revision,photo,goal,status,digest,reviewer FROM habit_proofs WHERE id=?').bind(id).first<{owner:string;revision:string;photo:string;status:string;goal:string;digest:string;reviewer:string}>();
  if(action==='approve'){
   const reviewer=val('reviewer');
   if(!old||old.revision!==val('revision'))return stale();
   if(month<=closed||old.owner===owner||member===reviewer||!familyMembers.some(m=>m.id===reviewer))return error('다른 가족의 브라우저에서 마감 전에 확인해 주세요.',403);
   const result=await db.prepare("UPDATE habit_proofs SET status='approved',reviewer=?,revision=? WHERE id=? AND revision=? AND status IN ('pending','duplicate','uncertain')").bind(reviewer,crypto.randomUUID(),id,old.revision).run();
   return result.meta.changes?ok():stale();
  }
  if(action==='add'){
   if(!canPost(day))return error('오늘만 인증할 수 있어요. 어제 인증은 오늘 오전 10시에 마감돼요.');
   if(old)return stale();
  }else if(!old||old.owner!==owner||old.revision!==val('revision'))return stale();
  if(action==='delete'&&old){
   const result=await db.prepare('DELETE FROM habit_proofs WHERE id=? AND revision=?').bind(id,old.revision).run();
   if(!result.meta.changes)return stale();
   await bucket.delete(old.photo).catch(()=>{});
   return ok();
  }
  const goal=await db.prepare('SELECT goal FROM habit_goals WHERE id=?').bind(key).first<{goal:string}>();
  if(!goal)return error('먼저 이달의 습관을 정해 주세요.');
  const memo=val('memo'),photo=form.get('photo'),revision=crypto.randomUUID();
  if(memo.length>100)return error('메모는 100자까지 가능해요.');
  let path=old?.photo;
  if(photo instanceof File){
   if(photo.size>1500000||photo.size<100||photo.type!=='image/jpeg')return error('사진을 다시 선택해 주세요.');
   const bytes=new Uint8Array(await photo.arrayBuffer());
   if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-2)!==255||bytes.at(-1)!==217)return error('JPEG 사진을 확인해 주세요.');
   path='habits/'+revision+'.jpg';
   await bucket.put(path,bytes,{httpMetadata:{contentType:'image/jpeg'}});
  }
  if(!path)return error('사진이 필요해요.');
  let digest=old?.digest||'',status=old?.status||'pending',reviewer=old?.reviewer||'';
  if(photo instanceof File){
   digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await photo.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
   const repeat=await db.prepare('SELECT id FROM habit_proofs WHERE digest=? AND id<>? LIMIT 1').bind(digest,id).first();
   reviewer='';
   status=repeat?'duplicate':val('decision')==='match'&&val('checkedGoal')===(old?.goal||goal.goal)?'ai':val('decision')==='uncertain'?'uncertain':'pending';
  }
  const result=await (old?db.prepare('UPDATE habit_proofs SET memo=?,photo=?,revision=?,digest=?,status=?,reviewer=? WHERE id=? AND revision=?').bind(memo,path,revision,digest,status,reviewer,id,old.revision)
   :db.prepare('INSERT OR IGNORE INTO habit_proofs(id,goal,photo,memo,owner,created,revision,digest,status) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,goal.goal,path,memo,owner,Date.now(),revision,digest,status)).run()
   .catch(async e=>{if(path&&path!==old?.photo)await bucket.delete(path);throw e});
  if(!result.meta.changes){if(path!==old?.photo)await bucket.delete(path);return stale()}
  if(old&&path!==old.photo)await bucket.delete(old.photo).catch(()=>{});
  return ok();
 }catch{return error('저장소에 연결하지 못했어요. 다시 시도해 주세요.',503)}
}
