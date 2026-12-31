const test=require('node:test'),assert=require('node:assert/strict');
const {fitDimensions,compareRGB,changePercent,FORMATS}=require('../lab.js');
test('fit preserves ratio and does not enlarge',()=>{
assert.deepEqual(fitDimensions(4000,2000,1600),[1600,800]);assert.deepEqual(fitDimensions(800,1200,600),[400,600]);assert.deepEqual(fitDimensions(640,480,1600),[640,480]);assert.deepEqual(fitDimensions(1,10000,100),[1,100]);assert.throws(()=>fitDimensions(0,640,100));
});
test('identical pixels are infinite PSNR and alpha is excluded',()=>{
assert.equal(compareRGB(Uint8Array.of(12,34,56,255),Uint8Array.of(12,34,56,1)),Infinity);
});
test('one-unit RGB difference is 48.13 dB',()=>{
assert.ok(Math.abs(compareRGB(Uint8Array.of(3,4,5,255),Uint8Array.of(4,5,6,255))-48.1308)<.0001);
assert.equal(compareRGB(Uint8Array.of(0,0,0,255),Uint8Array.of(255,255,255,255)),0);
assert.throws(()=>compareRGB(Uint8Array.of(0,0,0),Uint8Array.of(0,0,0)));
});
test('file size delta can increase or decrease',()=>{
assert.equal(changePercent(100,50),-50);assert.equal(changePercent(100,150),50);assert.throws(()=>changePercent(0,0));
assert.deepEqual(FORMATS.map(x=>x.mime),['image/jpeg','image/webp','image/png']);
});
