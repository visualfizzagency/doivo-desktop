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

/// Plain (non-Tauri) wrappers over the same SendInput code path, used by
/// the mouse-demo harness (examples/mouse_demo.rs) on a Windows CI runner.
#[cfg(windows)]
pub mod demo {
    pub fn move_to(x: i32, y: i32) -> Result<(), String> { super::win::move_to(x, y) }
    pub fn click(x: i32, y: i32) -> Result<(), String> { super::win::click(x, y, false, false) }
    pub fn type_text(text: &str) -> Result<(), String> { super::win::type_text(text) }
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
            // Adobe apps aren't on PATH; `start` resolves registered App Paths.
            std::process::Command::new("cmd").args(["/C", "start", "", &t])
                .creation_flags(CREATE_NO_WINDOW).spawn().map_err(|e| e.to_string())?;
            return Ok(());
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
