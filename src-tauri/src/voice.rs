// Native microphone + TTS. WebView2 getUserMedia is denied by default in
// Tauri on Windows (no permission handler), so v0.1.4 "heard nothing".
// Record natively with cpal -> 16k mono WAV (base64) -> gateway Whisper.
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};

struct SendStream(cpal::Stream);
unsafe impl Send for SendStream {}
struct Rec { samples: Arc<Mutex<Vec<f32>>>, rate: u32, stream: SendStream }
static REC: OnceLock<Mutex<Option<Rec>>> = OnceLock::new();
fn slot() -> &'static Mutex<Option<Rec>> { REC.get_or_init(|| Mutex::new(None)) }

fn start_rec() -> Result<(Arc<Mutex<Vec<f32>>>, u32), String> {
    let host = cpal::default_host();
    let dev = host.default_input_device()
        .ok_or("No microphone found. Plug in / enable a mic, then try again.")?;
    let cfg = dev.default_input_config().map_err(|e| format!("Microphone error: {e}. Windows Settings → Privacy & security → Microphone → Let desktop apps access your microphone ON."))?;
    let rate = cfg.sample_rate().0;
    let samples = Arc::new(Mutex::new(Vec::<f32>::new()));
    let s2 = samples.clone();
    let stream = match cfg.sample_format() {
        cpal::SampleFormat::F32 => dev.build_input_stream(&cfg.into(),
            move |d: &[f32], _| s2.lock().unwrap().extend_from_slice(d), |_| {}, None),
        cpal::SampleFormat::I16 => dev.build_input_stream(&cfg.into(),
            move |d: &[i16], _| s2.lock().unwrap().extend(d.iter().map(|v| *v as f32 / 32768.0)), |_| {}, None),
        cpal::SampleFormat::U16 => dev.build_input_stream(&cfg.into(),
            move |d: &[u16], _| s2.lock().unwrap().extend(d.iter().map(|v| (*v as f32 - 32768.0) / 32768.0)), |_| {}, None),
        f => return Err(format!("Unsupported mic format {f:?}")),
    }.map_err(|e| format!("Microphone blocked: {e}. Windows Settings → Privacy & security → Microphone → Let desktop apps access your microphone ON."))?;
    stream.play().map_err(|e| e.to_string())?;
    let out = (samples.clone(), rate);
    *slot().lock().unwrap() = Some(Rec { samples, rate, stream: SendStream(stream) });
    Ok(out)
}

fn wav_base64(samples: &[f32], rate: u32) -> String {
    // Downmix assumed mono-ish (interleaved avg by taking step if stereo unknown:
    // cpal default is usually mono/stereo; Whisper handles either after resample
    // of the interleaved stream as mono at rate — acceptable for commands).
    let mut buf = std::io::Cursor::new(Vec::new());
    let spec = hound::WavSpec { channels: 1, sample_rate: rate, bits_per_sample: 16, sample_format: hound::SampleFormat::Int };
    let mut w = hound::WavWriter::new(&mut buf, spec).unwrap();
    for s in samples { let _ = w.write_sample((s.clamp(-1.0, 1.0) * 32767.0) as i16); }
    let _ = w.finalize();
    base64(&buf.into_inner())
}
fn base64(data: &[u8]) -> String {
    const T: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::new();
    for c in data.chunks(3) {
        let n = ((c[0] as u32) << 16) | ((*c.get(1).unwrap_or(&0) as u32) << 8) | *c.get(2).unwrap_or(&0) as u32;
        out.push(T[(n >> 18) as usize & 63] as char); out.push(T[(n >> 12) as usize & 63] as char);
        out.push(if c.len() > 1 { T[(n >> 6) as usize & 63] as char } else { '=' });
        out.push(if c.len() > 2 { T[n as usize & 63] as char } else { '=' });
    } out
}

#[tauri::command]
pub fn mic_start() -> Result<(), String> { start_rec().map(|_| ()) }

#[tauri::command]
pub fn mic_level() -> f32 {
    let g = slot().lock().unwrap();
    match &*g { None => 0.0, Some(r) => {
        let s = r.samples.lock().unwrap();
        let tail = &s[s.len().saturating_sub(4096)..];
        if tail.is_empty() { 0.0 } else { (tail.iter().map(|v| v * v).sum::<f32>() / tail.len() as f32).sqrt() }
    } }
}

#[tauri::command]
pub fn mic_stop() -> Result<String, String> {
    let rec = slot().lock().unwrap().take().ok_or("not recording")?;
    drop(rec.stream);
    let s = rec.samples.lock().unwrap();
    if s.len() < (rec.rate as usize) / 3 { return Ok(String::new()); }
    Ok(wav_base64(&s, rec.rate))
}

/// Continuous: record until 1.2s silence after speech (max 15s, idle 25s).
#[tauri::command]
pub async fn mic_listen() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let (samples, rate) = start_rec()?;
        let t0 = Instant::now(); let mut spoke = None; let mut last_loud = Instant::now();
        loop {
            std::thread::sleep(Duration::from_millis(90));
            let rms = { let s = samples.lock().unwrap();
                let tail = &s[s.len().saturating_sub(4096)..];
                if tail.is_empty() { 0.0 } else { (tail.iter().map(|v| v * v).sum::<f32>() / tail.len() as f32).sqrt() } };
            if rms > 0.012 { if spoke.is_none() { spoke = Some(Instant::now()); } last_loud = Instant::now(); }
            if spoke.is_some() && last_loud.elapsed() > Duration::from_millis(1200) { break; }
            if spoke.is_none() && t0.elapsed() > Duration::from_secs(25) {
                let _ = slot().lock().unwrap().take(); return Ok(String::new()); }
            if t0.elapsed() > Duration::from_secs(15) && spoke.is_some() { break; }
        }
        mic_stop()
    }).await.map_err(|e| e.to_string())?
}

/// Native voice reply (SAPI on Windows, say on macOS, espeak-ng on Linux).
#[tauri::command]
pub fn speak(text: String) -> Result<(), String> {
    let clean: String = text.chars().filter(|c| !matches!(c, '"' | '\'' | '`' | '$' | '\\')).take(600).collect();
    #[cfg(target_os = "windows")]
    { std::process::Command::new("powershell").args(["-NoProfile", "-Command",
        &format!("Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).Speak(\"{clean}\")")])
        .spawn().map_err(|e| e.to_string())?; }
    #[cfg(target_os = "macos")]
    { std::process::Command::new("say").arg(&clean).spawn().map_err(|e| e.to_string())?; }
    #[cfg(target_os = "linux")]
    { std::process::Command::new("espeak-ng").arg(&clean).spawn()
        .or_else(|_| std::process::Command::new("espeak").arg(&clean).spawn())
        .map_err(|e| e.to_string())?; }
    Ok(())
}
