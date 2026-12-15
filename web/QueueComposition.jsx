// Stage the active composition without starting jobs or changing existing queue items.
(function(){
 var comp=app.project.activeItem;
 if(!(comp instanceof CompItem)){alert("Select a composition first.");return;}
 if(app.project.renderQueue.rendering){alert("Wait for the current render to finish.");return;}
 if(!confirm("Queue the full active composition? Review the output module and destination before rendering in After Effects."))return;
 var item=null;
 try{
  item=app.project.renderQueue.items.add(comp);
  item.timeSpanStart=0;
  item.timeSpanDuration=comp.duration;
  alert("Queued "+comp.name+". Set a fresh output location and a browser-compatible H.264 MP4 output. Check other queued jobs before rendering. Import the result in ATELIER.");
 }catch(e){
  if(item)item.remove();
  alert("Unable to queue composition: "+e.toString());
 }
})();
