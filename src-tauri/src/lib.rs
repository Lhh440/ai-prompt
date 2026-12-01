use arboard::Clipboard;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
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

fn validate_filename(name: &str) -> Result<(), String> {
    if name.is_empty()
        || name.contains("..")
        || name.contains('/')
        || name.contains('\\')
        || !name.ends_with(".md")
    {
        return Err(format!("非法文件名: {name}"));
    }
    Ok(())
}

fn shortcut_config_file(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|d| d.join("shortcut.txt"))
}

fn read_saved_shortcut(app: &AppHandle) -> String {
    if let Some(path) = shortcut_config_file(app) {
        if let Ok(text) = fs::read_to_string(path) {
            let trimmed = text.trim().to_string();
            if !trimmed.is_empty() {
                return trimmed;
            }
        }
    }
    "Alt+Space".to_string()
}

fn persist_shortcut(app: &AppHandle, shortcut: &str) {
    if let Some(path) = shortcut_config_file(app) {
        if let Some(parent) = path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let _ = fs::write(path, shortcut);
    }
}

fn run_git(dir: &Path, args: &[&str]) -> Result<String, String> {
    let mut cmd = Command::new("git");
    cmd.args(args).current_dir(dir);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
    }
    let output = cmd
        .output()
        .map_err(|e| format!("无法执行 git {}: {e}", args.join(" ")))?;
    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
    if !output.status.success() {
        let detail = if !stderr.is_empty() { stderr } else { stdout };
        return Err(format!("git {} 失败: {}", args.join(" "), detail));
    }
    Ok(stdout)
}

#[tauri::command]
fn read_clipboard_text() -> Result<String, String> {
    let mut clipboard = Clipboard::new().map_err(|e| format!("初始化剪贴板失败: {e}"))?;
    match clipboard.get_text() {
        Ok(text) => Ok(text),
        Err(arboard::Error::ContentNotAvailable) => Ok(String::new()),
        Err(e) => Err(format!("读取剪贴板失败: {e}")),
    }
}

#[tauri::command]
fn write_clipboard_text(text: String) -> Result<(), String> {
    let mut clipboard = Clipboard::new().map_err(|e| format!("初始化剪贴板失败: {e}"))?;
    clipboard
        .set_text(text)
        .map_err(|e| format!("写入剪贴板失败: {e}"))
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
fn notify_prompts_changed(app: AppHandle) {
    let _ = app.emit("prompts://changed", ());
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

    if let Err(e) = app.global_shortcut().register(next.as_str()) {
        if !prev.is_empty() && prev != next {
            let _ = app.global_shortcut().register(prev.as_str());
        }
        return Err(format!(
            "注册快捷键 {next} 失败（可能已被其他软件占用）：{e}"
        ));
    }

    *guard = next.clone();
    persist_shortcut(&app, &next);
    Ok(next)
}

#[tauri::command]
fn paste_and_hide(app: AppHandle, text: String, hide_main: Option<bool>) -> Result<(), String> {
    write_clipboard_text(text)?;
    if let Some(win) = app.get_webview_window("spotlight") {
        let _ = win.hide();
    }
    if hide_main.unwrap_or(false) {
        if let Some(win) = app.get_webview_window("main") {
            let _ = win.hide();
        }
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        std::thread::spawn(|| {
            std::thread::sleep(std::time::Duration::from_millis(120));
            let mut cmd = Command::new("powershell");
            cmd.args([
                "-NoProfile",
                "-Command",
                "(New-Object -ComObject WScript.Shell).SendKeys('^v')",
            ])
            .creation_flags(0x08000000); // CREATE_NO_WINDOW
            let _ = cmd.output();
        });
    }

    #[cfg(target_os = "macos")]
    {
        std::thread::spawn(|| {
            std::thread::sleep(std::time::Duration::from_millis(120));
            let _ = Command::new("osascript")
                .args([
                    "-e",
                    "tell application \"System Events\" to keystroke \"v\" using command down",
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
                if content.starts_with("---\n") || content.starts_with("---\r\n") {
                    files.push(MarkdownFilePayload {
                        filename: name.to_string(),
                        content,
                    });
                }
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

    let mut expected_names = HashSet::new();
    for file in &files {
        validate_filename(&file.filename)?;
        expected_names.insert(file.filename.clone());
        let target = dir.join(&file.filename);
        fs::write(&target, &file.content)
            .map_err(|e| format!("写入 {} 失败: {e}", file.filename))?;
    }

    // Remove stale prompt .md files (only files managed with our YAML frontmatter)
    if let Ok(entries) = fs::read_dir(&dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() && path.extension().and_then(|s| s.to_str()) == Some("md") {
                if let Some(name) = path.file_name().and_then(|s| s.to_str()) {
                    if !expected_names.contains(name) {
                        if let Ok(existing) = fs::read_to_string(&path) {
                            if existing.starts_with("---\nid:") || existing.starts_with("---\r\nid:") {
                                let _ = fs::remove_file(&path);
                            }
                        }
                    }
                }
            }
        }
    }

    if !auto_commit {
        return Ok(format!(
            "已将 {} 个 Markdown 文件写入 {}",
            files.len(),
            vault_path
        ));
    }

    if !dir.join(".git").exists() {
        run_git(&dir, &["init"])?;
        if !branch.trim().is_empty() {
            let _ = run_git(&dir, &["checkout", "-b", branch.trim()]);
        }
    }

    if !remote_url.trim().is_empty() {
        let remotes = run_git(&dir, &["remote"])?;
        if remotes.lines().any(|r| r.trim() == "origin") {
            run_git(&dir, &["remote", "set-url", "origin", remote_url.trim()])?;
        } else {
            run_git(&dir, &["remote", "add", "origin", remote_url.trim()])?;
        }
    }

    run_git(&dir, &["add", "--all"])?;
    let status = run_git(&dir, &["status", "--porcelain"])?;
    let commit_note = if status.is_empty() {
        "工作区无新增变更".to_string()
    } else {
        run_git(&dir, &["commit", "-m", "chore: sync AI prompts"])?;
        "已自动提交到本地 Git".to_string()
    };

    if !remote_url.trim().is_empty() && !branch.trim().is_empty() {
        run_git(&dir, &["push", "-u", "origin", branch.trim()])?;
        return Ok(format!(
            "已同步 {} 个 .md 文件到 {}（{}，并已推送至远端 {}）",
            files.len(),
            vault_path,
            commit_note,
            branch.trim()
        ));
    }

    Ok(format!(
        "已写入 {} 个 .md 文件到 {}（{}）",
        files.len(),
        vault_path,
        commit_note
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

            let saved_shortcut = read_saved_shortcut(app.handle());
            if let Ok(mut guard) = app.state::<ShortcutConfig>().0.lock() {
                *guard = saved_shortcut.clone();
            }
            if let Err(err) = app.global_shortcut().register(saved_shortcut.as_str()) {
                log::warn!("Failed to register global shortcut {saved_shortcut}: {err}");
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
            notify_prompts_changed,
            update_global_shortcut,
            paste_and_hide,
            load_markdown_vault,
            sync_markdown_vault,
        ])
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}

#[cfg(test)]
mod tests {
    use super::validate_filename;

    #[test]
    fn rejects_path_traversal_and_non_md() {
        assert!(validate_filename("../evil.md").is_err());
        assert!(validate_filename("sub/file.md").is_err());
        assert!(validate_filename("sub\\file.md").is_err());
        assert!(validate_filename("notes.txt").is_err());
        assert!(validate_filename("").is_err());
        assert!(validate_filename("code-refactor--abc123.md").is_ok());
    }
}
