pub mod input;
pub mod voice;
use std::fs::OpenOptions;
use std::io::Write;
use tauri::{Manager, WindowEvent};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

fn toggle_quick(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("quick") {
        if w.is_visible().unwrap_or(false) {
            let _ = w.hide();
        } else {
            let _ = w.show();
            let _ = w.set_focus();
        }
    }
}

/// Append one audit row to <app-data>/audit.log (JSON lines). Local only.
#[tauri::command]
fn audit_append(app: tauri::AppHandle, event: String, detail: String) -> Result<(), String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let row = serde_json::json!({
        "ts": std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0),
        "event": event, "detail": detail,
    });
    let mut f = OpenOptions::new().create(true).append(true)
        .open(dir.join("audit.log")).map_err(|e| e.to_string())?;
    writeln!(f, "{row}").map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let quick = Shortcut::new(Some(Modifiers::CONTROL), Code::Space);
    let draw = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyD);
    tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, shortcut, event| {
                    if event.state() != ShortcutState::Pressed { return; }
                    if shortcut == &quick { toggle_quick(app); }
                    if shortcut == &draw {
                        if let Some(w) = app.get_webview_window("overlay") {
                            let vis = w.is_visible().unwrap_or(false);
                            if vis { let _ = w.set_ignore_cursor_events(true); let _ = w.hide(); }
                            else { let _ = w.show(); let _ = w.set_ignore_cursor_events(false); let _ = w.set_focus(); }
                        }
                    }
                })
                .build(),
        )
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![audit_append, input::input_move, input::input_click, input::input_scroll, input::input_type, input::input_press, input::open_target, input::input_click_current, input::input_move_center, input::input_drag_current, input::screen_probe, voice::mic_start, voice::mic_stop, voice::mic_level, voice::mic_listen, voice::speak])
        .setup(move |app| {
            // Quick Ask: Ctrl+Space anywhere.
            app.global_shortcut().register(quick)?; let _ = app.global_shortcut().register(draw); if let Some(o)=app.get_webview_window("overlay"){let _=o.set_ignore_cursor_events(true);}
            // Orb sits bottom-right above the taskbar.
            if let Some(orb) = app.get_webview_window("orb") {
                if let Ok(Some(monitor)) = orb.current_monitor() {
                    let size = monitor.size();
                    let scale = monitor.scale_factor();
                    let x = (size.width as f64 / scale) - 120.0;
                    let y = (size.height as f64 / scale) - 170.0;
                    let _ = orb.set_position(tauri::LogicalPosition::new(x, y));
                }
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            // Closing Quick Ask / main hides instead of quitting; orb keeps running.
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() != "orb" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Doivo Desktop");
}
