# Multi-engine Deepfake Forensics

## Architecture
- Claude Sonnet 5.5 independently analyzes the original image or up to five timestamped video frames.
- Sightengine runs the specialist genai and deepfake models in parallel using the official API.
- The Evidence Lab comparison records detector scores, Claude's separate assessment, agreement/disagreement, and sampled video timestamps.
- Supabase/PostgreSQL stores the comparison JSON in scan_audit.forensics_json. Uploaded media and image bytes are not stored.

## Render environment
Set these in the Render service Environment page:
- SIGHTENGINE_API_USER
- SIGHTENGINE_API_SECRET
- SIGHTENGINE_TIMEOUT_MS=120000

Keep both credentials server-side. Never put them in Vite variables, browser code, or Git.

## Image
The server submits one image to POST https://api.sightengine.com/1.0/check.json with models=genai,deepfake. Claude receives the same original image independently. The results are compared; their confidence scores are never averaged.

## Video (v1)
- Accepted formats: MP4 and WebM.
- Maximum upload size: 25 MB.
- Duration: under 60 seconds, using Sightengine's synchronous video endpoint.
- Sightengine samples the full video at 1-second intervals and returns per-frame scores and positions.
- The browser extracts up to five evenly spaced frames with timestamps for Claude.
- Sightengine frames at or above the vendor reference score 0.5 are highlighted for review. This is a review threshold, not a probability guarantee or legal finding.
- Longer videos require the asynchronous callback workflow and are not claimed as fully scanned in v1.

## Degraded modes
If Sightengine credentials are missing or its API fails, Claude still returns its independent report and the Evidence Lab says the detector is unavailable. A failed or missing detector result is never treated as evidence that the media is authentic.