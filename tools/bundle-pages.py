"""Bundle critical runtime, styles and sample images into HTML for resilient static hosting.
Run on the repository root with python tools/bundle-pages.py; safe to rerun.
Source CSS/JS files stay in the repository for maintenance and tests.
"""
from pathlib import Path
import re,base64,json
root=Path(__file__).resolve().parents[1]
def code(name):return (root/name).read_text(encoding='utf-8')
def script(name,js=None):
    text=js if js is not None else code(name)
    assert not re.search(r'</script',text,re.I),name
    return '<script data-pe-bundle="'+name+'">\n'+text+'\n</script>'
def css(name):
    text=code(name);assert '</style' not in text.lower()
    return '<style data-pe-bundle="'+name+'">\n'+text+'\n</style>'
def b64(name):return base64.b64encode((root/name).read_bytes()).decode()
def replace_tag(s,tag,name,output,old):
    pat=rf'<{tag} data-pe-bundle="{re.escape(name)}">.*?</{tag}>'
    if re.search(pat,s,re.S):return re.sub(pat,lambda _:output,s,flags=re.S,count=1)
    assert old in s,(name,old)
    return s.replace(old,output,1)
for p in sorted(root.glob('*.html')):
    s=p.read_text(encoding='utf-8')
    # The root tools already use inline core conversion code: only bundle helper dependencies.
    if 'data-page=' in s:
        s=replace_tag(s,'script','workbench-content.js',script('workbench-content.js',code('workbench-content.js').replace("const style=document.createElement('link');style.rel='stylesheet';style.href='/checker.css';document.head.append(style);","/* checker styles already bundled into the page */")),'<script src="/workbench-content.js"></script>')
        if 'data-pe-bundle="checker.js"' not in s:s=s.replace('<script data-pe-bundle="workbench-content.js">',script('checker.js')+'\n<script data-pe-bundle="workbench-content.js">',1)
        else:s=re.sub(r'<script data-pe-bundle="checker.js">.*?</script>',lambda _:script('checker.js'),s,flags=re.S,count=1)
        if 'data-pe-bundle="checker.css"' not in s:s=s.replace('</head>',css('checker.css')+'\n</head>',1)
        else:s=re.sub(r'<style data-pe-bundle="checker.css">.*?</style>',lambda _:css('checker.css'),s,flags=re.S,count=1)
    else:
        for n in ('guides.css','checker.css','lab.css'):
            marker='<link rel="stylesheet" href="/'+n+'">'
            if marker in s or 'data-pe-bundle="'+n+'"' in s:s=replace_tag(s,'style',n,css(n),marker)
        if p.name in ('photo-checker.html','photo-checker-en.html','compression-lab.html','compression-lab-en.html'):
            s=replace_tag(s,'script','checker.js',script('checker.js'),'<script src="/checker.js" defer></script>')
        if p.name.startswith('compression-lab'):
            # Define samples from their original bytes once. Use those bytes for both the
            # rendered image and the input File; network access is not needed for experiments.
            s=s.replace('<script src="/lab.js" defer></script>','')
            for name in ('gradient','document','texture'):
                s=s.replace('src="/lab-samples/'+name+'.png"','data-pe-sample="'+name+'"')
                s=s.replace('href="/lab-samples/'+name+'.png" download','href="/lab-samples/'+name+'.png" data-pe-download="'+name+'" download')
            samples={n:b64('lab-samples/'+n+'.png') for n in ('gradient','document','texture')}
            samplejs='const peSamples='+json.dumps(samples,separators=(',',':'))+';\n'+'''for(const [name,b64] of Object.entries(peSamples)){
 const data='data:image/png;base64,'+b64;
 document.querySelectorAll('[data-pe-sample="'+name+'"]').forEach(x=>x.src=data);
 document.querySelectorAll('[data-pe-download="'+name+'"]').forEach(x=>{x.href=data;x.download=name+'.png';});
}
function peSample(name){const data=Uint8Array.from(atob(peSamples[name]),x=>x.charCodeAt(0));return new Blob([data],{type:'image/png'});}
'''
            lab=code('lab.js').replace("const res=await fetch('/lab-samples/'+name+'.png',{signal:controller.signal});\n      if(!res.ok)throw Error('sample');\n      const blob=await res.blob();","const blob=peSample(name);")
            assert "const blob=peSample(name);" in lab
            full=script('lab.js',samplejs+'\n'+lab)
            pattern=r'<script data-pe-bundle="lab\.js">.*?</script>'
            if re.search(pattern,s,re.S):s=re.sub(pattern,lambda _:full,s,flags=re.S,count=1)
            else:s=s.replace('</body>',full+'\n</body>',1)
        if p.name in ('guide-document-text.html','guide-document-text-en.html'):
            s=re.sub(r"src=['\"](?:/lab-samples/document\.png|data:image/png;base64,[^'\"]+)['\"]",lambda _: 'src="data:image/png;base64,'+b64('lab-samples/document.png')+'"',s)
    # Provide reproducible source/data through stable repo files even if preview asset routing
    # differs. Both direct assets and source file paths remain in the repository.
    for name in ('lab-samples/benchmark.json','lab-samples/size-study.json','tools/benchmark.py','tools/size-study.py'):
        s=re.sub(r'href="/'+re.escape(name)+r'"(?: download)?','href="https://github.com/djrjsend-star/pixeleasy/blob/68bcdca0505186e26b643ed492cc3436a3f405d2/'+name+'"',s)
    p.write_text(s,encoding='utf-8')
print('Bundled',len(list(root.glob('*.html'))),'HTML pages')
