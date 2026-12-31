/* PixelEasy submission checker — all file inspection is local to the browser. */
(function(root){
  'use strict';
  const formats = ['JPG','PNG','WebP'];
  const maxFiles = 20, maxBytes = 50e6;
  function sniff(a) {
    const eq=(n,s)=>[...s].every((c,i)=>a[n+i]===c.charCodeAt(0));
    if(a.length>=8&&[137,80,78,71,13,10,26,10].every((x,i)=>a[i]===x))return 'PNG';
    if(a.length>=3&&a[0]===255&&a[1]===216&&a[2]===255)return 'JPG';
    if(a.length>=12&&eq(0,'RIFF')&&eq(8,'WEBP'))return 'WebP';
    return null;
  }
  function parseRule({format='any',kb='',width='',height=''}={}) {
    const num=(value,max)=>{
      const str=String(value).trim();
      if(!str)return null;
      if(!/^\d+$/.test(str)||Number(str)<1||Number(str)>max)throw Error('invalid-rule');
      return Number(str);
    };
    if(format!=='any'&&!formats.includes(format))throw Error('invalid-rule');
    return {format,kb:num(kb,50000),width:num(width,30000),height:num(height,30000)};
  }
  function evaluate(meta,r) {
    const checks=[];
    if(meta.error)return {pass:false,checks:[{key:'decode',pass:false}]};
    checks.push({key:'format',pass:r.format==='any'?formats.includes(meta.format):meta.format===r.format});
    if(r.kb!==null)checks.push({key:'bytes',pass:meta.bytes<=r.kb*1000});
    if(r.width!==null)checks.push({key:'width',pass:meta.width===r.width});
    if(r.height!==null)checks.push({key:'height',pass:meta.height===r.height});
    return {pass:checks.every(c=>c.pass),checks};
  }
  const cache=new WeakMap();
  async function inspect(blob) {
    if(cache.has(blob))return cache.get(blob);
    const promise=(async()=>{
      const meta={bytes:blob.size,format:null,width:null,height:null,error:null};
      if(blob.size>maxBytes)return {...meta,error:'too-large'};
      try{
        meta.format=sniff(new Uint8Array(await blob.slice(0,16).arrayBuffer()));
        if(!meta.format)return {...meta,error:'unsupported'};
        const mime={JPG:"image/jpeg",PNG:"image/png",WebP:"image/webp"}[meta.format];
        const url=URL.createObjectURL(blob.slice(0,blob.size,mime)),img=new Image();
        try{
          const dim=await new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>reject(Error('timeout')),15000);
            img.onload=()=>{clearTimeout(timer);resolve([img.naturalWidth,img.naturalHeight]);};
            img.onerror=()=>{clearTimeout(timer);reject(Error('decode'));};
            img.src=url;
          });
          [meta.width,meta.height]=dim;
          if(!meta.width||!meta.height)throw Error('empty');
          return meta;
        }finally {img.onload=null;img.onerror=null;img.src='';URL.revokeObjectURL(url);}
      }catch{return {...meta,error:'decode'};}
    })();
    cache.set(blob,promise);
    return promise;
  }
  const words={
    ko:{title:'사진 제출 규격 검사',intro:'사진을 선택하고 제출처가 요구하는 규격을 입력하세요. 파일을 변경하거나 전송하지 않습니다.',format:'허용 형식',any:'JPG / PNG / WebP 모두',limit:'파일당 최대 용량 (KB)',width:'정확한 가로 (px)',height:'정확한 세로 (px)',optional:'제한 없음',choose:'검사할 사진 선택 (최대 20장)',source:'검사 대상',original:'원본 사진',converted:'변환 결과',run:'규격 검사하기',clear:'목록 비우기',preset:'빠른 설정',custom:'직접 설정',local:'1KB = 1,000바이트. 브라우저에서 해석된 이미지 크기를 확인합니다. 기관의 최종 심사, 얼굴·배경·촬영 정보 등의 조건은 검사하지 않습니다.',waiting:'파일을 선택한 뒤 검사해 주세요.',busy:'변환이 끝난 뒤 검사해 주세요.',emptyOriginal:'변환 도구에서 사진을 먼저 선택해 주세요.',emptyConverted:'먼저 이미지 변환을 완료해 주세요. PDF 전체 파일은 이 검사기의 대상이 아닙니다.',checking:'검사 중…',invalid:'용량 및 픽셀 값은 범위 내 양의 정수로 입력하세요.',stale:'조건이나 파일이 변경되었습니다. 다시 검사해 주세요.',pass:'규격 충족',fail:'확인 필요',formatCheck:'실제 파일 형식',bytes:'정확한 파일 용량',pixels:'픽셀 크기',widthCheck:'가로 픽셀',heightCheck:'세로 픽셀',decode:'이미지 확인',unsupported:'지원되지 않는 파일 형식입니다. JPG·PNG·WebP만 검사합니다.',corrupt:'이미지를 읽을 수 없습니다. 파일 손상 여부를 확인하세요.',large:'50MB 초과 파일은 이 검사기에서 처리하지 않습니다.',unknown:'확인 불가',ok:'충족',no:'불충족',max:'한 번에 최대 20개 파일을 검사합니다. 초과 파일은 제외됩니다.',list:'파일별 검사 결과',passed:'충족',failed:'확인 필요',ext:'파일 확장자와 실제 형식이 다릅니다.',link:'독립 사진 규격 검사기 열기'},
    en:{title:'Photo submission checker',intro:'Choose images and enter the recipient’s requirements. Your files are not changed or uploaded.',format:'Accepted format',any:'Any JPG / PNG / WebP',limit:'Maximum size per file (KB)',width:'Exact width (px)',height:'Exact height (px)',optional:'No limit',choose:'Select photos (up to 20)',source:'Files to check',original:'Original images',converted:'Converted images',run:'Check requirements',clear:'Clear list',preset:'Quick settings',custom:'Custom settings',local:'1 KB = 1,000 bytes. Dimensions are decoded by your browser. This does not assess official acceptance, face position, background or camera metadata.',waiting:'Select files and run the check.',busy:'Wait until conversion finishes.',emptyOriginal:'Choose images in the converter first.',emptyConverted:'Complete image conversion first. The full PDF is not supported by this checker.',checking:'Checking…',invalid:'Enter positive whole numbers within the input limits.',stale:'Files or settings changed. Run the check again.',pass:'Meets selected requirements',fail:'Needs attention',formatCheck:'Actual file format',bytes:'Exact file size',pixels:'Dimensions',widthCheck:'Width',heightCheck:'Height',decode:'Image decoding',unsupported:'Unsupported file. Only JPG, PNG and WebP are checked.',corrupt:'Could not decode image. Check for corruption.',large:'Files over 50 MB are not checked.',unknown:'Unknown',ok:'Pass',no:'Fail',max:'Up to 20 files per check. Extra files are excluded.',list:'Individual file results',passed:'Passed',failed:'Needs attention',ext:'Filename extension differs from the detected format.',link:'Open standalone photo checker'}
  };
  const node=(tag,txt,cls)=>{const el=document.createElement(tag);if(txt!==undefined)el.textContent=txt;if(cls)el.className=cls;return el;};
  function mount(container,{en=false,getFiles=null,getDefaults=null,isBusy=()=>false}={}) {
    const inline=!!getFiles, prefix='pe-check-'+(inline?'inline':'page');
    let lang=en?'en':'ko',t=words[lang],selected=[],generation=0,results=[],lastSource=[],lastMode='',prevBusy=false,checked=false;
    const root=node('div',undefined,'pe-check');container.append(root);
    const heading=node('p',t.intro,'pe-check-intro');root.append(heading);
    const quick=node('div',undefined,'pe-check-quick'),quickLabel=node('span',t.preset);quick.append(quickLabel);root.append(quick);
    const fields=node('div',undefined,'pe-check-fields');root.append(fields);
    const inputs={},labels={};
    function labelField(key,type,max) {
      const lab=node('label');const caption=node('span');lab.append(caption);let inp=node(type==='select'?'select':'input');
      inp.id=prefix+'-'+key;lab.htmlFor=inp.id; if(type!=='select'){inp.type='number';inp.min='1';inp.max=String(max);inp.step='1';inp.inputMode='numeric';}
      lab.append(inp);fields.append(lab);inputs[key]=inp;labels[key]=caption;return inp;
    }
    const sel=labelField('format','select');for(const f of ['any',...formats]) {const o=node('option',f);o.value=f;sel.append(o);}
    labelField('kb','number',50000);labelField('width','number',30000);labelField('height','number',30000);
    const presets=[
      ['100 KB · JPG',{format:'JPG',kb:100,width:'',height:''}],
      ['500 KB · JPG',{format:'JPG',kb:500,width:'',height:''}],
      ['1 MB · JPG',{format:'JPG',kb:1000,width:'',height:''}],
      ['354 × 472 px · JPG',{format:'JPG',kb:'',width:354,height:472}],
      ['413 × 531 px · JPG',{format:'JPG',kb:'',width:413,height:531}],
      ['600 × 600 px · JPG',{format:'JPG',kb:'',width:600,height:600}]
    ];
    function setRule(r){for(const key of Object.keys(inputs))inputs[key].value=r[key]??(key==='format'?'any':'');invalidate();}
    for(const [name,r] of presets){const b=node('button',name);b.type='button';b.addEventListener('click',()=>setRule(r));quick.append(b);}
    for(const i of Object.values(inputs))i.addEventListener('input',invalidate);
    const toolbar=node('div',undefined,'pe-check-toolbar');root.append(toolbar);
    let file=null,fileLabel=null,source=null,sourceLabel=null,clear=null;
    if(inline){
      sourceLabel=node('label');sourceLabel.htmlFor=prefix+'-source';const span=node('span');sourceLabel.append(span);source=node('select');source.id=prefix+'-source';for(const value of ['original','converted']){const o=node('option');o.value=value;source.append(o);}source.value=getFiles('converted').length?'converted':'original';sourceLabel.append(source);toolbar.append(sourceLabel);source.addEventListener('change',invalidate);
    }else{
      fileLabel=node('label');fileLabel.htmlFor=prefix+'-files';const span=node('span');fileLabel.append(span);file=node('input');file.type='file';file.multiple=true;file.accept='image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';file.id=prefix+'-files';fileLabel.append(file);toolbar.append(fileLabel);
      file.addEventListener('change',()=>{selected=Array.from(file.files||[]).map(blob=>({blob,name:blob.name}));invalidate();if(selected.length)check();});
      clear=node('button');clear.type='button';clear.addEventListener('click',()=>{selected=[];file.value='';invalidate();});
    }
    const run=node('button',t.run,'pe-check-run');run.type='button';run.addEventListener('click',check);
    toolbar.append(run);if(clear)toolbar.append(clear);
    const status=node('p',t.waiting,'pe-check-status');status.setAttribute('role','status');root.append(status);
    const list=node('div',undefined,'pe-check-results');list.setAttribute('role','region');root.append(list);
    const note=node('p',t.local,'pe-check-note');root.append(note);
    function getCurrent(){return inline?getFiles(source.value):selected;}
    function rule(){return parseRule(Object.fromEntries(Object.entries(inputs).map(([key,i])=>[key,i.value])));}
    function redraw(){
      list.replaceChildren();
      if(!checked)return;
      const pass=results.filter(x=>x.result.pass).length;
      status.textContent=pass+' / '+results.length+' '+t.passed+' · '+(results.length-pass)+' '+t.failed;
      for(const {name,meta,result} of results){
        const row=node('article',undefined,'pe-check-result'),top=node('div',undefined,'pe-check-result-head');top.append(node('strong',name),node('span',result.pass?t.pass:t.fail,result.pass?'pe-pass':'pe-fail'));row.append(top);
        row.append(node('p',(meta.format||t.unknown)+' · '+new Intl.NumberFormat(lang).format(meta.bytes)+' B · '+(meta.width&&meta.height?meta.width+' × '+meta.height+' px':t.unknown)));
        if(meta.error){row.append(node('p',t[meta.error==='too-large'?'large':meta.error==='unsupported'?'unsupported':'corrupt'],'pe-check-note'));}
        else{
          const names={format:t.formatCheck,bytes:t.bytes,width:t.widthCheck,height:t.heightCheck};
          const ul=node('ul');for(const c of result.checks)ul.append(node('li',(c.pass?'✓ ':'✕ ')+names[c.key]+': '+(c.pass?t.ok:t.no),c.pass?'pe-check-ok':'pe-check-no'));row.append(ul);
          const ext=name.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase();
          if(ext&&!(meta.format==='JPG'?['jpg','jpeg','jpe'].includes(ext):ext===meta.format.toLowerCase()))row.append(node('p',t.ext,'pe-check-note'));
        }
        list.append(row);
      }
    }
    function invalidate(){generation++;checked=false;results=[];list.replaceChildren();run.disabled=inline&&isBusy();status.textContent=run.disabled?t.busy:getCurrent().length?t.stale:t.waiting;}
    async function check(){
      if(inline&&isBusy())return;
      let r;try{if(Object.values(inputs).some(i=>!i.checkValidity()))throw Error("invalid-rule");r=rule();}catch{invalidate();status.textContent=t.invalid;return;}
      const all=getCurrent();if(!all.length){invalidate();status.textContent=inline?(source.value==='converted'?t.emptyConverted:t.emptyOriginal):t.waiting;return;}
      const token=++generation;checked=false;list.replaceChildren();run.disabled=true;status.textContent=t.checking;const rows=[];
      try{
        for(const {blob,name} of all.slice(0,maxFiles)){const meta=await inspect(blob);if(token!==generation)return;rows.push({name,meta,result:evaluate(meta,r)});}
        if(token!==generation)return;results=rows;checked=true;redraw();if(all.length>maxFiles)status.textContent+=' · '+t.max;
      }finally{if(token===generation)run.disabled=inline&&isBusy();}
    }
    function localize(next){
      lang=next?'en':'ko';t=words[lang];heading.textContent=t.intro;quickLabel.textContent=t.preset;
      labels.format.textContent=t.format;labels.kb.textContent=t.limit;labels.width.textContent=t.width;labels.height.textContent=t.height;sel.options[0].textContent=t.any;
      for(const i of [inputs.kb,inputs.width,inputs.height])i.placeholder=t.optional;
      if(source){sourceLabel.firstElementChild.textContent=t.source;source.options[0].textContent=t.original;source.options[1].textContent=t.converted;}
      if(fileLabel)fileLabel.firstElementChild.textContent=t.choose;if(clear)clear.textContent=t.clear;
      run.textContent=t.run;note.textContent=t.local;list.setAttribute('aria-label',t.list);
      if(checked)redraw();else invalidate();
    }
    function sync(mode,nextEn){
      if(lang!==(nextEn?'en':'ko'))localize(nextEn);
      if(!inline)return;
      const cur=getCurrent().map(x=>x.blob),busy=isBusy();
      if(mode!==lastMode){lastMode=mode;if(getDefaults)setRule(getDefaults(mode));}
      if(prevBusy!==busy||cur.length!==lastSource.length||cur.some((x,i)=>x!==lastSource[i])){lastSource=cur;prevBusy=busy;invalidate();}
    }
    setRule(inline?(getDefaults?.()||{format:'any'}):presets[0][1]);localize(en);return {sync,check,localize};
  }
  const api={sniff,parseRule,evaluate,inspect,mount,words};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PixelEasyCheck=api;
})(typeof window!=='undefined'?window:globalThis);
