/* PixelEasy compression laboratory. User images never leave the browser. */
(function(root){
  'use strict';
  function fitDimensions(w,h,max){
    if(![w,h,max].every(Number.isFinite)||w<1||h<1||max<1)throw Error('invalid dimensions');
    const s=Math.min(1,max/Math.max(w,h));return [Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s))];
  }
  function compareRGB(a,b){
    if(!a.length||a.length!==b.length||a.length%4)throw Error('pixel buffers mismatch');
    let squared=0;for(let i=0;i<a.length;i+=4){for(let j=0;j<3;j++){const d=a[i+j]-b[i+j];squared+=d*d;}}
    const mse=squared/(a.length/4*3);return mse===0?Infinity:10*Math.log10(255*255/mse);
  }
  function changePercent(before,after){if(before<=0||after<0)throw Error('invalid size');return (after-before)/before*100;}
  const FORMATS=[{label:'JPG',mime:'image/jpeg',ext:'jpg'},{label:'WebP',mime:'image/webp',ext:'webp'},{label:'PNG',mime:'image/png',ext:'png'}];
  const api={fitDimensions,compareRGB,changePercent,FORMATS};
  if(typeof module==='object'&&module.exports){module.exports=api;return;}
  const lang=document.documentElement.lang==='en'?'en':'ko';
  const T={
    ko:{choose:'사진 또는 실험용 샘플을 선택하세요.',ready:'선택 완료. 실험 시작을 눌러 주세요.',loading:'샘플 읽는 중…',running:'압축 실험 중…',done:'비교 완료',fail:'이미지를 읽거나 변환하지 못했습니다. 다른 JPG, PNG, WebP 사진을 선택해 주세요.',large:'파일은 30MB 이하만 지원합니다.',unsupported:'이 브라우저에서는 선택한 형식을 인코딩할 수 없습니다.',equal:'픽셀 동일',before:'원본 대비',reference:'비교 기준',after:'변환 결과',download:'저장',quality:'품질',lossless:'무손실',original:'선택 파일',size:'용량',dimensions:'해상도',psnr:'PSNR',comparison:'비교 화면',stale:'설정이 바뀌었어요. 다시 실험해 주세요.',noSelection:'먼저 사진을 선택하세요.',partial:'일부 형식은 브라우저에서 지원되지 않았습니다.',invalid:'품질 1~100, 최대 긴 변 1~2400px 범위 내로 설정하세요.'},
    en:{choose:'Choose a photo or a test sample.',ready:'Ready. Start the experiment.',loading:'Loading sample…',running:'Running compression experiment…',done:'Comparison complete',fail:'Could not decode or encode the image. Choose another JPG, PNG or WebP.',large:'Files must be 30 MB or smaller.',unsupported:'This browser cannot encode the selected format.',equal:'Identical pixels',before:'vs. selected file',reference:'Reference',after:'Converted result',download:'Save',quality:'Quality',lossless:'Lossless',original:'Selected file',size:'Size',dimensions:'Dimensions',psnr:'PSNR',comparison:'Preview',stale:'Settings changed. Run the experiment again.',noSelection:'Choose an image first.',partial:'Some formats were not supported by this browser.',invalid:'Choose quality 1–100 and a maximum long edge of 1–2400 px.'}
  }[lang];
  const $=id=>document.getElementById(id);
  const el=(tag,txt,cls)=>{const d=document.createElement(tag);if(txt!==undefined)d.textContent=txt;if(cls)d.className=cls;return d;};
  const source=$('lab-file'),quality=$('lab-quality'),edge=$('lab-edge'),status=$('lab-status'),run=$('lab-run'),results=$('lab-results'),preview=$('lab-preview'),split=$('lab-split'),zoom=$('lab-zoom');
  let selected=null,serial=0,urls=[],referenceURL='',active=[],chosen=null,controller=null;
  function url(blob){const x=URL.createObjectURL(blob);urls.push(x);return x;}
  function clearOutputs(){
    preview.hidden=true;results.replaceChildren();$('lab-original').removeAttribute('src');$('lab-output').removeAttribute('src');
    for(const u of urls)URL.revokeObjectURL(u);urls=[];referenceURL='';active=[];chosen=null;
  }
  function changeSelection(file){
    serial++;controller?.abort();controller=null;clearOutputs();selected=file;
    $('lab-name').textContent=file?file.name+' · '+new Intl.NumberFormat(lang).format(file.size)+' B':'';
    run.disabled=!file;status.textContent=file?T.ready:T.choose;
  }
  source.addEventListener('change',()=>{const f=source.files?.[0];changeSelection(f||null);});
  document.querySelectorAll('[data-lab-sample]').forEach(button=>button.addEventListener('click',async()=>{
    changeSelection(null);source.value='';const token=serial;controller=new AbortController();status.textContent=T.loading;
    try{
      const name=button.dataset.labSample;
      const res=await fetch('/lab-samples/'+name+'.png',{signal:controller.signal});
      if(!res.ok)throw Error('sample');
      const blob=await res.blob();if(token!==serial)return;
      const sample=new File([blob],name+'.png',{type:'image/png'});changeSelection(sample);
    }catch(e){if(token===serial)status.textContent=T.fail;}
  }));
  for(const i of [quality,edge])i.addEventListener('input',()=>{
    $('lab-q-value').textContent=quality.value+'%';
    if(!selected)return;
    serial++;clearOutputs();run.disabled=!selected;
    if(selected)status.textContent=T.stale;
  });
  function decode(blob){
    return new Promise((resolve,reject)=>{
      const u=URL.createObjectURL(blob),img=new Image();
      const finish=(ok)=>{clearTimeout(timer);img.onload=img.onerror=null;URL.revokeObjectURL(u);ok?resolve(img):reject(Error('decode'));};
      const timer=setTimeout(()=>finish(false),15000);
      img.onload=()=>finish(true);img.onerror=()=>finish(false);img.src=u;
    });
  }
  const encode=(c,type,q)=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('encode')),type,q));
  function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  function drawOpaque(c,img){const ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);return ctx;}
  function bytes(n){return new Intl.NumberFormat(lang).format(n)+' B ('+(n/1000).toFixed(1)+' KB)';}
  function score(v){return Number.isFinite(v)?v.toFixed(2)+' dB':T.equal;}
  function selectOutput(row){
    chosen=row;preview.hidden=false;$('lab-original').src=referenceURL;$('lab-output').src=row.url;
    $('lab-output-title').textContent=T.after+' · '+row.label;
    $('lab-compare-view').style.aspectRatio=row.w+'/'+row.h;split.value='50';zoom.value='1';applyView();
    results.querySelectorAll('button[data-compare]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.compare===row.label)));
  }
  function applyView(){
    const percent=Number(split.value);$('lab-compare-view').style.setProperty('--split',percent+'%');$('lab-compare-view').style.setProperty('--zoom',zoom.value);
    $('lab-split-value').textContent=percent+'%';
  }
  split.addEventListener('input',applyView);zoom.addEventListener('change',applyView);
  function resultCard(row,before){
    const article=el('article',undefined,'lab-result');
    article.append(el('h3',row.label));
    if(row.error){article.append(el('p',T.unsupported));return article;}
    article.append(el('strong',bytes(row.blob.size),'lab-bytes'));
    const delta=changePercent(before,row.blob.size);article.append(el('p',(delta>0?'+':'')+delta.toFixed(1)+'% '+T.before));
    article.append(el('p',row.w+' × '+row.h+' px · '+T.psnr+': '+score(row.psnr)));
    const btn=el('button',T.comparison);btn.type='button';btn.dataset.compare=row.label;btn.setAttribute('aria-pressed','false');btn.addEventListener('click',()=>selectOutput(row));
    const dl=el('a',T.download,'lab-download');dl.href=row.url;dl.download='PixelEasy-lab.'+row.ext;
    const buttons=el('div',undefined,'lab-actions');buttons.append(btn,dl);article.append(buttons);return article;
  }
  run.addEventListener('click',async()=>{
    if(!selected){status.textContent=T.noSelection;return;}
    if(selected.size>30e6){status.textContent=T.large;return;}
    if(!quality.checkValidity()||!edge.checkValidity()){status.textContent=T.invalid;return;}
    const q=Number(quality.value)/100,max=Number(edge.value);
    if(!Number.isFinite(q)||q<.01||q>1||!Number.isInteger(max)||max<1||max>2400){status.textContent=T.invalid;return;}
    const token=++serial, file=selected;clearOutputs();run.disabled=true;status.textContent=T.running;
    let refCanvas=null,outCanvas=null;
    try{
      const detected=window.PixelEasyCheck.sniff(new Uint8Array(await file.slice(0,16).arrayBuffer()));
      if(!detected)throw Error('unsupported input');
      const img=await decode(file);if(token!==serial)return;
      const [w,h]=fitDimensions(img.naturalWidth,img.naturalHeight,max);
      refCanvas=canvas(w,h);const rc=drawOpaque(refCanvas,img),reference=rc.getImageData(0,0,w,h).data;
      const refBlob=await encode(refCanvas,'image/png');if(token!==serial)return;
      referenceURL=url(refBlob);
      for(const f of FORMATS){
        try{
          const blob=await encode(refCanvas,f.mime,q);if(token!==serial)return;
          if(blob.type!==f.mime)throw Error('encoder fallback');
          const out=await decode(blob);if(token!==serial)return;
          if(out.naturalWidth!==w||out.naturalHeight!==h)throw Error('unexpected dimensions');
          outCanvas=canvas(w,h);
          const oc=drawOpaque(outCanvas,out),pixels=oc.getImageData(0,0,w,h).data,psnr=compareRGB(reference,pixels);
          const row={...f,blob,w,h,psnr,url:url(blob)};active.push(row);
          results.append(resultCard(row,file.size));
        }catch(e){if(token!==serial)return;results.append(resultCard({...f,error:true},file.size));}
        finally{if(outCanvas){outCanvas.width=outCanvas.height=0;outCanvas=null;}}
      }
      if(token!==serial)return;
      if(active.length){selectOutput(active[0]);status.textContent=T.done+' · '+w+' × '+h+' px · '+T.reference+' '+w+' × '+h+' px'+(active.length<FORMATS.length?' · '+T.partial:'');}else status.textContent=T.fail;
    }catch(e){if(token===serial){clearOutputs();status.textContent=T.fail;}}
    finally{if(refCanvas)refCanvas.width=refCanvas.height=0;if(outCanvas)outCanvas.width=outCanvas.height=0;if(token===serial)run.disabled=!selected;}
  });
  window.addEventListener('pagehide',()=>{for(const u of urls)URL.revokeObjectURL(u);},{once:true});
  $('lab-q-value').textContent=quality.value+'%';
})(typeof window!=='undefined'?window:globalThis);
