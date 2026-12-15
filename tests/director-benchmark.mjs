import {execFileSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import test from 'node:test'
test('Director 90s synthetic source to 60s with audio and caption remapping',{skip:process.env.ATELIER_BENCH!=='1'},()=>{
 const dir=mkdtempSync(join(tmpdir(),'atelier-')),src=join(dir,'source.mp4'),out=join(dir,'full.mp4')
 execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc2=size=640x360:rate=24:duration=90','-f','lavfi','-i','sine=frequency=440:duration=90','-c:v','libx264','-preset','ultrafast','-threads','3','-c:a','aac',src])
 const render=(file,seconds,...opts)=>execFileSync(process.execPath,['scripts/montage.mjs',file,seconds,src,'--director','--landscape',...opts])
 render(out,'60','--benchmark')
 const report=JSON.parse(readFileSync(out+'.report.json'))
 console.log(dir,report)
 assert.equal(report.minuteBenchmark.sourceProvenance,'Unverified')
 assert.equal(report.minuteBenchmark.technicalPass,report.elapsed<=60)
 assert.match(report.minuteBenchmark.sourceSHA256[0],/^[a-f0-9]{64}$/)
 assert.equal(report.frames,1440)
 assert.equal(report.audio,true)
 const uhd=join(dir,'uhd.mp4')
 render(uhd,'1','--uhd')
 const probe=JSON.parse(readFileSync(uhd+'.report.json'))
 assert.deepEqual([probe.width,probe.height,probe.frames],[3840,2160,24])
 assert.equal(report.quality.blackIntervals+report.quality.freezeIntervals,0)
 assert.equal(report.minuteTimingMet,report.elapsed<=60)
 const srt=join(dir,'source.srt'),captioned=join(dir,'sub.mp4')
 writeFileSync(srt,'1\n00:00:00,000 --> 00:01:30,000\nGarden tour\n')
 render(captioned,'5','--srt='+srt,'--brief=garden')
 assert.match(readFileSync(captioned+'.srt','utf8'),/00:00:05,000\nGarden tour/)
})
