'use strict'
let filterFrame=0
function queueMediaFilter(){
 if(filterFrame)return
 filterFrame=requestAnimationFrame(()=>{
  filterFrame=0
  let matches=0
  const kind=$('mediaKind').value,q=$('mediaQuery').value.trim().toLowerCase()
  for(const b of $('assets').children){
   const visible=(!kind||kind===b.dataset.kind)&&b.dataset.label.includes(q)
   if(visible)matches++
   b.hidden=!visible
  }
  $('count').textContent=matches===media.length?'('+matches+')':matches+' / '+media.length
 })
}
$('mediaKind').onchange=$('mediaQuery').oninput=queueMediaFilter
$('storyQuick').onclick=()=>visionPanel(false)
$('effectsQuick').onclick=()=>$('motionBtn').click()
$('checkQuick').onclick=inspectFilm
