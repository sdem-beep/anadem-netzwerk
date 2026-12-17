
'use strict'
const $=q=>document.querySelector(q),app=$('#app'),pop=$('#pop'),enc=new TextEncoder,dec=new TextDecoder,LOCAL=!!window.offlineData
const url='https://sdem-beep.github.io/anadem-netzwerk/zukunft/',cache='ana.zukunft.v1',uid=()=>crypto.randomUUID(),iso=d=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Berlin"}).format(d),today=iso(new Date()),date=s=>s?s.split('-').reverse().join('.'):'' 
const eur=x=>x.toLocaleString("de-DE",{style:'currency',currency:'EUR',maximumFractionDigits:Number.isInteger(x)?0:2}),e=t=>String(t??'').replace(/[<>"'&]/g,k=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[k]))
const I=(k,n=18)=>`<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[k]||icons.FileText}</svg>`,b=(act,label,icon='',cls='',tip='')=>`<button type="button" class="${cls}" data-a="${e(act)}" ${tip?`aria-label="${e(tip)}" title="${e(tip)}"`:''}>${icon?I(icon):''}${label}</button>`,ib=(a,ic,t,c='')=>b(a,'',ic,'icon '+c,t),tag=(s,c='')=>`<span class="tag ${c}">${e(s)}</span>`,link=(s,u)=>`<a href="${e(u)}" rel="noopener noreferrer" target="_blank">${e(s)}${I("ExternalLink",15)}</a>`,fold=(t,h,open=false)=>`<details ${open?'open':''}><summary>${e(t)}${I("ChevronDown")}</summary><div class="fold">${h}</div></details>`
const input=(label,k,v='',type='text',more='')=>`<label>${e(label)}<input name="${k}" type="${type}" value="${e(v)}" ${more}></label>`,ta=(label,k,v='',n=3,more='')=>`<label>${e(label)}<textarea name="${k}" rows="${n}" ${more}>${e(v)}</textarea></label>`,sel=(label,k,v,opts,add='')=>`<label>${e(label)}<select name="${k}" ${add}>${opts.map((a,i)=>`<option value="${i}" ${i==v?'selected':''}>${e(a)}</option>`).join('')}</select></label>`,submit=(label='Speichern')=>`<div class="actions"><button type="submit" class="primary">${I('Check')}${e(label)}</button></div>`
const phases=[['Konzept & Auftakt','ClipboardList','Dezember 2026'],['Bezirke & Standorte','MapPin','Dezember bis Januar'],['Finanzierung & Anträge','Wallet','Januar bis Februar'],['Kurs vorbereiten','BookOpen','Nach Freigabe'],['Kurs durchführen','Users','Woche 1 bis 8'],['Auswerten & weiterplanen','ChartNoAxesCombined','Bis vier Wochen danach']]
const views=[['Projektplan','ListChecks'],['Bezirke','MapPinned'],['Dokumente','FolderOpen'],['Notizen','NotebookPen']],filters=['Alle','Offen','Erledigt','Zur Auswahl','Pausiert'],picked=['Im Plan','Zur Auswahl','Pausiert'],docTitles=['Startseite des Teampakets','Teampräsentation Berlin','Sprechskript zur Präsentation','Entscheidungsmappe Berlin','Gesamtmappe Berlin 2027','Förderwegweiser Berlin 2027','Interaktive Bezirksübersicht','Grundkonzept','Praxisset für das erste Treffen','Projektprofil Berlin','Kurzpräsentation Berlin'],groupNames=['Teambesprechung','Förderung','Kurspraxis','Externe Gespräche','Bezirksblätter','Archiv Spandau']
let db,S,tasks,view=0,filter=0,expanded=new Set([0]),search='',docGroup=-1,distFilter=0,distSort=[5,1,4,7,0,2,3,6,8,9,10,11],pending=[],back=[],timer,last,zip,zipRaw,access,key,latest=Promise.resolve(),memOnly=false,noteFilter='all',tempLinks=[],dirty=false
const notice=s=>{clearTimeout(timer);if(pop.open){let alert=$('.popupStatus');if(!alert){alert=document.createElement('div');alert.className='popupStatus';alert.setAttribute('role','status');pop.append(alert)}alert.textContent=s;timer=setTimeout(()=>alert.remove(),3200);return}$('#toast').textContent=s;$('#toast').className="show";timer=setTimeout(()=>$('#toast').className='',3600)}
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)),base64=x=>{let s='';for(let i=0;i<x.length;i+=32000)s+=String.fromCharCode(...x.slice(i,i+32000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
async function crypt(a,mode='decrypt'){let iv=mode==='decrypt'?a.slice(0,12):crypto.getRandomValues(new Uint8Array(12));let res=new Uint8Array(await crypto.subtle[mode]({name:'AES-GCM',iv},key,mode==='decrypt'?a.slice(12):a));return mode==='decrypt'?res:new Uint8Array([...iv,...res])}
async function gzip(a,expand=true){return new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(expand?new DecompressionStream('gzip'):new CompressionStream('gzip'))).arrayBuffer())}
async function getFile(name){let r=await fetch('./'+name);if(!r.ok)throw Error('Datei fehlt');return crypt(new Uint8Array(await r.arrayBuffer()))}
const read=k=>{try{return localStorage.getItem(k)}catch{return null}},write=(k,v)=>{try{localStorage.setItem(k,v);return true}catch{return false}}
function initial(){return {v:1,title:'Wenn alles zu viel wird',sub:'Stress, Grenzen & Zukunftsdruck',edits:{},extra:[],notes:[],districts:{},decisions:{},budget:[...db.baseBudget],start:['',''],stamp:''}}
function seed(){tasks=db.tasks}
const all=()=>tasks.concat(S.extra).map(t=>({...t,...S.edits[t.id]})).filter(t=>!t.deleted).sort((a,b)=>a.p-b.p||a.order-b.order),get=id=>all().find(t=>t.id===id),active=()=>all().filter(t=>!t.choice),stat=a=>[a.filter(t=>t.done).length,a.length],dn=i=>docTitles[i]||(i<=22?db.districts[i-11].name:['Projektprofil Spandau','Kurzpräsentation Spandau'][i-23]),dg=i=>i<5?0:i<7?1:i<9?2:i<11?3:i<23?4:5,ext=i=>db.files[i].path.split('.').pop().toUpperCase()
function commit(msg="Gespeichert",refresh=true){
 S.stamp=new Date().toISOString();let raw=enc.encode(JSON.stringify(S))
 latest=latest.catch(()=>{}).then(async()=>{let body=base64(await crypt(raw,'encrypt'));if(!write(cache,body))throw Error();memOnly=false}).catch(()=>{memOnly=true;notice("Speicher blockiert. Bitte über Teilen sichern.")})
 if(refresh)render();if(msg)notice(msg)
}
function change(id,values){S.edits[id]={...S.edits[id],...values}}
const trigger=(a='')=>({dec:'Beschlüsse',districts:'Bezirke',dates:'Fristen',budget:'Kostenrechner',course:'Kursverlauf'})[a]
function checkmark(t){return `<button class="tick ${t.done?'on':''}" data-a="tick:${t.id}" role="checkbox" aria-checked="${!!t.done}" aria-label="${e(t.title)} abhaken">${t.done?I('Check',15):''}</button>`}
function item(t){let n=S.notes.filter(n=>n.task===t.id).length;return `<div class="item ${t.done?'done':''}">${checkmark(t)}<button class="rowtext" data-a="task:${t.id}"><span>${e(t.title)}</span><small>${t.choice?tag(picked[t.choice],t.choice===1?'amber':''):''}${t.due?`<span class="${!t.done&&!t.choice&&t.due<today?'late':''}">${I('CalendarDays',14)}${date(t.due)}</span>`:''}${t.who?`<span>${I('UserRound',14)}${e(t.who)}</span>`:''}${t.docs.length?`<span>${I('Paperclip',14)}${t.docs.length}</span>`:''}${n?`<span>${I('StickyNote',14)}${n}</span>`:''}</small></button>${ib('edit:'+t.id,'Pencil','Schritt bearbeiten')}${ib('note:'+t.id,'MessageSquareText','Notiz ergänzen')}</div>`}
function phaseList(){
const a=all(),counts=a.filter(t=>!t.choice),out=phases.map(([title,ic,time],i)=>{
let base=a.filter(t=>t.p===i),visible=base.filter(t=>[true,!t.done&&!t.choice,t.done,t.choice===1,t.choice===2][filter]),[done,total]=stat(base.filter(t=>!t.choice)),open=expanded.has(i)
if(!visible.length)return ''
return `<section class="phase p${i}"><button type="button" class="phasehead" aria-expanded="${open}" data-a="phase:${i}"><i class="sym">${I(ic,22)}</i><span class="grow"><strong>${title}</strong><small>${time}</small></span><span class="tally">${done} / ${total}</span>${I('ChevronDown',19)}</button>${open?`<div class="rows">${visible.map(item).join('')}${b('new:'+i,'Schritt ergänzen','Plus','add')}</div>`:''}</section>`
}).join('')
return `<div class="panel plan"><div class="between"><h2>Projektverlauf</h2>${b('new:0','Neuer Schritt','Plus','primary')}</div><div class="filters">${filters.map((f,i)=>b('filter:'+i,f,'',filter===i?'sel':'')).join('')}</div>${out||`<p class="empty">Keine Schritte in dieser Auswahl.</p>`}</div>`
}
function right(){
let [n,m]=stat(active()),pc=m?Math.round(100*n/m):0,nd=Object.values(S.decisions).filter(v=>v.status===1).length
let dates=active().filter(t=>!t.done&&t.due).map(t=>[t.due,t.title,'task:'+t.id]);db.dates.forEach((v,i)=>{let d=v[0].split('.').reverse().join('-');if(d>=today&&!dates.some(x=>x[0]===d))dates.push([d,v[1],'dates:'+i])});dates.sort((a,b)=>a[0].localeCompare(b[0]))
return `<aside><div class="panel progress"><div class="ring" style="--pct:${pc}%"><b>${pc}%</b></div><div><h3>Projektfortschritt</h3><p>${n} von ${m} Schritten erledigt</p><button class="txt" data-a="filter:3">${all().filter(t=>t.choice===1).length} weitere zur Auswahl</button></div></div>
<div class="panel quick"><h3>Projekt im Blick</h3>${[['dec','ClipboardCheck','Beschlüsse',nd+' / 9'],['course','BookOpen','Kursverlauf','8 Wochen'],['budget','Calculator','Kalkulation',eur(cost(S.budget))],['dates','CalendarDays','Förderfristen',db.dates.length]].map(([a,i,t,v])=>`<button data-a="${a}">${I(i,19)}<span class="grow">${t}</span><small>${v}</small>${I('ChevronRight',16)}</button>`).join('')}</div>
<div class="panel next"><div class="between"><h3>Termine & Fristen</h3>${b('dates','Alle','','txt')}</div>${dates.slice(0,3).map(([d,t,a])=>`<button data-a="${a}"><span class="cal"><b>${d.slice(-2)}</b>${['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'][Number(d.slice(5,7))-1]}</span><span>${e(t)}<small>${d<today?'Überfällig':d===today?'Heute':d.slice(0,4)} · ${a.startsWith('task')?'Im Plan':'Förderoption'}</small></span></button>`).join('')||'<p>Keine Termine vorgemerkt.</p>'}</div>
<div class="panel memo"><div class="between"><h3>Notizblock</h3>${ib('note','Plus','Notiz hinzufügen')}</div>${S.notes.length?noteCard(S.notes[0]):`<button data-a="note">Gedanken festhalten …</button>`}</div></aside>`
}
let emblemURL='',emblemLoading=null,emblemFailed=false
function emblemMarkup(){
 return emblemURL?'<img alt="" src="'+emblemURL+'" decoding="async">':I(emblemFailed?'RefreshCw':'House',32)
}
function loadEmblem(){
 if(emblemURL||emblemLoading)return emblemLoading
 emblemFailed=false
 emblemLoading=(async()=>{
  try{
   const data=LOCAL?await crypt(bytes(window.inlineEmblem)):await getFile('emblem.bin')
   emblemURL=URL.createObjectURL(new Blob([data],{type:'image/png'}))
  }catch{emblemFailed=true}
  finally{
   emblemLoading=null
   let slot=$('.emblem')
   if(slot){
    slot.innerHTML=emblemMarkup()
    slot.title=emblemFailed?'Projektbild erneut laden':'Projektbild vergrößern'
   }
  }
 })()
 return emblemLoading
}
function render(){
let page=views.map(([label,ic],i)=>`<button type="button" data-a="view:${i}" ${view===i?'aria-current="page"':''}>${I(ic)}${label}</button>`).join('')
let hero=`<section class="hero branded"><button type="button" class="emblem" data-a="showEmblem" aria-label="Projektbild vergrößern und herunterladen" title="${emblemFailed?'Projektbild erneut laden':'Projektbild vergrößern'}" aria-haspopup="dialog">${emblemMarkup()}</button><div class="eyebrow">${I("MapPin",15)} BERLIN <span>·</span> JUGENDHILFE 2027</div><div class="title"><h1>${e(S.title)}</h1>${ib("project","Pencil","Projektdaten bearbeiten")}</div><p>${e(S.sub)}</p><div class="meta">${b("course","14–21 Jahre","UsersRound")}${b("course","8 × 90 Min.","Clock3")}${b("districts","12 Bezirke","MapPin")}${b("info","Projektinfo","Info")}</div></section>`
app.innerHTML=`<header><div class="wrap bar"><button class="brand" data-a="view:0"><img src="../haus.png" alt="">AnaDeM</button><nav>${page}</nav><div class="tools">${ib("theme",document.documentElement.dataset.mode==='dark'?'Sun':'Moon','Hell- und Dunkelmodus wechseln')}${b("share","<span>Teilen</span>","Share2","outline","Projekt teilen und sichern")}</div></div></header>
<main id="main" class="wrap" tabindex="-1">${view===0?hero+`<div class="columns">${phaseList()}${right()}</div>`:view===1?districtView():view===2?docsView():notesView()}</main>
<footer class="wrap"><span>AnaDeM · Vielfalt im Leben</span>${b("share",memOnly?'Sicherung erforderlich':'Im Browser speichern & sichern',memOnly?'CloudOff':'Database','txt')}${b('info','Planungsstand 17.12.2026','Info','txt')}</footer>`
}



const titlebar=(title,desc,buttons='')=>`<div class="pagehead between"><div><h1>${title}</h1><p>${desc}</p></div><div class="buttons">${buttons}</div></div>`,warn=`<p class="hint">Stand der Unterlagen vom 17.12.2026. Aktuelle Bedingungen und Fristen vor dem Einreichen bei der jeweiligen Stelle prüfen.</p>`,statuses=['Offen','Vorauswahl','Angefragt','Im Gespräch','Pilotstandort','Zurückgestellt','Absage'],stateOf=i=>S.districts[i]?.status??([5,1,4,7].includes(i)?1:0)
function districtView(){return titlebar('Berliner Bezirke','Zwölf Bezirksprofile mit Kontakten, Mailentwürfen und Standortblättern.',b('dates','Förderfristen','CalendarDays','outline')+b('budget','Kalkulation','Calculator','primary'))+`<div class="filters">${['Alle Bezirke','Vorauswahl','In Kontakt','Pilotstandorte','Zurückgestellt'].map((s,i)=>b('df:'+i,s,'',distFilter===i?'sel':'')).join('')}</div><div class="cards">${distSort.filter(i=>[true,stateOf(i)===1,[2,3].includes(stateOf(i)),stateOf(i)===4,stateOf(i)>=5][distFilter]).map(i=>{let d=db.districts[i],s=stateOf(i);return `<article class="panel district"><div class="between">${I('Landmark',23)}${b('ds:'+i,e(statuses[s]),'','tag '+(s===1?'amber':s>1&&s<5?'teal':''))}</div><h3>${e(d.name)}</h3><p>${e(d.heading)}</p>${S.districts[i]?.fields?.[0]?`<b>${e(S.districts[i].fields[0])}</b>`:''}<div class="buttons">${b('district:'+i,'Profil & Kontakte','BookOpen','light')}${ib('ds:'+i,'ClipboardList','Standortblatt bearbeiten')}</div></article>`}).join('')||'<p class="empty">Noch keine Bezirke in dieser Auswahl.</p>'}</div>${warn}`}
function contact(i,j){let v=db.districts[i].contacts[j];return `<article class="contact"><small>${e(v.role)}</small><b>${e(v.name)}</b><a href="mailto:${e(v.email)}">${I("Mail",16)}${e(v.email)}</a>${v.phone?`<a href="tel:${v.phone.replace(/[^\d+]/g,'')}">${I("Phone",16)}${e(v.phone)}</a>`:''}${b(`mail:${i}:${j}`,'Mailentwurf öffnen','SquarePen','light')}</article>`}
const cost=([h,n,r,m,t])=>20*r+h*(54*r+m+t)+(h-1)*4*r
function budgetDetails(v){let[h,n,r,m,t]=v,total=cost(v);return `<div class="numbers"><div><span>Gesamtkosten</span><strong>${eur(total)}</strong></div><div><span>${n*h} Plätze</span><strong>${eur(total/(n*h))} je Platz</strong></div></div>`+table([['Kostenblock','Betrag'],['Erstentwicklung · 20 Std.',eur(20*r)],[`Leistungen · ${54*h} Std.`,eur(54*r*h)],['Material & Fahrten',eur(h*(m+t))],['Anpassung weiterer Häuser',eur((h-1)*4*r)]])+`<p class="hint">Beispielrechnung für acht Termine pro Haus. Die 54 Stunden umfassen beide Leitungen, Vorbereitung, Ansprache, Nachbereitung, Wege und Auswertung. Eine Förderzusage liegt in den Unterlagen nicht vor.</p>`}
function table(rows){return `<div class="scroll"><table>${rows.map((r,i)=>`<tr>${r.map(v=>i?`<td>${e(v)}</td>`:`<th>${e(v)}</th>`).join('')}</tr>`).join('')}</table></div>`}
const paragraphs=p=>p.map((s,i)=>s.includes('\n')&&s.includes('  ·  ')?table(s.split('\n').map(l=>l.split('  ·  '))):`<p class="pre ${s.length<62&&!/[.!?]$/.test(s)?'bold':''}">${e(s)}</p>`).join('')
function links(a){return `<div class="links">${a.map(([name,href])=>link(name,href)).join('')}</div>`}
function docrow(i){let t=ext(i),num=db.files[i].pages.length;return `<div class="file"><button data-a="doc:${i}" class="rowtext"><i class="type type${t}">${I(t==='PPTX'?'Presentation':t==='HTML'?'PanelsTopLeft':'FileText',22)}</i><span>${e(dn(i))}<small>${t} · ${num} ${t==='PPTX'?'Folien':num===1?'Seite':'Seiten'}${i===6?' · Mailentwürfe & Rechner':''}</small></span></button>${ib('doc:'+i,'Eye','Vorschau')}${ib('dl:'+i,'Download','Original herunterladen')}</div>`}
const docs=a=>a.map(docrow).join('')
function docsView(){return titlebar('Dokumente','25 Originaldateien und 106 Quellen aus dem Berliner Teampaket.',b('sources','Quellen','Globe','outline')+b('zip','Teampaket','Download','primary'))+`<div class="panel"><div class="find">${I('Search')}<input type="search" id="search" placeholder="Dokumente und Inhalte durchsuchen" aria-label="Dokumente und Inhalte durchsuchen" value="${e(search)}"></div><div class="filters">${['Alle',...groupNames].map((s,i)=>b('group:'+(i-1),s,'',docGroup===i-1?'sel':'')).join('')}</div><div id="docs">${doclist()}</div></div>`}
function doclist(){let q=search.toLowerCase().trim();return groupNames.map((name,j)=>{
if(docGroup!==-1&&docGroup!==j)return ''
let hits=db.files.flatMap((f,i)=>{if(dg(i)!==j)return [];let m=f.pages.findIndex(p=>p.toLowerCase().includes(q));if(m<0&&!(f.path+' '+dn(i)).toLowerCase().includes(q))return [];return [docrow(i)+(q&&m>=0?b('doc:'+i+':'+m,'Erster Treffer · '+(ext(i)==='PPTX'?'Folie ':'Seite ')+(m+1),'Search','txt hit'):'')]})
return hits.length?`<section class="filegroup"><h3>${name}</h3>${hits.join('')}</section>`:''}).join('')||'<p class="empty">Keine passenden Dokumente gefunden.</p>'}
function noteCard(n){return `<article class="entry"><button data-a="noteEdit:${n.id}"><small>${new Date(n.time).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'})}</small><b>${e(n.title)}</b><span class="pre">${e(n.body)}</span></button>${get(n.task)?b('task:'+n.task,e(get(n.task).title),'Paperclip','txt'):''}</article>`}
function notesView(){return titlebar('Notizen','Gedanken, Gesprächsergebnisse und nächste Aufgaben an einem Ort.',b('note','Neue Notiz','Plus','primary'))+`<div class="filters">${[['all','Alle'],['free','Allgemein'],['bound','Mit Schritt']].map(([k,t])=>b('nf:'+k,t,'',noteFilter===k?'sel':'')).join('')}</div><div class="cards notes">${S.notes.filter(n=>noteFilter==='all'||(noteFilter==='free'?!get(n.task):get(n.task))).map(noteCard).join('')||`<div class="panel empty"><h3>Hier ist Platz für eure Notizen.</h3><p>Verknüpft eine Notiz mit einem Schritt oder speichert sie als allgemeine Projektnotiz.</p>${b('note','Notiz schreiben','PencilLine','light')}</div>`}</div>`}
const wrap=(type,body,d='')=>`<form data-form="${type}" data-id="${e(d)}">${body}${submit()}</form>`
function modal(title,body,wide=false){
pop.className=wide?'wide':'';pop.innerHTML=`<div class="dialoghead">${back.length>1?ib("back","ChevronLeft","Zurück"):''}<h2>${e(title)}</h2>${ib("close","X","Schließen")}</div><div class="inner">${body}</div>`;if(!pop.open)pop.showModal();document.body.classList.add('locked');$('.inner').scrollTop=0;dirty=false
}
function allow(){return !dirty||confirm('Ungespeicherte Eingaben verwerfen?')}
function closeModal(){pop.close();document.body.classList.remove('locked');pop.innerHTML='';back=[];dirty=false;tempLinks.forEach(x=>URL.revokeObjectURL(x));tempLinks=[]}
function goBack(){dirty=false;back.pop();if(back.length)openPanel(back.pop());else closeModal()}
function buttonList(ids){return `<div class="stack">${ids.map(i=>b('ch:'+i,e(db.chapters[i].title),'BookOpen','light')).join('')}</div>`}
const weekdate=(s,i)=>{if(!s)return '';let d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+7*i);return date(d.toISOString().slice(0,10))}
function openPanel(a){
if(!allow())return
back.push(a);let [type,id,j]=a.split(':'),i=+id,t=get(id),dis=db.districts[i],n=S.notes.find(v=>v.id===id),d=S.districts[i]||{}
switch(type){
case 'emblem':modal('Projektbild',`<img class="emblemFull" src="${emblemURL}" alt="Wenn alles zu viel wird – Stress, Grenzen &amp; Zukunftsdruck. AnaDeM vor der Berliner Skyline, mit rotem Knoten und Herz."><div class="emblemActions"><a href="${emblemURL}" download="AnaDeM_Wenn_alles_zu_viel_wird.png" class="primary">${I('Download')}PNG herunterladen</a></div>`,true);break
case 'project':modal('Projektdaten bearbeiten',wrap('project',input('Projekttitel','title',S.title,'text','required maxlength="95"')+input('Untertitel','sub',S.sub,'text','required maxlength="120"')+ta('Eigene Projektbeschreibung','desc',S.desc,5)));break
case 'info':modal(S.title,`<p class="pre">${e(S.desc||db.chapters[0].paragraphs[0])}</p><p>Für zwei Jugendtreffs in unterschiedlichen Berliner Bezirken sind zeitversetzte Gruppen mit je 8–10 Jugendlichen geplant. Die Teilnahme ist freiwillig und bei gesicherter Finanzierung kostenfrei.</p>${db.chapters[2].paragraphs.slice(0,7).map(p=>`<p>${e(p)}</p>`).join('')}<h3>Projektwissen</h3>${buttonList([1,2,5,6,7,8,9,10,11,12,13,14,15,16,29,30,31,32,33,34])}${warn}`);break
case 'ch':modal(db.chapters[i].title,paragraphs(db.chapters[i].paragraphs)+docs([3])+b("sources","Quellen durchsuchen","Globe","light"),true);break
case 'task':if(!t)return goBack();modal(t.title,`<div class="between"><div class="buttons">${checkmark(t)}<b>${t.done?'Erledigt':picked[t.choice]}</b></div>${b('edit:'+id,'Bearbeiten','Pencil','light')}</div><p class="muted">${e([phases[t.p][0],t.who,date(t.due)].filter(Boolean).join(' · '))}</p><p class="pre">${e(t.body)}</p><div class="buttons">${t.action?b(t.action,trigger(t.action),'PanelsTopLeft','primary'):''}${t.chapter!=null?b('ch:'+t.chapter,'Details lesen','BookOpen','outline'):''}${b('select:'+id,t.choice?'In den Plan aufnehmen':'Pausieren',t.choice?'Plus':'CircleMinus','outline')}</div>${t.docs.length?'<h3>Unterlagen</h3>'+docs(t.docs):''}<div class="between section"><h3>Notizen</h3>${b('note:'+id,'Hinzufügen','Plus','light')}</div>${S.notes.filter(n=>n.task===id).map(noteCard).join('')}`);break
case 'edit':case 'new':{let v=t||{p:i,who:'',choice:0,docs:[]},list=all().filter(q=>q.p===v.p&&q.id!==id)
modal(t?'Schritt bearbeiten':'Neuer Schritt',wrap('edit',input('Schritt','title',v.title,'text','required maxlength="150"')+ta('Beschreibung','body',v.body,4)+`<div class="pair">${sel('Phase','p',v.p,phases.map(a=>a[0]))}${sel('Auswahl','choice',v.choice,picked)}${input('Verantwortlich','who',v.who)}${input('Termin','due',v.due,'date')}</div><label>Position<select name="order" id="order">${orderOpts(v.p,v.order,id)}</select></label>`+fold('Dokumente verknüpfen',db.files.map((_,j)=>`<label class="inline"><input name="files" type="checkbox" value="${j}" ${v.docs.includes(j)?'checked':''}>${e(dn(j))}</label>`).join(''))+(t?b('del:'+id,'Schritt entfernen','Trash2','danger'):'') ,t?.id));break}
case 'note':case 'noteEdit':modal(n?'Notiz bearbeiten':'Neue Notiz',wrap('note',input('Titel','title',n?.title,'text','maxlength="130"')+ta('Notiz','body',n?.body,6,'required placeholder="Was möchtet ihr festhalten?"')+`<label>Gehört zu<select name="task"><option value="">Allgemeine Notiz</option>${all().map(t=>`<option value="${t.id}" ${t.id===(n?.task||id)?'selected':''}>${e(t.title)}</option>`).join('')}</select></label><p class="hint">Im Browser gespeichert. Bitte keine personenbezogenen Daten von Jugendlichen eintragen.</p>`+(n?b('delNote:'+id,'Notiz löschen','Trash2','danger'):'') ,n?.id));break
case 'budget':modal('Kostenrechner',`<form data-form="budget"><div class="pair">${['Häuser','Plätze je Haus','Stundensatz (€)','Material je Haus (€)','Fahrten je Haus (€)'].map((l,i)=>input(l,'v'+i,S.budget[i],'number',`required min="${i<2?1:0}" max="${[12,30,9999,99999,99999][i]}" step="${i<2?1:0.01}"`)).join('')}</div><div id="money">${budgetDetails(S.budget)}</div>${b('breset','Ursprüngliche Werte','RotateCcw','txt')}${fold('Ansätze der Entscheidungsmappe',table(db.tables[12])+table(db.tables[13]))}${submit('Kalkulation übernehmen')}</form>`);break
case 'course':modal('Acht Wochen pro Gruppe',`<p>14–17 oder 18–21 Jahre · 8–10 feste Plätze · jeweils 90 Minuten. Die Uhrzeit mit dem jeweiligen Haus abstimmen.</p><form data-form="course"><div class="pair">${input('Start Haus A','a',S.start[0],'date')}${input('Start Haus B','b',S.start[1],'date')}</div>${submit('Wochenplan berechnen')}</form><div class="course">${db.weeks.map((w,k)=>fold(`${k+1}. ${w.title}`,`<p>${e(w.content)}</p><b>18–21 Jahre</b><p>${e(w.older)}</p><b>Zum Mitnehmen</b><p>${e(w.takeaway)}</p>${[0,1].map(h=>`<label class="inline"><input type="checkbox" data-week="${k}-${h}" ${S['w'+k+'-'+h]?'checked':''}>Haus ${h?'B':'A'} ${weekdate(S.start[h],k)} · durchgeführt</label>`).join('')}${!k?buttonList([5])+docs([8]):''}`,k===0)).join('')}</div><p class="hint">Die Wochenliste erfasst beide Häuser einzeln. Im Projektplan könnt ihr die Woche für das Gesamtprojekt abhaken.</p>${buttonList([2,6,7])}`);break
case 'dec':modal('Neun Projektbeschlüsse',`<p>Die Vorschläge stammen aus der Entscheidungsmappe. Haltet hier fest, was ihr übernehmen oder ändern wollt.</p><form data-form="dec">${db.tables[31].slice(1).map(([name,value],k)=>{let r=S.decisions[k]||{};return fold(name+' · '+['Offen','Beschlossen','Vertagt','Verworfen'][r.status||0],`<p>${e(value)}</p>${sel('Stand','s'+k,r.status||0,['Offen','Beschlossen','Vertagt','Verworfen'])}${ta('Beschluss oder Änderung','v'+k,r.text??value)}<div class="pair">${input('Verantwortlich','p'+k,r.owner)}${input('Termin','d'+k,r.date,'date')}</div>`,k===0)}).join('')}${submit('Beschlüsse speichern')}</form>`);break
case 'district':modal(dis.name,`<div class="between">${tag(statuses[stateOf(i)],'teal')}${b('ds:'+i,'Standortblatt','Pencil','light')}</div><h3>${e(dis.heading)}</h3><p>${e(dis.plan)}</p><h4>Kursidee</h4><p>${e(dis.offer)}</p><p class="hint">${e(dis.ask)}</p>${dis.contacts.map((c,k)=>contact(i,k)).join('')}<h4>Förderung</h4><p>${e(dis.frist)}</p><p>${e(dis.route)}</p>${docs([i+11])}${fold('Quellen des Bezirks',links(dis.links))}${warn}`);break
case 'ds':modal(dis.name+' · Standortblatt',wrap('ds',sel('Kontaktstand','status',stateOf(i),statuses)+db.tables[29].slice(1).map(([name,help],k)=>ta(name,'field'+k,d.fields?.[k],2,`placeholder="${e(help)}"`)).join(''),i));break
case 'mail':{let c=dis.contacts[+j],draft=S['draft'+i+'-'+j]||c;modal('Mailentwurf · '+dis.name,`<p>${e(c.name)} · ${e(c.email)}</p><form data-form="mail" data-id="${i}-${j}">${input('Betreff','subject',draft.subject)}${ta('Nachricht','body',draft.body,12)}<div class="buttons">${b('copyMail','Text kopieren','Copy','outline')}${b('compose:'+i+':'+j,'Mailprogramm öffnen','Mail','light')}</div><p class="hint">Das Öffnen des Mailprogramms versendet keine E-Mail.</p>${submit('Entwurf speichern')}</form>`);break}
case 'dates':modal('Förderfristen',warn+db.dates.map(([dt,name,content,url,category],k)=>{let due=dt.split('.').reverse().join('-'),exists=all().find(t=>t.id==='date'+k||t.due===due&&[2,6].includes(k));return `<article class="deadline" id="deadline${k}">${tag(dt,due<today?'':'teal')} ${tag(due<today?'Abgelaufen':category,'amber')}<h3>${e(name)}</h3><p>${e(content)}</p><div class="between">${link('Quelle prüfen',url)}${exists?b('task:'+exists.id,'Zum Schritt','ListChecks','light'):b('dateAdd:'+k,'In den Plan','Plus','light')}</div></article>`}).join(''));if(id)$('#deadline'+i)?.scrollIntoView();break
case 'doc':preview(i,Number(j)||0);break
case 'sources':modal('106 Projektquellen',`<div class="find">${I('Search')}<input id="sourceSearch" type="search" placeholder="Titel oder Webseite suchen" aria-label="Quellen durchsuchen"></div><div id="sourceList">${links(db.sources)}</div>`);break
case 'share':shareDialog();break
}}
function orderOpts(p,order,id){let group=all().filter(t=>t.p===p&&t.id!==id);let position=order==null?group.length:group.filter(q=>q.order<order).length;return ['Ganz oben',...group.map(t=>'Nach „'+t.title+'“')].map((label,i)=>`<option value="${i}" ${i===position?'selected':''}>${e(label)}</option>`).join('')}



async function getZip(){if(!zipRaw)zipRaw=LOCAL?bytes(window.offlineZip):await getFile('mappe.bin');return zipRaw}
async function original(i){if(!zip)zip=await JSZip.loadAsync(await getZip());let file=zip.file(db.files[i].path);if(!file)throw Error('Kein Original gefunden');return new Blob([await file.async('uint8array')],{type:({PDF:'application/pdf',PPTX:'application/vnd.openxmlformats-officedocument.presentationml.presentation',DOCX:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',HTML:'text/html'})[ext(i)]})}
function download(blob,name){let el=document.createElement('a'),u=URL.createObjectURL(blob);el.href=u;el.download=name;document.body.appendChild(el);el.click();el.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
function preview(i,k){
let f=db.files[i],count=f.pages.length,unit=ext(i)==='PPTX'?'Folie':'Seite'
modal(dn(i),`<div class="between"><div class="buttons">${tag(ext(i),'teal')}<small>Textvorschau</small></div><div class="buttons">${ext(i)==='PDF'?b(`pdf:${i}:${k}`,'PDF ansehen','Eye','outline'):''}${b('dl:'+i,'Original','Download','primary')}</div></div>${count>1?`<div class="pager">${k?ib(`page:${i}:${k-1}`,'ChevronLeft','Zurückblättern'):''}<select aria-label="${unit} wählen" id="page" data-doc="${i}">${f.pages.map((v,l)=>`<option value="${l}" ${k===l?'selected':''}>${unit} ${l+1} von ${count}</option>`).join('')}</select>${k<count-1?ib(`page:${i}:${k+1}`,'ChevronRight','Weiterblättern'):''}</div>`:''}<div class="paper pre">${e(f.pages[k])}</div><small>${e(f.path.split('/').pop())}</small>${i===6?`<div class="buttons">${b('districts','Bezirke öffnen','MapPinned','light')}${b('budget','Kostenrechner','Calculator','light')}</div>`:''}${i===1?b('doc:2:'+(k+1),'Sprechskript zur Folie','FileText','light'):''}${i===0?b('zip','Vollständiges Paket für die Startseite','FileArchive','light'):''}`,true)
}
const fullLink=()=>url+'#'+access
function shareDialog(){
modal('Teilen & sichern',`<p>Deine Änderungen bleiben in diesem Browser. Ihr könnt einen Arbeitsstand als Kopie übernehmen. Es gibt keine automatische Synchronisierung.</p>${!LOCAL?`<h3>Projektlink</h3><p>Alle mit dem vollständigen Link können die ursprünglichen Planungsunterlagen öffnen. Gebt ihn nur im Projektteam weiter.</p>${b('copyBase','Link ohne Änderungen kopieren','Link2','light')}<h3>Aktuellen Stand weitergeben</h3><label class="inline"><input id="includeNotes" type="checkbox">Auch Notizen, Standortblätter und Mailentwürfe einbeziehen</label><p class="hint">Enthalten sind eure Schritte, Zuständigkeiten, Beschlüsse, Bezirksauswahl, Kurstermine und Kalkulation.</p>${b('copySnapshot','Link mit Arbeitsstand erstellen','Share2','primary')}<div id="copyResult"></div>`:''}<h3>Sicherung als Datei</h3><p>Die Sicherung enthält alle Änderungen inklusive Notizen. Zum Übernehmen die Datei in diesem Dashboard laden.</p><div class="buttons">${b('export','Stand sichern','Download','outline')}${b('import','Datei laden','FileUp','outline')}<input type="file" id="upload" accept=".anadem" hidden></div>${read(cache+'.prev')?b('restore','Vorherige Version wiederherstellen','Undo2','txt'):''}`)
}
async function secureState(allData=true){let x=structuredClone(S);if(!allData){x.notes=[];for(let k in x.districts)x.districts[k]={status:x.districts[k].status};for(let k of Object.keys(x))if(k.startsWith('draft'))delete x[k]}
return base64(await crypt(await gzip(enc.encode(JSON.stringify(x)),false),'encrypt'))}
function checkState(x){
if(x.v!==1||!Array.isArray(x.notes)||!Array.isArray(x.extra)||!x.edits||!Array.isArray(x.budget))throw Error('Falsche Datei')
for(let t of [...x.extra,...x.notes,...Object.values(x.edits)])if((t.id&&!/^[a-z0-9-]+$/.test(t.id))||t.action&&!trigger(t.action)||t.docs&&!t.docs.every(i=>Number.isInteger(i)&&i>=0&&i<25))throw Error('Ungültiger Eintrag')
return x
}
async function restore(text,previous=false){
let data=await crypt(bytes(text)),x=checkState(JSON.parse(dec.decode(previous?data:await gzip(data))))
if(!confirm('Arbeitsstand übernehmen? Der bisherige Stand wird ersetzt. Eine Kopie bleibt unter „Teilen“ verfügbar.'))return
await latest;let old=read(cache);if(old&&!write(cache+'.prev',old))throw Error()
S=x;closeModal();view=0;filter=0;expanded=new Set([0]);commit('Arbeitsstand übernommen')
}
async function copy(s){try{await navigator.clipboard.writeText(s);notice('Kopiert')}catch{let el=document.createElement('textarea');el.readOnly=true;el.value=s;$('.inner').append(el);el.focus();el.select();notice('Bitte den markierten Text kopieren')}}
function navigate(i){closeModal();view=i;render();window.scrollTo(0,0)}
function switchTheme(dark){document.documentElement.dataset.mode=dark?'dark':'light';write(cache+'.mode',dark?'dark':'light')}
function calcValues(f){return Array.from({length:5},(_,i)=>Number(f.elements['v'+i].value))}
async function action(a){
let [k,id,j]=a.split(':'),i=+id,t=get(id)
switch(k){
case 'showEmblem':await loadEmblem();if(emblemURL){if(!pop.open&&view===0)openPanel('emblem')}else notice('Bild konnte nicht geladen werden. Bitte erneut versuchen.');break
case 'view':navigate(i);break
case 'theme':switchTheme(document.documentElement.dataset.mode!=='dark');render();break
case 'filter':filter=i;expanded=i?new Set([0,1,2,3,4,5]):new Set([0]);render();break
case 'phase':if(expanded.has(i))expanded.delete(i);else expanded.add(i);render();break
case 'tick':if(t){change(id,{done:!t.done,choice:0});if(pop.open)closeModal();commit(t.done?'Wieder geöffnet':'Schritt erledigt')}break
case 'select':if(t){change(id,{choice:t.choice?0:2,done:false});closeModal();filter=0;expanded.add(t.p);commit(t.choice?'In den Plan aufgenommen':'Schritt pausiert')}break
case 'close':if(allow())closeModal();break
case 'back':if(allow())goBack();break
case 'del':if(confirm('Schritt entfernen? Die zugehörigen Notizen bleiben erhalten.')){change(id,{deleted:true});closeModal();commit('Schritt entfernt')}break
case 'delNote':if(confirm('Diese Notiz löschen?')){S.notes=S.notes.filter(n=>n.id!==id);closeModal();commit('Notiz entfernt')}break
case 'districts':navigate(1);break
case 'df':distFilter=i;render();break
case 'group':docGroup=i;render();break
case 'nf':noteFilter=id;render();break
case 'dateAdd':{let [dt,title,body]=db.dates[i],due=dt.split('.').reverse().join('-'),nid='date'+i;S.extra=S.extra.filter(t=>t.id!==nid);delete S.edits[nid];S.extra.push({id:nid,p:2,title:title+' prüfen',body,due,choice:0,done:false,docs:[5],who:'',action:'dates',order:120});let arr=all().filter(t=>t.p===2).sort((a,b)=>(a.due||'0000').localeCompare(b.due||'0000'));arr.forEach((v,n)=>change(v.id,{order:n*10}));commit('In die Finanzierungsphase aufgenommen');goBack();openPanel('task:'+nid);break}
case 'breset':initial().budget.forEach((x,i)=>$('form').elements['v'+i].value=x);$('#money').innerHTML=budgetDetails(initial().budget);dirty=true;break
case 'copyMail':await copy($('form').elements.subject.value+'\n\n'+$('form').elements.body.value);break
case 'compose':{let f=$('form').elements;location.href='mailto:'+db.districts[i].contacts[j].email+'?subject='+encodeURIComponent(f.subject.value)+'&body='+encodeURIComponent(f.body.value);break}
case 'page':back.pop();openPanel('doc:'+i+':'+j);break
case 'pdf':{let blob=await original(i);if(!pop.open)return;let u=URL.createObjectURL(blob);tempLinks.push(u);back.push(a);modal(dn(i),`<div class="buttons">${b('back','Textansicht','FileText','outline')}${b('dl:'+i,'Herunterladen','Download','primary')}</div><iframe title="PDF-Vorschau" src="${u}#page=${+j+1}&view=FitH"></iframe>`,true);break}
case 'dl':download(await original(i),db.files[i].path.split('/').pop());break
case 'zip':download(new Blob([await getZip()],{type:'application/zip'}),'AnaDeM_Teampaket_Berlin_2027.zip');break
case 'copyBase':await copy(fullLink());break
case 'copySnapshot':{let l=fullLink()+'.'+await secureState($('#includeNotes').checked);$('#copyResult').innerHTML=l.length>7600?'<p>Für einen zuverlässigen Versand ist dieser Link sehr lang. Nutze die Sicherungsdatei.</p>':`<label>Link mit Kopie des Arbeitsstands<textarea readonly rows="3">${e(l)}</textarea></label>${b('copyLink','Link kopieren','Copy','outline')}`;break}
case 'copyLink':await copy($('#copyResult textarea').value);break
case 'export':download(new Blob([await secureState()]),'AnaDeM-'+today+'.anadem');break
case 'import':$('#upload').click();break
case 'restore':await restore(read(cache+'.prev'),true);break
default:openPanel(a)
}}
function fail(ex){console.error(ex);notice('Vorgang fehlgeschlagen. Bitte Datei oder Verbindung prüfen.')}
document.addEventListener('click',ev=>{let b=ev.target.closest('button[data-a]');if(b){ev.preventDefault();action(b.dataset.a).catch(fail)}})
pop.addEventListener('cancel',ev=>{ev.preventDefault();if(allow())closeModal()})
document.addEventListener('input',ev=>{
let el=ev.target,form=el.closest('form')
if(el.id==='search'){search=el.value;$('#docs').innerHTML=doclist()}
if(el.id==='sourceSearch')$('#sourceList').innerHTML=links(db.sources.filter(r=>r.join(' ').toLowerCase().includes(el.value.toLowerCase())))
if(form){dirty=true;if(form.dataset.form==='budget')$('#money').innerHTML=budgetDetails(calcValues(form))}
})
document.addEventListener('change',ev=>{
let el=ev.target
if(el.id==='page')action('page:'+el.dataset.doc+':'+el.value)
if(el.name==='p'&&$('#order'))$('#order').innerHTML=orderOpts(+el.value,null,el.form.dataset.id)
if(el.id==='upload'&&el.files[0])el.files[0].text().then(t=>restore(t)).catch(fail)
if(el.dataset.week){S['w'+el.dataset.week]=el.checked;commit('Wocheneintrag gespeichert',false)}
})
document.addEventListener('submit',ev=>{
ev.preventDefault()
let form=ev.target,F=new FormData(form),v=Object.fromEntries(F),id=form.dataset.id
switch(form.dataset.form){
case 'project':if(!v.title.trim()||!v.sub.trim())return notice('Bitte Titel und Untertitel angeben.');Object.assign(S,v);break
case 'edit':{
if(!v.title.trim())return notice('Bitte Schritt benennen.')
let p=+v.p,choice=+v.choice,values={title:v.title.trim(),who:v.who,body:v.body,due:v.due,p,choice,docs:F.getAll('files').map(Number)},arr=all().filter(t=>t.p===p&&t.id!==id).map(t=>t.id)
if(id){if(choice)values.done=false;change(id,values)}else{id=uid();S.extra.push({...values,id,done:false})}
arr.splice(+v.order,0,id);arr.forEach((k,i)=>change(k,{order:i*10}));filter=0;expanded.add(p);break}
case 'note':if(!v.body.trim())return notice('Bitte Notiz eintragen.');S.notes=S.notes.filter(n=>n.id!==id);S.notes.unshift({...v,id:id||uid(),time:new Date().toISOString(),title:v.title.trim()||'Projektnotiz'});noteFilter='all';break
case 'budget':S.budget=calcValues(form);break
case 'dec':for(let i=0;i<9;i++)S.decisions[i]={status:+v['s'+i],text:v['v'+i],owner:v['p'+i],date:v['d'+i]};break
case 'ds':S.districts[id]={status:+v.status,fields:Array.from({length:10},(_,i)=>v['field'+i])};distFilter=0;break
case 'mail':S['draft'+id]=v;break
case 'course':S.start=[v.a,v.b];back.pop();dirty=false;commit('Wochenplan gespeichert');openPanel('course');return
}
commit();goBack()
})
window.addEventListener('beforeunload',ev=>{if(dirty||memOnly){ev.preventDefault();ev.returnValue=''}})
async function init(){
switchTheme(read(cache+'.mode')==='dark')
let [token,snapshot]=location.hash.slice(1).split('.')
access=LOCAL?window.offlineKey:token
if(!access||!/^[a-zA-Z0-9_-]{43}$/.test(access))throw Error('Zugangslink fehlt')
key=await crypto.subtle.importKey('raw',bytes(access),'AES-GCM',false,['encrypt','decrypt'])
db=LOCAL?JSON.parse(dec.decode(bytes(window.offlineData))):JSON.parse(dec.decode(await gzip(await getFile('plan.bin'))))
seed();S=initial();let old=read(cache)
if(old){try{S=checkState(JSON.parse(dec.decode(await crypt(bytes(old)))))}catch{notice('Der bisherige Speicherstand konnte nicht gelesen werden.')}}
render()
loadEmblem()
if(snapshot&&!LOCAL){history.replaceState(null,'',location.pathname+'#'+access);try{await restore(snapshot)}catch{notice('Der geteilte Stand ist unvollständig.')}}
}
init().catch(ex=>{console.error(ex);app.innerHTML=`<main class="wrap"><div class="panel blank">${I("LockKeyhole",36)}<h2>AnaDeM · Projektzugang</h2><p>Bitte den vollständigen Projektlink mit dem Teil nach dem Rautezeichen öffnen. Prüfe bei Bedarf die Internetverbindung.</p><button class="primary" onclick="location.reload()">Erneut versuchen</button></div></main>`})

