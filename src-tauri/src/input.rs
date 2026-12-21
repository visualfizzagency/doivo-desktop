//! Windows mouse/keyboard control via SendInput.
//! Adapted from Mikuda (MIT, Copyright (c) 2026 Ferdous Mikdad) —
//! see NOTICE.md. Every action here is only reachable through the
//! frontend safety gate (ask-first / always-confirm).

#[cfg(windows)]
mod win {
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        INPUT, INPUT_0, INPUT_KEYBOARD, INPUT_MOUSE, KEYBDINPUT, KEYEVENTF_KEYUP,
        KEYEVENTF_UNICODE, MOUSEEVENTF_ABSOLUTE, MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP,
        MOUSEEVENTF_MOVE, MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP, MOUSEEVENTF_VIRTUALDESK,
        MOUSEEVENTF_WHEEL, MOUSEINPUT, SendInput, VK_BACK, VK_CONTROL, VK_DELETE, VK_DOWN,
        VK_END, VK_ESCAPE, VK_HOME, VK_LEFT, VK_MENU, VK_NEXT, VK_PRIOR, VK_RETURN, VK_RIGHT,
        VK_SHIFT, VK_SPACE, VK_TAB, VK_UP,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetSystemMetrics, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN, SM_XVIRTUALSCREEN,
        SM_YVIRTUALSCREEN,
    };

    const MARK: usize = 0x444f4956; // "DOIV" — tags our synthetic input

    fn send(inputs: &[INPUT]) -> Result<(), String> {
        let sent = unsafe {
            SendInput(
                inputs.len() as u32,
                inputs.as_ptr(),
                std::mem::size_of::<INPUT>() as i32,
            )
        };
        if sent as usize == inputs.len() {
            Ok(())
        } else {
            Err(format!("SendInput sent {sent}/{}", inputs.len()))
        }
    }

    fn mouse(dx: i32, dy: i32, data: i32, flags: u32) -> INPUT {
        INPUT {
            r#type: INPUT_MOUSE,
            Anonymous: INPUT_0 {
                mi: MOUSEINPUT {
                    dx,
                    dy,
                    mouseData: data as u32,
                    dwFlags: flags,
                    time: 0,
                    dwExtraInfo: MARK,
                },
            },
        }
    }

    fn key(vk: u16, scan: u16, flags: u32) -> INPUT {
        INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 {
                ki: KEYBDINPUT {
                    wVk: vk,
                    wScan: scan,
                    dwFlags: flags,
                    time: 0,
                    dwExtraInfo: MARK,
                },
            },
        }
    }

    /// Absolute 0..=65535 coordinates across the whole virtual desktop.
    fn absolute(x: i32, y: i32) -> (i32, i32) {
        unsafe {
            let vx = GetSystemMetrics(SM_XVIRTUALSCREEN);
            let vy = GetSystemMetrics(SM_YVIRTUALSCREEN);
            let vw = GetSystemMetrics(SM_CXVIRTUALSCREEN).max(1);
            let vh = GetSystemMetrics(SM_CYVIRTUALSCREEN).max(1);
            (
                ((x - vx) as i64 * 65535 / vw as i64) as i32,
                ((y - vy) as i64 * 65535 / vh as i64) as i32,
            )
        }
    }

    pub fn move_to(x: i32, y: i32) -> Result<(), String> {
        let (ax, ay) = absolute(x, y);
        send(&[mouse(
            ax,
            ay,
            0,
            MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK,
        )])
    }

    pub fn click(x: i32, y: i32, right: bool, double: bool) -> Result<(), String> {
        move_to(x, y)?;
        let (down, up) = if right {
            (MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP)
        } else {
            (MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP)
        };
        let mut seq = vec![mouse(0, 0, 0, down), mouse(0, 0, 0, up)];
        if double {
            seq.push(mouse(0, 0, 0, down));
            seq.push(mouse(0, 0, 0, up));
        }
        send(&seq)
    }

    pub fn click_down()->Result<(),String>{send(&[mouse(0,0,0,MOUSEEVENTF_LEFTDOWN)])}
    pub fn click_up()->Result<(),String>{send(&[mouse(0,0,0,MOUSEEVENTF_LEFTUP)])}
    pub fn scroll(notches: i32) -> Result<(), String> {
        send(&[mouse(0, 0, notches * 120, MOUSEEVENTF_WHEEL)])
    }

    /// Type any Unicode text (Bangla included) via KEYEVENTF_UNICODE.
    pub fn type_text(text: &str) -> Result<(), String> {
        let mut inputs = Vec::new();
        for unit in text.encode_utf16() {
            inputs.push(key(0, unit, KEYEVENTF_UNICODE));
            inputs.push(key(0, unit, KEYEVENTF_UNICODE | KEYEVENTF_KEYUP));
        }
        for chunk in inputs.chunks(256) {
            send(chunk)?;
        }
        Ok(())
    }

    fn vk_for(name: &str) -> Option<u16> {
        Some(match name.to_ascii_lowercase().as_str() {
            "ctrl" | "control" => VK_CONTROL,
            "win" | "meta" | "super" => 0x5B,
            "f5" => 0x74,
            "plus" | "equal" => 0xBB,
            "minus" => 0xBD,
            "alt" => VK_MENU,
            "shift" => VK_SHIFT,
            "enter" | "return" => VK_RETURN,
            "tab" => VK_TAB,
            "space" => VK_SPACE,
            "esc" | "escape" => VK_ESCAPE,
            "backspace" => VK_BACK,
            "delete" | "del" => VK_DELETE,
            "home" => VK_HOME,
            "end" => VK_END,
            "pageup" => VK_PRIOR,
            "pagedown" => VK_NEXT,
            "up" => VK_UP,
            "down" => VK_DOWN,
            "left" => VK_LEFT,
            "right" => VK_RIGHT,
            s if s.len() == 1 => s.chars().next()?.to_ascii_uppercase() as u16,
            _ => return None,
        })
    }

    /// Press a combo like "ctrl+s" or "alt+tab".
    pub fn press(combo: &str) -> Result<(), String> {
        let codes: Vec<u16> = combo
            .split('+')
            .map(|p| vk_for(p.trim()).ok_or_else(|| format!("unknown key: {p}")))
            .collect::<Result<_, _>>()?;
        let mut inputs: Vec<INPUT> = codes.iter().map(|&c| key(c, 0, 0)).collect();
        inputs.extend(codes.iter().rev().map(|&c| key(c, 0, KEYEVENTF_KEYUP)));
        send(&inputs)
    }
}

#[tauri::command]
pub fn input_move(x: i32, y: i32) -> Result<(), String> {
    #[cfg(windows)]
    {
        win::move_to(x, y)
    }
    #[cfg(not(windows))]
    {
        let _ = (x, y);
        Err("input control is Windows-only in this build".into())
    }
}

#[tauri::command]
pub fn input_click(x: i32, y: i32, right: bool, double: bool) -> Result<(), String> {
    #[cfg(windows)]
    {
        win::click(x, y, right, double)
    }
    #[cfg(not(windows))]
    {
        let _ = (x, y, right, double);
        Err("input control is Windows-only in this build".into())
    }
}

#[tauri::command]
pub fn input_scroll(notches: i32) -> Result<(), String> {
    #[cfg(windows)]
    {
        win::scroll(notches)
    }
    #[cfg(not(windows))]
    {
        let _ = notches;
        Err("input control is Windows-only in this build".into())
    }
}

#[tauri::command]
pub fn input_type(text: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        win::type_text(&text)
    }
    #[cfg(not(windows))]
    {
        let _ = text;
        Err("input control is Windows-only in this build".into())
    }
}

#[tauri::command]
pub fn input_press(combo: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        win::press(&combo)
    }
    #[cfg(not(windows))]
    {
        let _ = combo;
        Err("input control is Windows-only in this build".into())
    }
}

#[tauri::command]
pub fn input_click_current(right: bool, double: bool) -> Result<(), String> {
    #[cfg(windows)]
    {
        use windows_sys::Win32::Foundation::POINT;
        use windows_sys::Win32::UI::WindowsAndMessaging::GetCursorPos;
        let mut pt = POINT { x: 0, y: 0 };
        if unsafe { GetCursorPos(&mut pt) } == 0 { return Err("cursor position unknown".into()); }
        win::click(pt.x, pt.y, right, double)
    }
    #[cfg(not(windows))]
    { let _ = (right, double); Err("input control is Windows-only in this build".into()) }
}

#[tauri::command]
pub fn input_move_center() -> Result<(), String> {
    #[cfg(windows)]
    {
        use windows_sys::Win32::UI::WindowsAndMessaging::{GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN};
        let (w, h) = unsafe { (GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN)) };
        win::move_to(w / 2, h / 2)
    }
    #[cfg(not(windows))]
    { Err("input control is Windows-only in this build".into()) }
}

/// Plain (non-Tauri) wrappers over the same SendInput code path, used by
/// the mouse-demo harness (examples/mouse_demo.rs) on a Windows CI runner.
#[cfg(windows)]
pub mod demo {
    pub fn move_to(x: i32, y: i32) -> Result<(), String> { super::win::move_to(x, y) }
    pub fn click(x: i32, y: i32) -> Result<(), String> { super::win::click(x, y, false, false) }
    pub fn type_text(text: &str) -> Result<(), String> { super::win::type_text(text) }
    pub fn click_down()->Result<(),String>{send(&[mouse(0,0,0,MOUSEEVENTF_LEFTDOWN)])}
    pub fn click_up()->Result<(),String>{send(&[mouse(0,0,0,MOUSEEVENTF_LEFTUP)])}
    pub fn scroll(notches: i32) -> Result<(), String> { super::win::scroll(notches) }
}

/// Open an allowlisted app or https URL (voice: "Illustrator kholo",
/// "Facebook kholo"). Allowlist only — no arbitrary shell.
#[tauri::command]
pub fn open_target(target: String) -> Result<(), String> {
    const APPS: &[&str] = &["illustrator", "photoshop", "notepad", "calc", "excel", "winword", "explorer"];
    let t = target.trim().to_lowercase();
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        if t.starts_with("https://") {
            std::process::Command::new("cmd").args(["/C", "start", "", &t])
                .creation_flags(CREATE_NO_WINDOW).spawn().map_err(|e| e.to_string())?;
            return Ok(());
        }
        if APPS.contains(&t.as_str()) {
            // Adobe/Office apps aren't on PATH and `cmd /C start illustrator`
            // fails SILENTLY (spawn succeeds, cmd errors unseen). Resolve the
            // real exe: App Paths registry first, then Program Files scan.
            let exe_name = match t.as_str() {
                "illustrator" => "Illustrator.exe", "photoshop" => "Photoshop.exe",
                "excel" => "EXCEL.EXE", "winword" => "WINWORD.EXE",
                "notepad" => "notepad.exe", "calc" => "calc.exe",
                _ => "explorer.exe",
            };
            if let Some(path) = app_paths_lookup(exe_name).or_else(|| program_files_scan(&t, exe_name)) {
                std::process::Command::new(&path).spawn().map_err(|e| e.to_string())?;
                return Ok(());
            }
            if ["notepad", "calc", "explorer"].contains(&t.as_str()) {
                std::process::Command::new(exe_name).spawn().map_err(|e| e.to_string())?;
                return Ok(());
            }
            return Err(format!("{t} khuje pelam na — app ta install ache kina check korun"));
        }
        Err("not allowed".into())
    }
    #[cfg(not(windows))]
    {
        if t.starts_with("https://") || APPS.contains(&t.as_str()) {
            let opener = if cfg!(target_os = "macos") { "open" } else { "xdg-open" };
            std::process::Command::new(opener).arg(&t).spawn().map_err(|e| e.to_string())?;
            return Ok(());
        }
        Err("not allowed".into())
    }
}

#[cfg(windows)]
fn app_paths_lookup(exe: &str) -> Option<String> {
    use std::os::windows::process::CommandExt;
    for hive in ["HKLM", "HKCU"] {
        let key = format!(r"{hive}\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\{exe}");
        let out = std::process::Command::new("reg").args(["query", &key, "/ve"])
            .creation_flags(0x08000000).output().ok()?;
        let text = String::from_utf8_lossy(&out.stdout);
        for line in text.lines() {
            if let Some(idx) = line.find("REG_SZ") {
                let path = line[idx + 6..].trim().trim_matches('"').to_string();
                if std::path::Path::new(&path).exists() { return Some(path); }
            }
        }
    }
    None
}
#[cfg(windows)]
fn program_files_scan(app: &str, exe: &str) -> Option<String> {
    let roots = [r"C:\Program Files\Adobe", r"C:\Program Files\Microsoft Office"];
    for root in roots {
        if let Ok(entries) = std::fs::read_dir(root) {
            for e in entries.flatten() {
                let name = e.file_name().to_string_lossy().to_lowercase();
                if !name.contains(app) && !name.contains("office") { continue; }
                // Adobe: <ver>/Support Files/Contents/Windows/<exe>; Office: root/<ver>/<exe>
                for cand in [
                    e.path().join("Support Files/Contents/Windows").join(exe),
                    e.path().join(exe),
                ] { if cand.exists() { return Some(cand.to_string_lossy().into_owned()); } }
                if let Ok(sub) = std::fs::read_dir(e.path()) {
                    for se in sub.flatten() {
                        let cand = se.path().join(exe);
                        if cand.exists() { return Some(cand.to_string_lossy().into_owned()); }
                    }
                }
            }
        }
    }
    None
}

#[tauri::command]
pub fn input_drag_current(dx:i32,dy:i32)->Result<(),String>{
 #[cfg(windows)]{use windows_sys::Win32::Foundation::POINT;use windows_sys::Win32::UI::WindowsAndMessaging::GetCursorPos;
  let mut pt=POINT{x:0,y:0};if unsafe{GetCursorPos(&mut pt)}==0{return Err("cursor unknown".into())}
  // down, stepped move (apps need intermediate moves), up
  win::click_down()?;for i in 1..=12{win::move_to(pt.x+dx*i/12,pt.y+dy*i/12)?;std::thread::sleep(std::time::Duration::from_millis(25))}win::click_up()}
 #[cfg(not(windows))]{let _=(dx,dy);Err("Windows only".into())}}
/// Verify-step probe: cursor, foreground title, sampled screen hash.
/// No pixels leave the PC — only a hash for change detection.
#[tauri::command]
pub fn screen_probe()->Result<serde_json::Value,String>{
 #[cfg(windows)]{use windows_sys::Win32::Foundation::POINT;use windows_sys::Win32::Graphics::Gdi::{GetDC,GetPixel,ReleaseDC};use windows_sys::Win32::UI::WindowsAndMessaging::{GetCursorPos,GetForegroundWindow,GetSystemMetrics,GetWindowTextW,SM_CXSCREEN,SM_CYSCREEN};
  let mut pt=POINT{x:0,y:0};unsafe{GetCursorPos(&mut pt)};
  let hwnd=unsafe{GetForegroundWindow()};let mut buf=[0u16;256];let n=unsafe{GetWindowTextW(hwnd,buf.as_mut_ptr(),256)};
  let title=String::from_utf16_lossy(&buf[..n.max(0) as usize]);
  let (w,h)=unsafe{(GetSystemMetrics(SM_CXSCREEN),GetSystemMetrics(SM_CYSCREEN))};
  let dc=unsafe{GetDC(std::ptr::null_mut())};let mut hash:u64=1469598103934665603;
  for gy in 0..18{for gx in 0..32{let c=unsafe{GetPixel(dc,w*gx/32,h*gy/18)};hash^=c as u64;hash=hash.wrapping_mul(1099511628211)}}
  unsafe{ReleaseDC(std::ptr::null_mut(),dc)};
  Ok(serde_json::json!({"cursor":[pt.x,pt.y],"foreground":title,"screen":[w,h],"hash":hash.to_string()}))}
 #[cfg(not(windows))]{Err("Windows only".into())}}
