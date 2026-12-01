use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use std::sync::Mutex;
use tauri::menu::{MenuBuilder, MenuItemBuilder};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager, State, WindowEvent};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

struct ShortcutConfig(Mutex<String>);

#[derive(Serialize, Deserialize)]
pub struct MarkdownFilePayload {
    filename: String,
    content: String,
}

#[tauri::command]
fn read_clipboard_text() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let output = Command::new("powershell")
            .args(["-NoProfile", "-Command", "Get-Clipboard -Raw"])
            .output()
            .map_err(|e| e.to_string())?;
        return Ok(String::from_utf8_lossy(&output.stdout)
            .trim_end_matches("\r\n")
            .to_string());
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(String::new())
    }
}

#[tauri::command]
fn write_clipboard_text(text: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::io::Write;
        use std::process::Stdio;
        let mut child = Command::new("clip")
            .stdin(Stdio::piped())
            .spawn()
            .map_err(|e| e.to_string())?;
        if let Some(stdin) = child.stdin.as_mut() {
            stdin.write_all(text.as_bytes()).map_err(|e| e.to_string())?;
        }
        child.wait().map_err(|e| e.to_string())?;
        return Ok(());
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = text;
        Ok(())
    }
}

fn toggle_spotlight_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("spotlight") {
        let visible = win.is_visible().unwrap_or(false);
        if visible {
            let _ = win.hide();
        } else {
            let _ = win.center();
            let _ = win.show();
            let _ = win.set_focus();
            let _ = app.emit("spotlight://opened", ());
        }
    }
}

#[tauri::command]
fn hide_spotlight(app: AppHandle) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("spotlight") {
        win.hide().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn show_main_window(app: AppHandle) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("spotlight") {
        let _ = win.hide();
    }
    if let Some(win) = app.get_webview_window("main") {
        win.show().map_err(|e| e.to_string())?;
        win.set_focus().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn update_global_shortcut(
    app: AppHandle,
    state: State<'_, ShortcutConfig>,
    shortcut: String,
) -> Result<String, String> {
    let next = shortcut.trim().to_string();
    if next.is_empty() {
        return Err("快捷键不能为空".to_string());
    }

    let mut guard = state.0.lock().map_err(|e| e.to_string())?;
    let prev = guard.clone();

    if !prev.is_empty() && prev != next {
        let _ = app.global_shortcut().unregister(prev.as_str());
    }

    app.global_shortcut()
        .register(next.as_str())
        .map_err(|e| format!("注册快捷键 {next} 失败（可能已被其他软件占用）：{e}"))?;

    *guard = next.clone();
    Ok(next)
}

#[tauri::command]
fn paste_and_hide(app: AppHandle, text: String) -> Result<(), String> {
    write_clipboard_text(text)?;
    if let Some(win) = app.get_webview_window("spotlight") {
        let _ = win.hide();
    }

    #[cfg(target_os = "windows")]
    {
        std::thread::spawn(|| {
            std::thread::sleep(std::time::Duration::from_millis(120));
            let _ = Command::new("powershell")
                .args([
                    "-NoProfile",
                    "-Command",
                    "(New-Object -ComObject WScript.Shell).SendKeys('^v')",
                ])
                .output();
        });
    }

    Ok(())
}

#[tauri::command]
fn load_markdown_vault(vault_path: String) -> Result<Vec<MarkdownFilePayload>, String> {
    let dir = PathBuf::from(&vault_path);
    if !dir.exists() {
        return Ok(Vec::new());
    }
    let mut files = Vec::new();
    let entries = fs::read_dir(&dir).map_err(|e| format!("读取目录失败: {e}"))?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() && path.extension().and_then(|s| s.to_str()) == Some("md") {
            if let (Some(name), Ok(content)) = (
                path.file_name().and_then(|s| s.to_str()),
                fs::read_to_string(&path),
            ) {
                files.push(MarkdownFilePayload {
                    filename: name.to_string(),
                    content,
                });
            }
        }
    }
    Ok(files)
}

#[tauri::command]
fn sync_markdown_vault(
    vault_path: String,
    remote_url: String,
    branch: String,
    auto_commit: bool,
    files: Vec<MarkdownFilePayload>,
) -> Result<String, String> {
    let dir = PathBuf::from(&vault_path);
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建目录: {e}"))?;

    for file in &files {
        let target = dir.join(&file.filename);
        fs::write(&target, &file.content)
            .map_err(|e| format!("写入 {} 失败: {e}", file.filename))?;
    }

    if !auto_commit {
        return Ok(format!("已将 {} 个 Markdown 文件写入 {}", files.len(), vault_path));
    }

    if !dir.join(".git").exists() {
        let _ = Command::new("git").args(["init"]).current_dir(&dir).output();
        if !branch.is_empty() {
            let _ = Command::new("git")
                .args(["checkout", "-b", &branch])
                .current_dir(&dir)
                .output();
        }
    }

    if !remote_url.trim().is_empty() {
        let _ = Command::new("git")
            .args(["remote", "remove", "origin"])
            .current_dir(&dir)
            .output();
        let _ = Command::new("git")
            .args(["remote", "add", "origin", remote_url.trim()])
            .current_dir(&dir)
            .output();
    }

    let _ = Command::new("git")
        .args(["add", "."])
        .current_dir(&dir)
        .output();

    let commit_out = Command::new("git")
        .args(["commit", "-m", "chore: sync AI prompts"])
        .current_dir(&dir)
        .output()
        .map_err(|e| format!("执行 git commit 失败: {e}"))?;

    if !remote_url.trim().is_empty() && !branch.is_empty() {
        let _ = Command::new("git")
            .args(["push", "-u", "origin", &branch])
            .current_dir(&dir)
            .output();
    }

    let commit_msg = String::from_utf8_lossy(&commit_out.stdout);
    Ok(format!(
        "已写入 {} 个 .md 文件到 {}。Git 状态：{}",
        files.len(),
        vault_path,
        if commit_msg.trim().is_empty() {
            "工作区已是最新"
        } else {
            "已自动提交"
        }
    ))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(ShortcutConfig(Mutex::new("Alt+Space".to_string())))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        toggle_spotlight_window(app);
                    }
                })
                .build(),
        )
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            if let Err(err) = app.global_shortcut().register("Alt+Space") {
                log::warn!("Failed to register Alt+Space global shortcut: {err}");
            }

            let open_item = MenuItemBuilder::with_id("open", "打开 AI Prompt 工作台").build(app)?;
            let spotlight_item =
                MenuItemBuilder::with_id("spotlight", "呼出 Spotlight").build(app)?;
            let quit_item = MenuItemBuilder::with_id("quit", "退出").build(app)?;
            let menu = MenuBuilder::new(app)
                .items(&[&open_item, &spotlight_item, &quit_item])
                .build()?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("AI Prompt")
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "open" => {
                        let _ = show_main_window(app.clone());
                    }
                    "spotlight" => {
                        toggle_spotlight_window(app);
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            let _ = tray_builder.build(app);

            if let Some(main_win) = app.get_webview_window("main") {
                let win_clone = main_win.clone();
                main_win.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let _ = win_clone.hide();
                    }
                });
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            read_clipboard_text,
            write_clipboard_text,
            hide_spotlight,
            show_main_window,
            update_global_shortcut,
            paste_and_hide,
            load_markdown_vault,
            sync_markdown_vault,
        ])
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}
