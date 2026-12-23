import {env} from 'cloudflare:workers';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {dayAt,canPost,monthAt,shift} from '../../../lib/habits';
const issuer='https://token.actions.githubusercontent.com';
const keys=createRemoteJWKSet(new URL(issuer+'/.well-known/jwks'));
const repo='hanjinjoo/myhome';
const headers={'Cache-Control':'private, no-store'};
export async function POST(r:Request){
 try{
  const {payload:p}=await jwtVerify((r.headers.get('Authorization')||'').replace(/^Bearer /,''),keys,{issuer,audience:'myhome-habit-review',algorithms:['RS256'],maxTokenAge:'6m'});
  if(p.repository_id!=='1436845023'||p.repository!==repo||p.ref!=='refs/heads/main'||p.workflow_ref!==repo+'/.github/workflows/habit-review.yml@refs/heads/main'||!['schedule','push','workflow_dispatch'].includes(String(p.event_name)))throw Error();
 }catch{return new Response(null,{status:403})}
 const now=Date.now(),today=dayAt(now);
 const start=monthAt(today.slice(0,7),today.endsWith('-01')&&canPost(shift(today,-1),now)?-1:0);
 const db=env.DB!;
 const {results}=await r.json() as {results?:{revision:string;match:boolean}[]};
 if(!results){
  const rows=await db.prepare("SELECT revision,goal FROM habit_proofs WHERE status='queued' AND id>=? ORDER BY created LIMIT 12").bind(start).all();
  return Response.json(rows.results,{headers});
 }
 if(!Array.isArray(results)||results.length>12)return new Response(null,{status:400});
 const changes=results.filter(v=>typeof v.match==='boolean'&&typeof v.revision==='string').map(v=>db.prepare("UPDATE habit_proofs SET status=? WHERE revision=? AND status='queued' AND id>=?").bind(v.match?'ai':'uncertain',v.revision,start));
 if(changes.length)await db.batch(changes);
 return Response.json({ok:true},{headers});
}