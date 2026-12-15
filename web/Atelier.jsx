// ATELIER export for a selected After Effects composition. Does not modify the project.
(function(){
 var selection=app.project.selection||[],comps=[];
 for(var k=0;k<selection.length;k++)if(selection[k] instanceof CompItem)comps.push(selection[k]);
 if(comps.length>1){
  if(comps.length>32){alert('Select up to 32 compositions.');return;}
  var folder=Folder.selectDialog('Export selected compositions to a folder. Existing files will be skipped.');
  if(!folder)return;
  var count=0,issues=[];
  for(var j=0;j<comps.length;j++){
   var item=comps[j],stem=String(item.name).replace(/[^A-Za-z0-9_-]/g,'_').slice(0,60);
   var target=new File(folder.fsName+'/Atelier_'+item.id+'_'+stem+'.json');
   if(target.exists){issues.push(item.name+' already exists');continue;}
   try{if(exportOne(item,target))count++;else issues.push(item.name+' skipped');}
   catch(e){issues.push(item.name+' failed '+e.toString());}
  }
  alert('Exported '+count+' of '+comps.length+' compositions.\n'+issues.join('\n'));
  return;
 }
 exportOne(comps.length?comps[0]:app.project.activeItem,null);
 function exportOne(comp,target){
 if(!(comp instanceof CompItem)){alert("Select a composition first.");return;}
 var rows=[],fps=24,skipped=0,flatten=0;
 function quote(value){
  return '"'+String(value).replace(/[\x00-\x1f\\"]/g,function(c){return '\\u'+('0000'+c.charCodeAt(0).toString(16)).slice(-4);})+'"';
 }
 function hex(x){return ('0'+Math.round(Math.max(0,Math.min(1,x))*255).toString(16)).slice(-2);}
 // Bake 2D parenting into world-space keys. Parent opacity does not propagate in AE.
 function world(layer,time,center){
  var x=center[0],y=center[1],angle=0,size=100,depth=0;
  for(var node=layer;node;node=node.parent){
   if(node.threeDLayer||++depth>32)return null;
   var tr=node.property('ADBE Transform Group');
   var readProp=function(name){return tr.property(name).valueAtTime(time,false);};
   var a=readProp('ADBE Anchor Point'),p=readProp('ADBE Position'),s=readProp('ADBE Scale'),r=readProp('ADBE Rotate Z');
   if(s[0]<0||Math.abs(s[0]-s[1])>0.01)return null;
   var dx=(x-a[0])*s[0]/100,dy=(y-a[1])*s[1]/100,rad=r*Math.PI/180;
   x=p[0]+dx*Math.cos(rad)-dy*Math.sin(rad);
   y=p[1]+dx*Math.sin(rad)+dy*Math.cos(rad);
   angle+=r;size*=s[0]/100;
  }
  return [x,y,angle,size];
 }
 var visited=0;
 function visit(scene,offset,lo,hi,parents){
 for(var i=scene.numLayers;i>=1;i--){
  if(++visited>1000)throw Error('Split the project into smaller compositions.');
  var layer=scene.layer(i);
  if(!layer.enabled)continue;
  if(layer.threeDLayer||layer.nullLayer){skipped++;continue;}
  if(layer instanceof AVLayer && (layer.property('ADBE Effect Parade').numProperties||layer.property('ADBE Mask Parade').numProperties))flatten++;
  var start=Math.max(lo,Math.round((offset+layer.inPoint)*fps)),end=Math.min(hi,Math.round((offset+layer.outPoint)*fps));
  if(start>=end)continue;
  if(layer instanceof AVLayer && layer.source instanceof CompItem){
   if(parents.length>=8||layer.timeRemapEnabled||layer.stretch!==100||layer.collapseTransformation){skipped++;continue;}
   var origin=offset+layer.startTime;
   var lower=Math.max(start,Math.round(origin*fps)),upper=Math.min(end,Math.round((origin+layer.source.duration)*fps));
   if(lower<upper)visit(layer.source,origin,lower,upper,parents.concat([{layer:layer,offset:offset}]));
   continue;
  }
  var isText=layer instanceof TextLayer;
  if(!isText&&(!(layer instanceof AVLayer)||!layer.source||!(layer.source instanceof FootageItem)||!layer.source.file||!layer.hasVideo||layer.timeRemapEnabled||layer.stretch!==100)){skipped++;continue;}
  var kind=isText?'text':layer.source.mainSource.isStill?'image':'video';

  var pending=[],unsupported=false;
  var textProp=isText?layer.property('ADBE Text Properties').property('ADBE Text Document'):null;
  if(end-start>2880){skipped++;continue;}
  var tr=layer.property('ADBE Transform Group'),first=start,keys=[],signature=null;
  var flushSegment=function(until){
  pending.push('{"kind":'+quote(kind)+',"sourceIn":'+Math.max(0,Math.round(first-(offset+layer.startTime)*fps))+',"start":'+first+',"end":'+until+',"font":'+quote(font)+',"color":"#'+hex(fill[0])+hex(fill[1])+hex(fill[2])+'","text":'+quote(doc.text)+',"keys":['+keys.join(',')+']}');
  };
  var doc,factor,fill,font;
  for(var f=start;f<end;f++){
   var time=f/fps-offset;
   var current=isText?textProp.valueAtTime(time,false):{text:File.decode(layer.source.file.name),font:'Arial',fontSize:1,applyFill:false};
   var rgb=current.applyFill?current.fillColor:[1,1,1];
   var sig=quote(current.text)+'|'+current.font+'|'+current.fontSize+'|'+rgb.join(',');
   if(keys.length&&(signature!==sig||keys.length>=1500)){
    flushSegment(f);keys=[];first=f;
    if(pending.length>=100){unsupported=true;break;}
   }
   signature=sig;doc=current;fill=rgb;
   factor=isText?doc.fontSize/(comp.width*.043):1/Math.min(comp.width*.32/layer.width,comp.height*.32/layer.height);
   font=/courier|mono/i.test(doc.font)?'monospace':/serif|times|georgia/i.test(doc.font)?'Georgia':'Arial';
   var rect=isText?layer.sourceRectAtTime(time,false):{left:0,top:0,width:layer.width,height:layer.height};
   var point=world(layer,time,[rect.left+rect.width/2,rect.top+rect.height/2]);
   if(!point){unsupported=true;break;}
   var alpha=tr.property('ADBE Opacity').valueAtTime(time,false);
   for(var j=parents.length-1;j>=0;j--){
    var group=parents[j],groupTime=f/fps-group.offset;
    var mapped=world(group.layer,groupTime,point);
    if(!mapped){unsupported=true;break;}
    point=[mapped[0],mapped[1],point[2]+mapped[2],point[3]*mapped[3]/100];
    alpha*=group.layer.property('ADBE Transform Group').property('ADBE Opacity').valueAtTime(groupTime,false)/100;
   }
   if(unsupported)break;
   keys.push('{"frame":'+(f-first)+',"X":'+point[0]*100/comp.width+',"Y":'+point[1]*100/comp.height+',"Rotation":'+point[2]+',"Opacity":'+alpha+',"Size":'+point[3]*factor+'}');
  }
  if(unsupported){skipped++;continue;}
  flushSegment(end);
  if(rows.length+pending.length>100){skipped++;continue;}
  rows=rows.concat(pending);
 }
 }
 visit(comp,0,0,Math.round(comp.duration*fps),[]);
 if(!rows.length){if(!target)alert('No supported 2D layers.');return;}
 var payload='{"format":"atelier-ae-1","skipped":'+skipped+',"flatten":'+flatten+',"layers":['+rows.join(',')+']}';
 if(payload.length>3999000||encodeURIComponent(payload).replace(/%[0-9A-F]{2}/gi,'x').length>3999000){
  if(!target)alert('Export exceeds the 4 MB import limit. Split the composition and try again.');return;
 }
 var file=target||File.saveDialog('Save ATELIER layers as JSON','*.json');
 if(file){file.encoding='UTF-8';if(!file.open('w'))throw Error('Cannot write file');try{if(file.write(payload)===false)throw Error('Write failed');}finally{file.close();}return true;}
 }
})();
