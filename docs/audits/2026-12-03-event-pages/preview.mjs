import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import {renderToStaticMarkup} from 'react-dom/server';
const evidence=path.dirname(fileURLToPath(import.meta.url));
function load(file,imports={}){const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,m={exports:{}};new Function('require','module','exports',code)(name=>{if(!(name in imports))throw Error(name);return imports[name]},m,m.exports);return m.exports;}
const id='57f85b9e-37cc-4ddd-99ba-bff803b8fc1c',privateId='00000000-0000-4000-8000-000000000002';
const event={id,title:'Pardy’s Earthstrong',type:'other',event_date:'2026-12-05T00:00:00Z',end_date:null,location:'Flames Lounge, Montego Bay',description:'Celebrate Pardy’s Earthstrong at Flames Lounge.\n\nAdmission: Buy out the bar.\n\nOn the menu: pizza, burgers and fries, fried dumpling and steam veg, and sip.',tickets_url:null,image_url:'/events/pardy-earthstrong-2026.png',image_alt:'Pardy’s Earthstrong flyer with illustrated Pardy leaning at the drinks table and the full event details.',is_public:true};
const rows=[event,{...event,id:privateId,title:'Private fixture hidden',is_public:false}];
const service={from(){const filters={};const q={select(){return q},eq(k,v){filters[k]=v;return q},maybeSingle:async()=>({data:rows.find(r=>Object.entries(filters).every(([k,v])=>r[k]===v))??null,error:null})};return q;}};
const helpers=load('src/lib/events.ts'),buttons=load('src/lib/sound-system.ts'),data=load('src/lib/public-event.ts',{'server-only':{},'@/lib/supabase/server':{createServiceClient:()=>service}});
const link={default:({children,...props})=>jsx.jsx('a',{...props,children})};
const image={default:({src,alt,className,fill,...props})=>jsx.jsx('img',{src,alt,className,...(!fill?props:{}),...(fill?{style:{position:'absolute',inset:0,width:'100%',height:'100%'}}:{})})};
const common={'react/jsx-runtime':jsx,'next/link':link,'next/image':image,'@/lib/events':helpers,'@/lib/sound-system':buttons};
const Card=load('src/components/EventCard.tsx',common).default;
const route=load('src/app/(public)/events/[id]/page.tsx',{...common,'next/navigation':{notFound(){throw Error('404')}},'@/lib/public-event':data});
const css=fs.readdirSync('.next/static/chunks').filter(f=>f.endsWith('.css')).map(f=>fs.readFileSync(path.join('.next/static/chunks',f),'utf8')).join('\n').replaceAll('../media/','/media/');
const fonts=`@font-face{font-family:PreviewPoster;src:url('/media/f99c309598d4ef8a.p.2mx8o19a7jz1u.woff2');font-weight:100 900}@font-face{font-family:PreviewText;src:url('/media/75affa71d1e2f6a7-s.p.17-aodiw50953.woff2');font-weight:100 900}html{--font-big-shoulders:PreviewPoster;--font-archivo:PreviewText}body{margin:0;background:#0F0D0B;color:#FFF7E6;font-family:PreviewText,sans-serif}`;
const wrap=(content,title)=>`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="stylesheet" href="/styles.css"><style>${fonts}</style><body><main>${content}</main></body></html>`;
http.createServer(async(req,res)=>{try{
 if(req.url==='/styles.css'){res.setHeader('Content-Type','text/css');res.end(css);return}
 let asset;if(req.url?.startsWith('/media/'))asset=path.join('.next/static/media',path.basename(req.url));if(req.url==='/events/pardy-earthstrong-2026.png')asset='public/events/pardy-earthstrong-2026.png';if(asset){if(!fs.existsSync(asset)){res.writeHead(404).end();return}res.setHeader('Content-Type',asset.endsWith('.woff2')?'font/woff2':'image/png');fs.createReadStream(asset).pipe(res);return}
 let html;if(req.url?.startsWith('/events/')){const params={params:Promise.resolve({id:req.url.slice('/events/'.length)})};const meta=await route.generateMetadata(params);html=wrap(renderToStaticMarkup(await route.default(params)),meta.title)}else{html=wrap(`<section id="events" class="mx-auto max-w-6xl px-4 sm:px-6 py-10"><h1 class="type-headline text-yellow mb-8">Events & programming</h1>${renderToStaticMarkup(jsx.jsx(Card,{event}))}</section>`,'Event listing fixture')}
 res.setHeader('Content-Type','text/html');res.end(html);
 }catch(e){res.writeHead(e.message==='404'?404:500,{'Content-Type':'text/html'}).end(wrap('<h1>Event not found</h1>','Event not found'))}}).listen(3249,'127.0.0.1',()=>console.log('Actual event card and route fixture at http://127.0.0.1:3249; private='+privateId));
fs.writeFileSync(path.join(evidence,'fixture-contract.json'),JSON.stringify({id,privateId,image:event.image_url,scope:'Actual card, route, helper and CSS; only privileged database, Next Link and Image are isolated. No production fixture route.'},null,2));
