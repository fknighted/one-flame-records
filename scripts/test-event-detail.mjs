// Public event routes and metadata use actual code with isolated service queries.
// No credentials, live queries or owner writes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
function load(file, imports={}) {
  const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  const m={exports:{}};
  new Function('require','module','exports',code)(name=>{if(!(name in imports))throw Error(`Unexpected import ${name} in ${file}`);return imports[name];},m,m.exports);
  return m.exports;
}
const ID='00000000-0000-4000-8000-000000000001';
const helpers=load('src/lib/events.ts');
let row={id:ID,title:'Fixture Earthstrong',type:'other',event_date:'2026-12-05T00:00:00Z',end_date:null,location:'Fixture venue',description:'Admission: Buy out the bar.\nMenu: pizza, sip.\n<script>private()</script>',tickets_url:null,image_url:'/events/fixture.png',image_alt:'Cartoon guest',is_public:true,updated_at:'2026-12-03T00:00:00Z'};
let queryLog=[],error=null;
const service={from(table){const filters={};const entry={table,filters,select:null};queryLog.push(entry);const q={select(fields){entry.select=fields;return q;},eq(key,val){filters[key]=val;return q;},maybeSingle:async()=>({data:row&&Object.entries(filters).every(([k,v])=>row[k]===v)?{...row}:null,error})};return q;}};
const data=load('src/lib/public-event.ts',{'server-only':{},'@/lib/supabase/server':{createServiceClient:()=>service}});
const link={default:({children,...props})=>jsxRuntime.jsx('a',{...props,children})};
const image={default:props=>jsxRuntime.jsx('img',{src:props.src,alt:props.alt})};
const route=load('src/app/(public)/events/[id]/page.tsx',{'react/jsx-runtime':jsxRuntime,'next/link':link,'next/image':image,'next/navigation':{notFound(){throw Error('notFound:404');}},'@/lib/public-event':data,'@/lib/events':helpers,'@/lib/sound-system':{buttonClasses:()=>''}});
const props=id=>({params:Promise.resolve({id})});
assert.equal(route.dynamic,'force-dynamic','event details cannot persist public content after a privacy change');
assert.equal(route.generateStaticParams,undefined,'private events are never enumerated at build');
for(const id of ['invalid','../private',`${ID}?secret=1`]) {
  queryLog=[];await assert.rejects(()=>route.default(props(id)),/notFound:404/);await assert.rejects(()=>route.generateMetadata(props(id)),/notFound:404/);assert.equal(queryLog.length,0,'invalid IDs never reach privileged database client');
}
for(const hidden of [null,{...row,is_public:false}]) {
  const keep=row;row=hidden;queryLog=[];await assert.rejects(()=>route.default(props(ID)),/notFound:404/);await assert.rejects(()=>route.generateMetadata(props(ID)),/notFound:404/);
  assert.ok(queryLog.every(q=>q.table==='events'&&q.filters.id===ID&&q.filters.is_public===true),'page and metadata both explicitly require a public event');row=keep;
}
const metadata=await route.generateMetadata(props(ID));assert.equal(metadata.title,'Fixture Earthstrong');assert.equal(metadata.alternates.canonical,`/events/${ID}`);assert.equal(metadata.openGraph.images[0].url,'/events/fixture.png');
let html=renderToStaticMarkup(await route.default(props(ID)));
assert.match(html,/<h1[^>]*>Fixture Earthstrong<\/h1>/);assert.match(html,/Friday, December 4, 2026/);assert.match(html,/7:00 PM/);assert.match(html,/YAAD TIME/);assert.match(html,/Fixture venue/);assert.match(html,/Admission: Buy out the bar/);assert.match(html,/Menu: pizza, sip/);assert.match(html,/href="\/flames-lounge#events"/);assert.match(html,/href="\/events\/fixture.png"/);assert.match(html,/Open full flyer/);assert.ok(!html.includes('<script>'));assert.match(html,/&lt;script&gt;/);
row={...row,is_public:false};await assert.rejects(()=>route.default(props(ID)),/notFound:404/);await assert.rejects(()=>route.generateMetadata(props(ID)),/notFound:404/);row={...row,is_public:true};
row={...row,event_date:'2020-01-02T00:00:00Z',image_url:null,description:null};html=renderToStaticMarkup(await route.default(props(ID)));assert.match(html,/2020/);assert.ok(!html.includes('<img'));
row={...row,image_url:'javascript:alert(1)',tickets_url:'javascript:alert(1)'};html=renderToStaticMarkup(await route.default(props(ID)));assert.ok(!html.includes('javascript:'));assert.deepEqual((await route.generateMetadata(props(ID))).openGraph.images,[]);
error={message:'isolated database outage'};await assert.rejects(()=>route.default(props(ID)),/Unable to load event/);error=null;
console.log('PASS: actual public detail and metadata require public rows, reject invalid/missing/private IDs, escape descriptions, show full date/time and safe flyer links, retain past/no-image events, and recheck privacy on later requests');

let invalidations=[];
const catalog=load('src/lib/public-cache.ts',{'server-only':{},'next/cache':{revalidatePath:(...args)=>invalidations.push(args)}});
catalog.invalidatePublicCatalog('event');assert.ok(invalidations.some(([p,t])=>p==='/events/[id]'&&t==='page'));assert.ok(invalidations.some(([p])=>p==='/flames-lounge'));assert.ok(invalidations.some(([p])=>p==='/sitemap.xml'));
const Card=load('src/components/EventCard.tsx',{'react/jsx-runtime':jsxRuntime,'next/link':link,'next/image':image,'@/lib/events':helpers,'@/lib/sound-system':{buttonClasses:()=>''}}).default;
html=renderToStaticMarkup(jsxRuntime.jsx(Card,{event:{...row,id:ID,image_url:'/events/fixture.png',tickets_url:'https://tickets.example.invalid/event'}}));
assert.match(html,new RegExp(`href="/events/${ID}"`));assert.match(html,/View Fixture Earthstrong details/);assert.match(html,/focus-visible/);assert.match(html,/https:\/\/tickets.example.invalid\/event/);assert.equal((html.match(/<a\b/g)||[]).length,2);assert.ok(!/<a\b[^>]*>(?:(?!<\/a>).)*<a\b/s.test(html),'card link never nests ticket link');
const sitemapQuery=[];
const sitemap=load('src/app/sitemap.ts',{'@/lib/supabase/server':{createServiceClient:()=>({from(table){const filters={};const entry={table,filters};sitemapQuery.push(entry);const q={select(){return q;},eq(k,v){filters[k]=v;return q;},lte(){return q;},then(resolve,reject){return Promise.resolve({data:table==='events'?[{id:ID,updated_at:'2026-12-03T00:00Z'}]:[]}).then(resolve,reject);}};return q;}})}}).default;
const urls=await sitemap();assert.ok(sitemapQuery.some(q=>q.table==='events'&&q.filters.is_public===true));assert.ok(urls.some(r=>r.url.endsWith(`/events/${ID}`)));
console.log('PASS: event changes invalidate detail/list/sitemap; entire event card opens details with separate ticket link; sitemap filters public events');
