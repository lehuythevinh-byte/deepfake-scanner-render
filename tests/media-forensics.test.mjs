import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMediaForensicsReport, normalizeVisualRegions } from '../server/services/mediaForensics.mjs';
test('keeps native detector scores separate from Claude qualitative manipulation findings',()=>{
 const r=buildMediaForensicsReport({detectorResult:{status:'completed',aiGeneratedScore:.91,deepfakeScore:.83},claudeAvailable:true,rawAuthenticityFindings:[{type:'composited_or_collage',label:'Composite cue',status:'visual_cue',evidence:'Hard cutout edge',affectedArea:'right edge',confidenceLevel:'medium'}]});
 assert.ok(r.authenticityFindings.some(x=>x.type==='fully_ai_generated'&&x.detectorScore===.91&&x.evidenceSource==='sightengine'));
 assert.ok(r.authenticityFindings.some(x=>x.type==='face_swap_or_deepfake'&&x.detectorScore===.83));
 assert.ok(r.authenticityFindings.some(x=>x.type==='composited_or_collage'&&x.detectorScore===null&&x.confidenceType==='qualitative_model_assessment'));
});
test('does not invent AI findings below review threshold',()=>{
 const r=buildMediaForensicsReport({detectorResult:{status:'completed',aiGeneratedScore:.1,deepfakeScore:.2},claudeAvailable:true});
 assert.equal(r.authenticityFindings.length,0);
});
test('AI portrait subtype reuses native genai score',()=>{
 const r=buildMediaForensicsReport({detectorResult:{status:'completed',aiGeneratedScore:.74,deepfakeScore:.05},contentCategory:'Ảnh chân dung',claudeAvailable:true});
 const f=r.authenticityFindings.find(x=>x.type==='ai_generated_portrait');assert.ok(f);assert.equal(f.detectorScore,.74);
});
test('invoice and product checks require external verification',()=>{
 const r=buildMediaForensicsReport({detectorResult:{status:'completed',aiGeneratedScore:.05,deepfakeScore:.01},rawIntegrityChecks:[{checkType:'invoice',status:'visual_cue',evidence:'Logo offset'},{checkType:'product_listing',status:'suspected',evidence:'Retouched image'}]});
 assert.equal(r.integrityChecks[0].status,'needs_external_verification');assert.equal(r.integrityChecks[1].status,'needs_external_verification');
});
test('clamps region coordinates and discards empty regions',()=>{
 const r=normalizeVisualRegions([{id:'f',regionType:'face',x:120,y:100,width:300,height:400,observation:'face'},{id:'b',x:900,y:900,width:500,height:500,observation:'clamped'},{id:'e',x:1,y:1,width:2,height:2,observation:''}]);
 assert.equal(r.length,2);assert.equal(r[0].x,120);assert.equal(r[1].width,100);assert.equal(r[0].coordinateSpace,'normalized_0_to_1000');
});
test('includes engine provenance and honest video coverage limitations',()=>{
 const r=buildMediaForensicsReport({detectorResult:{status:'completed',aiGeneratedScore:.6,deepfakeScore:.1,frames:[{},{}]},claudeAvailable:true,claudeModel:'claude-sonnet-5-5',isVideo:true,rawVideoFrameAnalyses:[{timestampSeconds:3.2,summary:'Person enters',visualChanges:['person enters']}]});
 assert.equal(r.evidenceReport.evidenceCoverage,'two_engine_review');assert.equal(r.evidenceReport.sources[0].sampledFrameCount,2);
 assert.equal(r.videoFrameAnalyses[0].timestampSeconds,3.2);assert.ok(r.evidenceReport.limitations.some(x=>x.includes('mọi frame')));
});
