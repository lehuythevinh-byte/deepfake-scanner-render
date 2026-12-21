const FINDINGS = new Set(['ai_generated_or_ai_edited','ai_generated_portrait','composited_or_collage','face_swap_or_deepfake','ai_local_edit','local_retouch','screenshot_tampering','receipt_or_invoice_integrity','brand_or_ad_impersonation','product_visual_mismatch','other_visual_manipulation']);
const REGION_TYPES = new Set(['face','object','text','background','edit_boundary','document_area','other']);
const DETECTOR_OWNED_TYPES = new Set(['ai_generated_or_ai_edited','ai_generated_portrait','face_swap_or_deepfake']);
const text = (v,n=1400) => typeof v==='string' ? v.trim().slice(0,n) : '';
const validScore = v => v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1 ? Number(v) : null;
const confidence = v => ['low','medium','high'].includes(String(v)) ? String(v) : 'low';

export function normalizeVisualRegions(raw, options={}) {
  if(!Array.isArray(raw)) return [];
  const requestedLimit=Number(options.maxRegions);
  const maxRegions=Number.isInteger(requestedLimit)&&requestedLimit>0?Math.min(30,requestedLimit):18;
  const finiteCoordinate=value=>{
    if(value===null||value===undefined||value==='')return null;
    const number=Number(value);
    return Number.isFinite(number)?number:null;
  };
  const nullableTimestamp=value=>{
    if(value===null||value===undefined||value==='')return null;
    const number=Number(value);
    return Number.isFinite(number)&&number>=0?number:null;
  };
  const validTimestamps=(Array.isArray(options.validTimestamps)?options.validTimestamps:[])
    .map(nullableTimestamp).filter(value=>value!==null);
  const seenIds=new Set();
  const regions=[];
  for(let i=0;i<Math.min(raw.length,200)&&regions.length<maxRegions;i++){
    const v=raw[i]||{};
    const rawX=finiteCoordinate(v.x),rawY=finiteCoordinate(v.y);
    const rawWidth=finiteCoordinate(v.width),rawHeight=finiteCoordinate(v.height);
    // Missing or non-numeric geometry must not turn into a fabricated box at (0,0).
    if(rawX===null||rawY===null||rawWidth===null||rawHeight===null||rawWidth<=0||rawHeight<=0)continue;
    const x=Math.max(0,Math.min(1000,rawX)),y=Math.max(0,Math.min(1000,rawY));
    const width=Math.max(0,Math.min(1000-x,rawWidth)),height=Math.max(0,Math.min(1000-y,rawHeight));
    const observation=text(v.observation,1200);
    if(width<=0||height<=0||!observation)continue;
    const reportedTimestampSeconds=nullableTimestamp(v.timestampSeconds);
    let timestampSeconds=reportedTimestampSeconds;
    if(reportedTimestampSeconds!==null&&validTimestamps.length>0){
      let nearest=null,delta=Infinity;
      for(const candidate of validTimestamps){const next=Math.abs(candidate-reportedTimestampSeconds);if(next<delta){delta=next;nearest=candidate;}}
      if(nearest===null||delta>0.75)continue;
      timestampSeconds=nearest;
    }
    const baseId=text(v.id,40)||'region-'+(i+1);
    let id=baseId,suffix=2;
    while(seenIds.has(id)){id=baseId+'-'+suffix;suffix++;}
    seenIds.add(id);
    regions.push({
      id,label:text(v.label,90)||'Vùng quan sát '+(regions.length+1),
      regionType:REGION_TYPES.has(String(v.regionType))?String(v.regionType):'other',
      x:Number(x.toFixed(1)),y:Number(y.toFixed(1)),width:Number(width.toFixed(1)),height:Number(height.toFixed(1)),
      observation,confidenceLevel:confidence(v.confidenceLevel),
      timestampSeconds,
      evidenceSource:'claude_visual_review',coordinateSpace:'normalized_0_to_1000'
    });
  }
  return regions;
}

export function buildMediaForensicsReport(options={}) {
  const detector=options.detectorResult||{status:'not_configured'}, isVideo=Boolean(options.isVideo);
  const ai=validScore(isVideo?detector?.summary?.aiGenerated?.max:detector?.aiGeneratedScore);
  const deepfake=validScore(isVideo?detector?.summary?.deepfake?.max:detector?.deepfakeScore);
  const findings=[];
  for(const raw of (Array.isArray(options.rawAuthenticityFindings)?options.rawAuthenticityFindings:[])){
    const type=String(raw?.type||'other_visual_manipulation');
    if(!FINDINGS.has(type)) continue;
    let status=['suspected','visual_cue','needs_external_verification','not_observed'].includes(String(raw?.status))?String(raw.status):'needs_external_verification';
    if(status==='not_observed') continue;
    // Claude can describe visual cues, but Sightengine alone owns the AI-generated
    // and face-swap detector verdict. Keep Claude's observation without allowing
    // it to independently declare those detector categories suspicious.
    if(DETECTOR_OWNED_TYPES.has(type)&&status==='suspected') status='visual_cue';
    if(['receipt_or_invoice_integrity','brand_or_ad_impersonation','product_visual_mismatch'].includes(type)&&status==='suspected') status='needs_external_verification';
    findings.push({type,label:text(raw?.label,100)||type.replace(/_/g,' '),status,evidence:text(raw?.evidence,1400),
      affectedArea:text(raw?.affectedArea,140),confidenceLevel:confidence(raw?.confidenceLevel),
      confidenceType:'qualitative_model_assessment',detectorScore:null,evidenceSource:'claude_visual_review',
      caveat:text(raw?.caveat,1000)||'Đây là nhận định thị giác định tính, không phải detector score độc lập.'});
  }
  const addDetector=(type,label,value,evidence,area)=>{
    if(value===null||value<0.5)return;
    const strong=value>=0.8;
    findings.push({type,label,status:strong?'suspected':'needs_external_verification',
      evidence:strong?'Detector ghi nhận tín hiệu đáng chú ý liên quan đến '+label.toLowerCase()+'.':'Detector ghi nhận dấu hiệu cần được đối chiếu thêm liên quan đến '+label.toLowerCase()+'.',
      affectedArea:area,confidenceLevel:strong?'high':'medium',confidenceType:'native_detector_score',detectorScore:value,
      evidenceSource:'sightengine',caveat:'Đây là tín hiệu sàng lọc tự động, không phải kết luận chắc chắn về nguồn gốc nội dung.'});
  };
  addDetector('ai_generated_or_ai_edited','tạo sinh hoặc chỉnh sửa bằng AI',ai,'','Toàn ảnh/video; detector không cung cấp hộp vùng.');
  addDetector('face_swap_or_deepfake','Deepfake hoặc thao túng khuôn mặt',deepfake,'','Khuôn mặt/khung hình; detector response không kèm bounding box.');
  if(/portrait|chân dung|ảnh người|headshot/i.test(String(options.contentCategory||''))&&ai!==null&&ai>=0.5){
    findings.push({type:'ai_generated_portrait',label:'Chân dung có tín hiệu tạo sinh/chỉnh sửa bằng AI',status:ai>=0.8?'suspected':'needs_external_verification',
      evidence:'Detector ghi nhận tín hiệu cần đối chiếu trên ảnh chân dung; kết quả không xác minh danh tính hoặc nguồn gốc ảnh.',
      affectedArea:'Toàn ảnh chân dung',confidenceLevel:ai>=0.8?'high':'medium',
      confidenceType:'native_detector_score_with_context',detectorScore:ai,evidenceSource:'sightengine+claude_context',
      caveat:'Điểm genai không xác minh danh tính và không khẳng định mọi thành phần đều được tạo sinh.'});
  }
  const unique=[],seen=new Set();
  for(const f of findings){const k=f.type+'|'+f.evidence;if(!seen.has(k)){seen.add(k);unique.push(f);}}
  const integrityChecks=(Array.isArray(options.rawIntegrityChecks)?options.rawIntegrityChecks:[]).map(raw=>{
    const checkType=text(raw?.checkType,70)||'other';
    let status=['visual_cue','needs_external_verification','not_observed'].includes(String(raw?.status))?String(raw.status):'needs_external_verification';
    if(['receipt','invoice','advertisement','brand','product_listing'].includes(checkType)&&status==='visual_cue')status='needs_external_verification';
    return {checkType,title:text(raw?.title,110)||'Kiểm tra tính toàn vẹn',status,evidence:text(raw?.evidence,1400),
      limitation:text(raw?.limitation,1000)||'Cần đối chiếu nguồn phát hành hoặc dữ liệu gốc.',
      nextStep:text(raw?.nextStep,1000),evidenceSource:'claude_visual_review'};
  }).filter(x=>x.evidence||x.nextStep);
  const clipDuration=options.videoDurationSeconds!==null&&options.videoDurationSeconds!==undefined&&options.videoDurationSeconds!==''&&Number.isFinite(Number(options.videoDurationSeconds))&&Number(options.videoDurationSeconds)>0?Number(options.videoDurationSeconds):null;
  const submittedTimestamps=(Array.isArray(options.submittedVideoTimestamps)?options.submittedVideoTimestamps:[])
    .map(value=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))&&Number(value)>=0?Number(value):null)
    .filter(value=>value!==null);
  const frameAnalyses=(Array.isArray(options.rawVideoFrameAnalyses)?options.rawVideoFrameAnalyses:[]).slice(0,30).map(raw=>{
    const rawTimestamp=raw?.timestampSeconds;
    const reportedTimestamp=rawTimestamp!==null&&rawTimestamp!==undefined&&rawTimestamp!==''&&Number.isFinite(Number(rawTimestamp))&&Number(rawTimestamp)>=0?Number(rawTimestamp):null;
    if(reportedTimestamp===null)return null;
    if(clipDuration!==null&&reportedTimestamp>clipDuration+0.25)return null;
    let timestampSeconds=reportedTimestamp;
    if(submittedTimestamps.length){
      let nearest=null,delta=Infinity;
      for(const candidate of submittedTimestamps){const next=Math.abs(candidate-reportedTimestamp);if(next<delta){delta=next;nearest=candidate;}}
      if(nearest===null||delta>0.75)return null;
      timestampSeconds=nearest;
    }
    return {
      timestampSeconds,reportedTimestampSeconds:reportedTimestamp,
      summary:text(raw?.summary,1400),
      visualChanges:Array.isArray(raw?.visualChanges)?raw.visualChanges.map(x=>text(x,800)).filter(Boolean):[],
      regionIds:Array.isArray(raw?.regionIds)?raw.regionIds.map(x=>text(x,80)).filter(Boolean):[],
      confidenceLevel:confidence(raw?.confidenceLevel),evidenceSource:'claude_visual_review'
    };
  }).filter(x=>x&&(x.summary||x.visualChanges.length));
  const visualRegions=normalizeVisualRegions(options.rawVisualRegions,{
    maxRegions:isVideo?12:18,
    validTimestamps:isVideo?submittedTimestamps:undefined
  });
  const detectorFrames=Array.isArray(detector.frames)?detector.frames:[];
  const detectorHasAnyData=detector.status==='completed'&&(ai!==null||deepfake!==null);
  const detectorHasCompleteData=detector.status==='completed'&&(isVideo
    ? detectorFrames.length>0&&detectorFrames.every(frame=>validScore(frame?.aiGeneratedScore)!==null&&validScore(frame?.deepfakeScore)!==null)
    : ai!==null&&deepfake!==null);
  const claudeReady=Boolean(options.claudeAvailable);
  const evidenceReport={
    reportVersion:'2.1',
    evidenceCoverage:detectorHasCompleteData&&claudeReady?'two_engine_review':detectorHasAnyData||claudeReady?'partial_review':'insufficient',
    sources:[
      {provider:'Sightengine',role:'AI-generated and deepfake detector',status:detector.status||'unknown',
       requestId:text(detector.requestId,100),operations:Number.isFinite(Number(detector.operations))?Number(detector.operations):null,
       nativeScores:{aiGenerated:ai,deepfake},
       scoreCoverage:detectorHasCompleteData?'complete':detectorHasAnyData?'partial':'unavailable',
       generatorAttribution:Array.isArray(detector.generatorScores)?detector.generatorScores.slice(0,5):[],
       sampledFrameCount:isVideo&&Array.isArray(detector.frames)?detector.frames.length:null,
       frameEvidence:isVideo&&Array.isArray(detector.frames)?detector.frames.slice(0,600).map(frame=>({
         frameIndex:frame.frameIndex,timestampSeconds:frame.timestampSeconds,
         aiGeneratedScore:validScore(frame.aiGeneratedScore),deepfakeScore:validScore(frame.deepfakeScore),
         generatorScores:Array.isArray(frame.generatorScores)?frame.generatorScores.slice(0,3):[]
       })):[]},
      {provider:'Anthropic',model:text(options.claudeModel,100)||null,role:'Visual regions, content, document cues and context',
       status:claudeReady?'completed':'unavailable',analyzedFrameTimestamps:frameAnalyses.map(x=>x.timestampSeconds)}
    ],
    limitations:[
      'Điểm detector là confidence score, không phải xác suất pháp lý.',
      'Điểm thấp không chứng minh media là thật.',
      'Dấu hiệu ghép/chỉnh sửa của Claude là nhận định thị giác định tính; không thay thế metadata hoặc file gốc.',
      ...(isVideo?['Video được đánh giá tại các khung hình đã lấy mẫu; không đồng nghĩa mọi frame đã được xem.']:[]),
      ...(!detectorHasAnyData?['Không có điểm detector Sightengine hợp lệ trong lượt quét này.']:[]),
      ...(detectorHasAnyData&&!detectorHasCompleteData?['Sightengine thiếu một phần tín hiệu detector; không được xem dữ liệu thiếu là kết quả âm tính.']:[]),
      ...(!claudeReady?['Claude không hoàn tất phần đọc nội dung có cấu trúc trong lượt quét này.']:[])
    ]
  };
  return {authenticityFindings:unique,integrityChecks,visualRegions,videoFrameAnalyses:frameAnalyses,evidenceReport};
}
