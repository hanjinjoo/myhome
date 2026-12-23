import fs from 'node:fs';
const endpoint='https://our-family-garden-1028.ycqg-40.chatgpt.site/api/';
async function api(body){
 const url=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
 url.searchParams.set('audience','myhome-habit-review');
 const token=await fetch(url,{headers:{Authorization:'Bearer '+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}}).then(r=>r.json());
 const res=await fetch(endpoint+'habit-review',{method:'POST',headers:{Authorization:'Bearer '+token.value,'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!res.ok)throw Error('Review endpoint HTTP '+res.status);
 return res.json();
}
if(process.argv[2]==='check'){
 const items=await api({});
 fs.appendFileSync(process.env.GITHUB_OUTPUT,'run='+Boolean(items.length||process.env.GITHUB_EVENT_NAME==='push')+'\n');
 console.log('Queue connection OK');
}else{
 const {pipeline,RawImage}=await import('@huggingface/transformers');
 const classifier=await pipeline('zero-shot-image-classification','onnx-community/siglip2-base-patch16-224-ONNX',{dtype:'q8',revision:'dedd1e35000301332db9d8d769b3c0f9d5af72ad',cache_dir:'./model-cache'});
 classifier.tokenizer.model_max_length=64;
 async function compare(image,goal){
 const groups=[
   [/독서|책|읽기/,'책과 독서'],[/물 마|물마|수분|생수/,'물병과 물컵'],[/걷|산책|걸음|만보|러닝|달리|운동|헬스|필라테스|요가|런닝/,'운동 기록 화면','운동하는 모습','산책길'],
   [/식단|식사|샐러드|요리/,'음식 사진'],[/공부|학습|영어|필사|일기/,'공부하는 책상과 필기 노트'],[/달력/,'달력'],[/청소|정리/,'정리된 방'],[/양치/,'칫솔과 치약']
  ];
  const target=[goal,goal.replace(/매일|하루|[0-9]+\s*(분|시간|장|쪽|회|잔|번|km|ml)|하기$/gi,'').trim()].filter(Boolean);
  const otherLabels=['검은 화면 또는 빈 화면','흐릿하고 알아볼 수 없는 사진','셀카','반려동물 사진','채팅 화면','그 외의 사물'];
  for(const [pattern,...words] of groups)(pattern.test(goal)?target:otherLabels).push(...words);
  const labels=[...target,...otherLabels];
  const scores=await classifier(image,[...new Set(labels)],{hypothesis_template:'{}'});
  const expected=scores.filter(s=>target.includes(s.label));
  const other=scores.find(s=>!expected.includes(s));
  const best=expected[0].score;
  
 return best>=0.001&&best>other.score*2;
 }
 const blank=new RawImage(new Uint8ClampedArray(224*224*3),224,224,3);
 if(await compare(blank,'독서'))throw Error('Model check failed');
 console.log('Model check OK');
 const results=[];
 for(const item of await api({})){
  try{
   const response=await fetch(endpoint+'habits?photo='+encodeURIComponent(item.revision));
   if(!response.ok)continue;
   const image=await RawImage.fromBlob(await response.blob());
   results.push({revision:item.revision,match:await compare(image,item.goal)});
  }catch{console.log('Unreadable image left for family review')}
 }
 await api({results});
 console.log('Review endpoint write OK');
}