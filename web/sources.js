
const $=id=>document.getElementById(id)
Promise.all(['sources.json','skills-index.json'].map(f=>fetch(f).then(r=>r.json()))).then(([rows,paths])=>{
function show(){
 const items=rows.filter(r=>[r.repository,...paths[r.repository]].join(' ').toLowerCase().includes($('q').value.trim().toLowerCase())&&[true,r.skill_files>0,r.license_file==='Check upstream'][$('filter').selectedIndex])
 $('count').textContent=items.length+' of '+rows.length
 $('list').replaceChildren()
 for(const r of items){
 const el=document.createElement('article');el.innerHTML='<div><a target="_blank" rel="noreferrer"></a><small></small><code></code></div><button>Copy clone command</button>'
 const a=el.querySelector('a');a.href=r.url;a.textContent=r.repository
 el.querySelector('small').textContent=[r.files+' files',r.skill_files+' skill files',r.license_file,r.clone,r.integration].join(' · ')
 el.querySelector('code').textContent=r.commit.slice(0,12)
 el.querySelector('button').onclick=async()=>{let cmd='gh repo clone '+r.repository;try{await navigator.clipboard.writeText(cmd);$('msg').textContent='Copied '+r.repository}catch{$('msg').textContent=cmd}}
 if(r.skill_files){
 const d=document.createElement('details'),summary=document.createElement('summary')
 summary.textContent='Browse skill files ('+r.skill_files+')';summary.style.cursor='pointer';d.append(summary)
 const q=$('q').value.toLowerCase().trim()
 for(const path of paths[r.repository]){
 if(q&&!r.repository.toLowerCase().includes(q)&&!path.toLowerCase().includes(q))continue
 const file=document.createElement('a');file.href=r.url.replace('/tree/','/blob/')+'/'+path.split('/').map(encodeURIComponent).join('/')
 file.textContent=path;file.rel='noreferrer';file.target='_blank';file.style='display:block;font:14px/1.8 monospace;color:#b6caff';d.append(file)
 }
 el.firstChild.append(d);d.open=!!q&&!r.repository.toLowerCase().includes(q)
 }
 $('list').append(el)
 }
}
$('q').oninput=$('filter').onchange=show;show()
}).catch(()=>$('msg').textContent='Unable to load repository list. Use the CSV link above.')
