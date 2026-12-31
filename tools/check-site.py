"""Static, offline SEO/link regression check. Run: python tools/check-site.py."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
import json
ROOT=Path(__file__).resolve().parents[1]
SITE='https://pixeleasy.pages.dev'
class Page(HTMLParser):
    def __init__(self,text):
        super().__init__(convert_charrefs=True)
        self.lang='';self.canonical=[];self.alts={};self.title='';self.h1=0;self.description=[];self.ids=set();self.links=[];self.footer=[];self.in_footer=False;self.in_title=False;self.in_json=False;self.jsons=[];self.jsonbuf=''
        self.feed(text)
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='html':self.lang=a.get('lang','')
        if tag=='h1':self.h1+=1
        if tag=='title':self.in_title=True
        if tag=='footer':self.in_footer=True
        if tag=='script' and a.get('type')=='application/ld+json':self.in_json=True;self.jsonbuf=''
        if 'id' in a:self.ids.add(a['id'])
        if tag=='link' and a.get('rel')=='canonical':self.canonical.append(a.get('href'))
        if tag=='link' and a.get('rel')=='alternate':self.alts[a.get('hreflang')]=a.get('href')
        if tag=='meta' and a.get('name')=='description':self.description.append(a.get('content',''))
        if tag in ('a','link','script','img'):
            u=a.get('href',a.get('src'))
            if u:self.links.append(u)
            if u and tag=='a' and self.in_footer:self.footer.append(u)
    def handle_endtag(self,tag):
        if tag=='title':self.in_title=False
        if tag=='footer':self.in_footer=False
        if tag=='script' and self.in_json:self.in_json=False;self.jsons.append(json.loads(self.jsonbuf))
    def handle_data(self,data):
        if self.in_title:self.title+=data
        if self.in_json:self.jsonbuf+=data
pages={('/' if p.name=='index.html' else '/'+p.stem):Page(p.read_text(encoding='utf-8')) for p in ROOT.glob('*.html')}
locations=[x.text for x in ET.parse(ROOT/'sitemap.xml').getroot().iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
assert len(locations)==len(set(locations)) and set(locations)=={SITE+x for x in pages},'Sitemap and HTML files differ'
seen=set()
for path,p in pages.items():
    def check(ok,issue):
        assert ok,f'{path}: {issue}'
    check(p.title.strip() and p.title not in seen,'missing or duplicate title');seen.add(p.title)
    check(p.h1==1 and len(p.description)==1 and p.description[0].strip(),'invalid H1 or description')
    check(p.canonical==[SITE+path],'canonical mismatch')
    check(set(p.alts)=={'ko','en','x-default'} and p.alts.get(p.lang)==SITE+path and p.alts['x-default']==p.alts['ko'],'invalid language alternates')
    for alternate in p.alts.values():
        check(alternate.startswith(SITE) and alternate[len(SITE):] in pages and pages[alternate[len(SITE):]].alts==p.alts,'non-reciprocal language alternate')
    check(len(p.jsons)==1 and p.jsons[0].get('@context')=='https://schema.org','missing/invalid structured data')
    graph=p.jsons[0]['@graph']
    check(any(x.get('@id')==SITE+path+'#page' and x.get('inLanguage')==p.lang for x in graph),'wrong page entity')
    if path.startswith('/guide-'):
        check(any(x.get('@type')=='Article' for x in graph) and any(x.get('@type')=='BreadcrumbList' for x in graph),'missing article or breadcrumb')
    suffix='-en' if p.lang=='en' else ''
    check(all('/'+k+suffix in p.footer for k in ('about','privacy','terms','contact','guides')),'missing footer navigation')
    for u in p.links:
        if u.startswith(SITE) or u.startswith('/') or u.startswith('#'):
            parsed=urlsplit(u);target=parsed.path or path
            if target in pages:
                check(not parsed.fragment or parsed.fragment in pages[target].ids,f'broken page anchor: {u}')
            else:check((ROOT/target.lstrip('/')).is_file(),f'broken internal link or file: {u}')
robots=(ROOT/'robots.txt').read_text()
assert 'User-agent: OAI-SearchBot\nAllow: /' in robots and 'User-agent: *\nAllow: /' in robots
assert f'Sitemap: {SITE}/sitemap.xml' in robots
assert (ROOT/'ads.txt').is_file(),'ads.txt missing'
print(f'PASS: {len(pages)} pages; {len(locations)} sitemap URLs; canonical, reciprocal hreflang, JSON-LD, trust links, assets and crawl declarations.')
