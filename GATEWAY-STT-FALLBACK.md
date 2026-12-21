# Gateway STT fallback (URGENT, verified 2026-12-21 23:58 Dhaka)
Live test: POST doivo-gateway /v1/audio/transcriptions with real speech wav
-> {"error":"voice lane busy"} every time (Groq Whisper lane dead: key quota/
invalid or cooldown). Desktop mic therefore cannot transcribe at all.
Fix in doivo repo gateway/worker.js STT handler: after Groq failure, fall
back to Gemini audio understanding (GEMINI_API_KEY already configured):
  const gk = pickKey(env,"GEMINI_API_KEY");
  if (gk) {
    const buf = new Uint8Array(await file.arrayBuffer());
    let bin=""; for (let i=0;i<buf.length;i+=8192)
      bin += String.fromCharCode(...buf.subarray(i,i+8192));
    const mime = (file.type||"audio/webm").split(";")[0];
    const gr = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":gk.k},
       body:JSON.stringify({contents:[{parts:[
         {text:"Transcribe this audio exactly in its original language (Bangla/Banglish/English). Reply with ONLY the transcript."},
         {inlineData:{mimeType:mime,data:btoa(bin)}}]}]})});
    const gj = await gr.json().catch(()=>({}));
    const text = gj.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("").trim();
    if (gr.ok && text) return json({text});
  }
Note: file.arrayBuffer() must be read BEFORE forwarding to Groq (stream
consumed once) — read bytes first, build Groq FormData from a Blob copy.
Deploy: push to visualfizzagency/doivo (Cloudflare Git connect auto-deploys),
then re-test with a speech wav before claiming voice works.
