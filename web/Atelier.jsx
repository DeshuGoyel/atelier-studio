// ATELIER export for a selected After Effects composition. Does not modify the project.
(function(){
 var comp=app.project.activeItem;
 if(!(comp instanceof CompItem)){alert("Select a composition first.");return;}
 var rows=[],fps=24,skipped=0,flatten=0;
 function quote(value){
  return '"'+String(value).replace(/[\x00-\x1f\\"]/g,function(c){return '\\u'+('0000'+c.charCodeAt(0).toString(16)).slice(-4);})+'"';
 }
 function hex(x){return ('0'+Math.round(Math.max(0,Math.min(1,x))*255).toString(16)).slice(-2);}
 for(var i=comp.numLayers;i>=1;i--){
  var layer=comp.layer(i);
  if(!layer.enabled)continue;
  if(layer.threeDLayer||layer.parent){skipped++;continue;}
  if(layer instanceof AVLayer && (layer.property('ADBE Effect Parade').numProperties||layer.property('ADBE Mask Parade').numProperties))flatten++;
  var isText=layer instanceof TextLayer;
  if(!isText&&(!(layer instanceof AVLayer)||!layer.source||!(layer.source instanceof FootageItem)||!layer.source.file||!layer.hasVideo||layer.timeRemapEnabled||layer.stretch!==100)){skipped++;continue;}
  var kind=isText?'text':layer.source.mainSource.isStill?'image':'video';
  var start=Math.max(0,Math.round(layer.inPoint*fps)),end=Math.round(Math.min(comp.duration,layer.outPoint)*fps);
  if(start>=end)continue;
  var doc=isText?layer.property('ADBE Text Properties').property('ADBE Text Document').valueAtTime(start/fps,false):{text:File.decode(layer.source.file.name),font:'Arial',fontSize:1,applyFill:false};
  var factor=isText?doc.fontSize/(comp.width*.043):1/Math.min(comp.width*.32/layer.width,comp.height*.32/layer.height);
  var fill=doc.applyFill?doc.fillColor:[1,1,1],font=/courier|mono/i.test(doc.font)?'monospace':/serif|times|georgia/i.test(doc.font)?'Georgia':'Arial';
  var keys=[],tr=layer.property('ADBE Transform Group'),step=Math.max(1,Math.ceil((end-start)/1200));
  for(var f=start;f<end;f+=step){
   var time=f/fps,pos=tr.property('ADBE Position').valueAtTime(time,false),scale=tr.property('ADBE Scale').valueAtTime(time,false);
   var rot=tr.property('ADBE Rotate Z').valueAtTime(time,false),alpha=tr.property('ADBE Opacity').valueAtTime(time,false);
   keys.push('{"frame":'+(f-start)+',"X":'+pos[0]*100/comp.width+',"Y":'+pos[1]*100/comp.height+',"Rotation":'+rot+',"Opacity":'+alpha+',"Size":'+scale[0]*factor+'}');
  }
  rows.push('{"kind":'+quote(kind)+',"sourceIn":'+Math.max(0,Math.round(start-layer.startTime*fps))+',"start":'+start+',"end":'+end+',"font":'+quote(font)+',"color":"#'+hex(fill[0])+hex(fill[1])+hex(fill[2])+'","text":'+quote(doc.text)+',"keys":['+keys.join(',')+']}');
 }
 if(!rows.length){alert('No supported 2D layers.');return;}
 var file=File.saveDialog('Save ATELIER layers as JSON','*.json');
 if(file){file.encoding='UTF-8';if(!file.open('w'))throw Error('Cannot write file');file.write('{"format":"atelier-ae-1","skipped":'+skipped+',"flatten":'+flatten+',"layers":['+rows.join(',')+']}');file.close();}
})();
