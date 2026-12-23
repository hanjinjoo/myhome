// Run only on the device. Only model files are fetched remotely.
let model;
self.onmessage=async({data:{image,goal,guide}})=>{
 try{
  const {pipeline,env,RawImage}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6/dist/transformers.min.js');
  env.allowLocalModels=false;
  env.backends.onnx.wasm.numThreads=1;
  model??=pipeline('zero-shot-image-classification','onnx-community/siglip2-base-patch16-224-ONNX',{dtype:'q8'});
  const classifier=await model;
  classifier.tokenizer.model_max_length=64;
  const groups=[
   [/독서|책|읽기/,'책과 독서'],[/물 마|물마|수분|생수/,'물병과 물컵'],[/걷|산책|걸음|만보|러닝|달리|운동|헬스|필라테스|요가|런닝/,'운동 기록 화면','운동하는 모습','산책길'],
   [/식단|식사|샐러드|요리/,'음식 사진'],[/공부|학습|영어|필사|일기/,'공부하는 책상과 필기 노트'],[/달력/,'달력'],[/청소|정리/,'정리된 방'],[/양치/,'칫솔과 치약']
  ];
  const target=[goal,goal.replace(/매일|하루|[0-9]+\s*(분|시간|장|쪽|회|잔|번|km|ml)|하기$/gi,'').trim(),guide?.slice(0,50)].filter(Boolean);
  const otherLabels=['검은 화면 또는 빈 화면','흐릿하고 알아볼 수 없는 사진','셀카','반려동물 사진','채팅 화면','그 외의 사물'];
  for(const [pattern,...words] of groups)(pattern.test(goal)?target:otherLabels).push(...words);
  const labels=[...target,...otherLabels];
  const scores=await classifier(await RawImage.fromBlob(image),[...new Set(labels)],{hypothesis_template:'{}'});
  const expected=scores.filter(s=>target.includes(s.label));
  const other=scores.find(s=>!expected.includes(s));
  const best=expected[0].score;
  self.postMessage(best>=0.001&&best>other.score*2?'match':'uncertain');
 }catch{model=null;self.postMessage('pending')}
};
