import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMediaForensicsReport, normalizeVisualRegions } from '../server/services/mediaForensics.mjs';
test('keeps native detector scores separate from Claude qualitative manipulation findings',()=>{
 const r=buildMediaForensicsReport({detectorResult:{status:'completed',aiGeneratedScore:.91,deepfakeScore:.83},claudeAvailable:true,rawAuthenticityFindings:[{type:'composited_or_collage',label:'Composite cue',status:'visual_cue',evidence:'Hard cutout edge',affectedArea:'right edge',confidenceLevel:'medium'}]});
 assert.ok(r.authenticityFindings.some(x=>x.type==='ai_generated_or_ai_edited'&&x.detectorScore===.91&&x.evidenceSource==='sightengine'));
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
 const r=buildMediaForensicsReport({detectorResult:{status:'completed',aiGeneratedScore:.6,deepfakeScore:.1,frames:[{aiGeneratedScore:.6,deepfakeScore:.1},{aiGeneratedScore:.3,deepfakeScore:.1}]},claudeAvailable:true,claudeModel:'claude-sonnet-5-5',isVideo:true,rawVideoFrameAnalyses:[{timestampSeconds:3.2,summary:'Person enters',visualChanges:['person enters']}]});
 assert.equal(r.evidenceReport.evidenceCoverage,'two_engine_review');assert.equal(r.evidenceReport.sources[0].sampledFrameCount,2);
 assert.equal(r.videoFrameAnalyses[0].timestampSeconds,3.2);assert.ok(r.evidenceReport.limitations.some(x=>x.includes('mọi frame')));
});

test('AI-generated detector finding does not overclaim that the entire image is fully synthetic',()=>{
 const r=buildMediaForensicsReport({
  detectorResult:{status:'completed',aiGeneratedScore:.89,deepfakeScore:.04,generatorScores:[{generator:'midjourney',score:.78}]},
  claudeAvailable:true
 });
 const finding=r.authenticityFindings.find(x=>x.type==='ai_generated_or_ai_edited');
 assert.ok(finding);
 assert.match(finding.label,/tạo sinh hoặc chỉnh sửa bằng AI/i);
 assert.ok(!/hoàn toàn/i.test(finding.label));
 assert.equal(r.evidenceReport.sources[0].generatorAttribution[0].generator,'midjourney');
});

test('image composition, face swap and local retouch remain distinct categories and sources',()=>{
 const r=buildMediaForensicsReport({
  detectorResult:{status:'completed',aiGeneratedScore:.2,deepfakeScore:.86},
  claudeAvailable:true,
  rawAuthenticityFindings:[
   {type:'composited_or_collage',label:'Ảnh ghép',status:'visual_cue',evidence:'Đường viền cắt ghép quan sát được',confidenceLevel:'medium'},
   {type:'ai_local_edit',label:'Vùng được chỉnh bằng AI',status:'visual_cue',evidence:'Vùng nền có cấu trúc lặp bất thường',confidenceLevel:'low'},
   {type:'local_retouch',label:'Retouch cục bộ',status:'visual_cue',evidence:'Một vùng da có làm mịn mạnh hơn vùng khác',confidenceLevel:'low'}
  ]
 });
 assert.ok(r.authenticityFindings.some(x=>x.type==='composited_or_collage'&&x.confidenceType==='qualitative_model_assessment'));
 assert.ok(r.authenticityFindings.some(x=>x.type==='ai_local_edit'&&x.detectorScore===null));
 assert.ok(r.authenticityFindings.some(x=>x.type==='local_retouch'&&x.detectorScore===null));
 assert.ok(r.authenticityFindings.some(x=>x.type==='face_swap_or_deepfake'&&x.evidenceSource==='sightengine'));
});

test('screenshot tampering can be a visual cue while invoice and advert authenticity require external validation',()=>{
 const r=buildMediaForensicsReport({
  detectorResult:{status:'completed',aiGeneratedScore:.11,deepfakeScore:.02},
  claudeAvailable:true,
  rawAuthenticityFindings:[
   {type:'screenshot_tampering',label:'Nghi vấn sửa screenshot',status:'visual_cue',evidence:'Font của dòng số tiền lệch kiểu chữ của giao diện'},
   {type:'receipt_or_invoice_integrity',label:'Kiểm tra hóa đơn',status:'needs_external_verification',evidence:'Logo không trùng vị trí các trường xung quanh'}
  ],
  rawIntegrityChecks:[
   {checkType:'invoice',title:'Đối chiếu hóa đơn',status:'visual_cue',evidence:'Thiếu mã tra cứu',nextStep:'Kiểm tra cổng đơn vị phát hành'},
   {checkType:'advertisement',title:'Đối chiếu quảng cáo',status:'visual_cue',evidence:'Nút CTA dẫn đến địa chỉ chưa xác minh',nextStep:'Kiểm tra website chính thức'},
   {checkType:'screenshot',title:'Kiểm tra ảnh chụp màn hình',status:'visual_cue',evidence:'Các đường căn lề không đồng nhất',nextStep:'Xin ảnh gốc hoặc bản xuất'}
  ]
 });
 assert.equal(r.integrityChecks.find(x=>x.checkType==='invoice').status,'needs_external_verification');
 assert.equal(r.integrityChecks.find(x=>x.checkType==='advertisement').status,'needs_external_verification');
 assert.equal(r.integrityChecks.find(x=>x.checkType==='screenshot').status,'visual_cue');
 assert.ok(r.authenticityFindings.some(x=>x.type==='screenshot_tampering'));
});

test('video evidence keeps normal frames separate from suspicious sampled segments and exact timestamps',()=>{
 const frames=[
  {frameIndex:0,timestampSeconds:0,aiGeneratedScore:.08,deepfakeScore:.06,generatorScores:[]},
  {frameIndex:1,timestampSeconds:2,aiGeneratedScore:.12,deepfakeScore:.09,generatorScores:[]},
  {frameIndex:2,timestampSeconds:4,aiGeneratedScore:.87,deepfakeScore:.82,generatorScores:[{generator:'sora',score:.74}]},
  {frameIndex:3,timestampSeconds:5,aiGeneratedScore:.91,deepfakeScore:.88,generatorScores:[{generator:'sora',score:.8}]},
  {frameIndex:4,timestampSeconds:9,aiGeneratedScore:.1,deepfakeScore:.07,generatorScores:[]}
 ];
 const r=buildMediaForensicsReport({
  detectorResult:{status:'completed',summary:{aiGenerated:{max:.91},deepfake:{max:.88}},frames,requestId:'video-mixed-01',operations:25},
  isVideo:true,claudeAvailable:true,claudeModel:'claude-sonnet-5-5',
  rawVideoFrameAnalyses:[
   {timestampSeconds:0,summary:'Cảnh quay bình thường ngoài trời',visualChanges:[],confidenceLevel:'high'},
   {timestampSeconds:4,summary:'Khuôn mặt xuất hiện dấu hiệu biến dạng ở khung này',visualChanges:['đường viền mặt thay đổi'],confidenceLevel:'medium'},
   {timestampSeconds:5,summary:'Biến dạng tiếp tục ở frame kế tiếp',visualChanges:['đường biên khuôn mặt không ổn định'],confidenceLevel:'medium'}
  ]
 });
 const source=r.evidenceReport.sources[0];
 assert.equal(source.sampledFrameCount,5);
 assert.deepEqual(source.frameEvidence.map(x=>x.timestampSeconds),[0,2,4,5,9]);
 assert.deepEqual(r.videoFrameAnalyses.map(x=>x.timestampSeconds),[0,4,5]);
 assert.equal(source.frameEvidence[0].aiGeneratedScore,.08);
 assert.equal(source.frameEvidence[2].aiGeneratedScore,.87);
 assert.equal(source.frameEvidence[2].generatorScores[0].generator,'sora');
 assert.ok(r.evidenceReport.limitations.some(x=>x.includes('mọi frame')));
});


test('preserves every visual finding and region without display caps',()=>{
 const rawFindings=Array.from({length:16},(_,i)=>({type:'composited_or_collage',label:'Finding '+i,status:'visual_cue',evidence:'Evidence '+i,confidenceLevel:'medium'}));
 const rawRegions=Array.from({length:24},(_,i)=>({id:'r'+i,label:'Region '+i,regionType:'object',x:i,y:i,width:12,height:12,observation:'Observed '+i}));
 const r=buildMediaForensicsReport({detectorResult:{status:'completed',aiGeneratedScore:.1,deepfakeScore:.1},claudeAvailable:true,rawAuthenticityFindings:rawFindings,rawVisualRegions:rawRegions});
 assert.equal(r.authenticityFindings.length,16);
 assert.equal(r.visualRegions.length,24);
});

test('detector evidence labels are qualitative and do not expose percentages',()=>{
 const r=buildMediaForensicsReport({detectorResult:{status:'completed',aiGeneratedScore:.91,deepfakeScore:.12},claudeAvailable:true});
 const finding=r.authenticityFindings.find(x=>x.type==='ai_generated_or_ai_edited');
 assert.ok(finding);
 assert.doesNotMatch(finding.evidence, /\\d+\\s*%/);
 assert.equal(finding.status,'suspected');
});

test('Claude cannot independently label AI-generated or face-swap content as suspected',()=>{
 const r=buildMediaForensicsReport({
  detectorResult:{status:'completed',aiGeneratedScore:.12,deepfakeScore:.09},
  claudeAvailable:true,
  rawAuthenticityFindings:[
   {type:'ai_generated_or_ai_edited',label:'Ảnh có thể tạo bằng AI',status:'suspected',evidence:'Vùng da mịn bất thường'},
   {type:'face_swap_or_deepfake',label:'Nghi vấn hoán đổi mặt',status:'suspected',evidence:'Đường viền khuôn mặt thiếu tự nhiên'},
   {type:'screenshot_tampering',label:'Nghi vấn sửa ảnh chụp màn hình',status:'suspected',evidence:'Dòng số tiền lệch phông chữ'}
  ]
 });
 assert.equal(r.authenticityFindings.find(x=>x.type==='ai_generated_or_ai_edited').status,'visual_cue');
 assert.equal(r.authenticityFindings.find(x=>x.type==='face_swap_or_deepfake').status,'visual_cue');
 assert.equal(r.authenticityFindings.find(x=>x.type==='screenshot_tampering').status,'suspected');
});

test('missing detector dimension is recorded as incomplete coverage',()=>{
 const r=buildMediaForensicsReport({
  detectorResult:{status:'completed',aiGeneratedScore:.12,deepfakeScore:null},
  claudeAvailable:true
 });
 assert.equal(r.evidenceReport.evidenceCoverage,'partial_review');
 assert.equal(r.evidenceReport.sources[0].scoreCoverage,'partial');
 assert.ok(r.evidenceReport.limitations.some(x=>x.includes('thiếu một phần tín hiệu')));
});


test('visual region normalizer rejects missing geometry and preserves absent timestamps as null',()=>{
 const r=normalizeVisualRegions([
  {id:'missing-x',y:10,width:20,height:20,observation:'No x coordinate'},
  {id:'bad-number',x:'not-a-number',y:10,width:20,height:20,observation:'Invalid x'},
  {id:'null-time',x:20,y:20,width:30,height:40,timestampSeconds:null,observation:'Valid region without timestamp'},
  {id:'empty-time',x:50,y:50,width:10,height:10,timestampSeconds:'',observation:'Another untimed region'}
 ]);
 assert.equal(r.length,2);
 assert.equal(r[0].timestampSeconds,null);
 assert.equal(r[1].timestampSeconds,null);
 assert.ok(r.every((item)=>item.width>0&&item.height>0&&item.observation));
});

test('visual region normalizer enforces caller limit and unique ids',()=>{
 const raw=Array.from({length:25},(_,index)=>({
  id:'duplicate',x:index*10,y:10,width:5,height:5,observation:'Region '+index
 }));
 const r=normalizeVisualRegions(raw,{maxRegions:4});
 assert.equal(r.length,4);
 assert.equal(new Set(r.map((item)=>item.id)).size,4);
 assert.deepEqual(r.map((item)=>item.id),['duplicate','duplicate-2','duplicate-3','duplicate-4']);
});


test('video narratives require a real timestamp and align to a submitted sample frame',()=>{
 const r=buildMediaForensicsReport({
  isVideo:true,
  videoDurationSeconds:10,
  submittedVideoTimestamps:[1,4,8],
  claudeAvailable:true,
  rawVideoFrameAnalyses:[
   {timestampSeconds:null,summary:'No timestamp must not become second zero'},
   {timestampSeconds:'',summary:'Empty timestamp must be rejected'},
   {timestampSeconds:4.2,summary:'Aligned narrative',visualChanges:['edge changes']},
   {timestampSeconds:6,summary:'Not one of the submitted frame times'},
   {timestampSeconds:12,summary:'Outside clip duration'}
  ],
  rawVisualRegions:[
   {id:'aligned',x:100,y:100,width:120,height:120,timestampSeconds:4.2,observation:'Aligned region'},
   {id:'unmatched',x:300,y:300,width:120,height:120,timestampSeconds:6,observation:'Unmatched region'},
   {id:'untimed',x:500,y:500,width:100,height:100,timestampSeconds:null,observation:'General untimed region'}
  ]
 });
 assert.equal(r.videoFrameAnalyses.length,1);
 assert.equal(r.videoFrameAnalyses[0].timestampSeconds,4);
 assert.equal(r.videoFrameAnalyses[0].reportedTimestampSeconds,4.2);
 assert.deepEqual(r.videoFrameAnalyses[0].visualChanges,['edge changes']);
 assert.equal(r.visualRegions.find((region)=>region.id==='aligned').timestampSeconds,4);
 assert.equal(r.visualRegions.some((region)=>region.id==='unmatched'),false);
 assert.equal(r.visualRegions.find((region)=>region.id==='untimed').timestampSeconds,null);
});
