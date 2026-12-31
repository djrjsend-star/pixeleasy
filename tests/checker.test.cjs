const test=require('node:test'),assert=require('node:assert/strict');
const {sniff,parseRule,evaluate}=require('../checker.js');
const meta={format:'JPG',bytes:100000,width:354,height:472,error:null};
test('format determined by signature, not filename or mime',()=>{
  assert.equal(sniff(Uint8Array.from([255,216,255,224])),'JPG');
  assert.equal(sniff(Uint8Array.from([137,80,78,71,13,10,26,10])),'PNG');
  assert.equal(sniff(Buffer.from('RIFF0000WEBP')),'WebP');
  assert.equal(sniff(Buffer.from('hello.jpg')),null);
  assert.equal(sniff(Uint8Array.from([137,80,78])),null);
});
test('100 KB inclusive boundary is exact',()=>{
  const rule=parseRule({format:'JPG',kb:'100'});assert.equal(evaluate(meta,rule).pass,true);
  assert.equal(evaluate({...meta,bytes:100001},rule).pass,false);
  assert.equal(evaluate({...meta,bytes:99999},rule).pass,true);
});
test('all selected conditions must meet the rule',()=>{
  const rule=parseRule({format:'JPG',kb:'100',width:'354',height:'472'});
  assert.equal(evaluate(meta,rule).pass,true);
  for(const change of [{width:353},{height:471},{format:'PNG'},{bytes:100001},{error:'decode'}]){
    assert.equal(evaluate({...meta,...change},rule).pass,false);
  }
});
test('optional dimensions and format rules',()=>{
  assert.equal(evaluate({...meta,format:'WebP'},parseRule({format:'any'})).pass,true);
  assert.equal(evaluate({...meta,format:'GIF'},parseRule({format:'any'})).pass,false);
  assert.equal(evaluate({...meta,width:1},parseRule({width:'',height:472})).pass,true);
  assert.equal(evaluate({...meta,error:'unsupported'},parseRule({})).pass,false);
});
test('invalid numerical and format rules are rejected',()=>{
  for(const r of [{kb:0},{kb:-1},{kb:1.2},{kb:'100e2'},{kb:50001},{width:30001},{height:'text'},{format:'GIF'}])assert.throws(()=>parseRule(r));
});
