use std::io::Write;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use serde::{Deserialize, Serialize};
use tauri::{
    image::Image,
    menu::{Menu, MenuItem, Submenu},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager,
};

#[derive(Default, Clone, Copy, Deserialize)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct DisplayInfo {
    pub id: usize,
    pub name: String,
    pub width: u32,
    pub height: u32,
    pub scale_factor: f64,
    pub is_current: bool,
}

pub struct OverlayState {
    pub is_glass_mode: bool,
    pub is_dragging: bool,
    pub toolbar_bounds: Rect,
    pub is_cursor_in_toolbar: bool,
    pub mode_generation: u64,
    pub display_switch_gen: u64,
    pub is_pro_licensed: bool,
    pub license_expires_at: Option<u64>,
}

impl Default for OverlayState {
    fn default() -> Self {
        Self {
            is_glass_mode: true,
            is_dragging: false,
            toolbar_bounds: Rect::default(),
            is_cursor_in_toolbar: false,
            mode_generation: 0,
            display_switch_gen: 0,
            is_pro_licensed: false,
            license_expires_at: None,
        }
    }
}

type SharedOverlayState = Arc<Mutex<OverlayState>>;

#[derive(Serialize, Deserialize)]
struct PersistedLicenseRecord {
    active: bool,
    expires_at_secs: Option<u64>,
    instance_id: Option<String>,
    tag: String,
}

fn compute_license_tag(active: bool, expires_at_secs: Option<u64>, instance_id: Option<&str>) -> String {
    let payload = format!(
        "inkova-entitlement-v1:{}:{}:{}",
        if active { 1 } else { 0 },
        expires_at_secs.unwrap_or(0),
        instance_id.unwrap_or("")
    );
    let mut hash: u64 = 0xcbf29ce484222325;
    for b in payload.as_bytes() {
        hash ^= *b as u64;
        hash = hash.wrapping_mul(0x100000001b3);
    }
    format!("{:016x}", hash)
}

fn is_entitlement_active(s: &OverlayState) -> bool {
    if !s.is_pro_licensed {
        return false;
    }
    if let Some(exp) = s.license_expires_at {
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(u64::MAX);
        if now > exp {
            return false;
        }
    }
    true
}

fn license_file_path(app: &tauri::AppHandle) -> Option<std::path::PathBuf> {
    app.path().app_data_dir().ok().map(|dir| dir.join("license_entitlement.json"))
}

fn load_persisted_license(app: &tauri::AppHandle, state: &SharedOverlayState) {
    let Some(path) = license_file_path(app) else { return; };
    let Ok(raw) = std::fs::read_to_string(path) else { return; };
    let Ok(rec) = serde_json::from_str::<PersistedLicenseRecord>(&raw) else { return; };
    let expected = compute_license_tag(rec.active, rec.expires_at_secs, rec.instance_id.as_deref());
    if rec.tag != expected {
        return;
    }
    if let Ok(mut s) = state.lock() {
        s.is_pro_licensed = rec.active;
        s.license_expires_at = rec.expires_at_secs;
    }
}

#[tauri::command]
fn get_license_entitlement(state: tauri::State<'_, SharedOverlayState>) -> bool {
    state.lock().map(|s| is_entitlement_active(&s)).unwrap_or(false)
}

#[tauri::command]
fn set_license_entitlement(
    state: tauri::State<'_, SharedOverlayState>,
    app: tauri::AppHandle,
    active: bool,
    expires_at_secs: Option<u64>,
    instance_id: Option<String>,
) -> Result<(), String> {
    if let Ok(mut s) = state.lock() {
        s.is_pro_licensed = active;
        s.license_expires_at = expires_at_secs;
    }
    if let Some(path) = license_file_path(&app) {
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        if !active {
            let _ = std::fs::remove_file(&path);
        } else {
            let tag = compute_license_tag(active, expires_at_secs, instance_id.as_deref());
            let rec = PersistedLicenseRecord {
                active,
                expires_at_secs,
                instance_id,
                tag,
            };
            if let Ok(json) = serde_json::to_string(&rec) {
                let _ = std::fs::write(path, json);
            }
        }
    }
    Ok(())
}

#[tauri::command]
async fn save_snapshot_native(
    app: tauri::AppHandle,
    default_filename: String,
    data: Vec<u8>,
) -> Result<bool, String> {
    use tauri_plugin_dialog::DialogExt;

    static SNAPSHOT_IN_PROGRESS: AtomicBool = AtomicBool::new(false);
    if SNAPSHOT_IN_PROGRESS
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("Snapshot save already in progress".to_string());
    }
    struct SnapshotGuard;
    impl Drop for SnapshotGuard {
        fn drop(&mut self) {
            SNAPSHOT_IN_PROGRESS.store(false, Ordering::SeqCst);
        }
    }
    let _snapshot_guard = SnapshotGuard;

    // Bound payload size: between 1 byte and 64 MB
    if data.is_empty() || data.len() > 64 * 1024 * 1024 {
        return Err("Payload size must be between 1 byte and 64 MB".to_string());
    }

    // Validate PNG magic bytes
    if data.len() < 8 || &data[0..8] != b"\x89PNG\r\n\x1a\n" {
        return Err("File content does not match PNG format signature".to_string());
    }

    // Sanitize default_filename to a safe single-segment filename
    let clean_name: String = default_filename
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_' || *c == '.')
        .collect();
    let safe_name = if clean_name.is_empty() || clean_name.starts_with('.') {
        "inkova-snapshot.png".to_string()
    } else if clean_name.to_lowercase().ends_with(".png") {
        clean_name
    } else {
        format!("{}.png", clean_name)
    };

    // Open native OS save dialog in Rust so destination is strictly native-authorized
    let app_clone = app.clone();
    let chosen = tauri::async_runtime::spawn_blocking(move || {
        app_clone
            .dialog()
            .file()
            .set_file_name(&safe_name)
            .add_filter("PNG Image", &["png"])
            .blocking_save_file()
    })
    .await
    .map_err(|e| format!("Save dialog task failed: {}", e))?;

    let file_path = match chosen {
        Some(fp) => fp
            .into_path()
            .map_err(|e| format!("Invalid save destination: {}", e))?,
        None => return Ok(false),
    };

    if let Ok(meta) = std::fs::symlink_metadata(&file_path) {
        if meta.file_type().is_symlink() || meta.is_dir() {
            return Err("Cannot overwrite directories or symlinks".to_string());
        }
    }

    static TEMP_SEQ: AtomicU64 = AtomicU64::new(1);
    let parent_dir = file_path
        .parent()
        .ok_or_else(|| "Invalid save destination: missing parent directory".to_string())?;
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);

    let mut owned_temp: Option<(std::path::PathBuf, std::fs::File)> = None;
    for _ in 0..8 {
        let seq = TEMP_SEQ.fetch_add(1, Ordering::Relaxed);
        let temp_path = parent_dir.join(format!(".inkova-{}-{}-{}.tmp", std::process::id(), stamp, seq));
        match std::fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&temp_path)
        {
            Ok(file) => {
                owned_temp = Some((temp_path, file));
                break;
            }
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(format!("Failed to create temporary snapshot file: {}", e)),
        }
    }

    let (temp_path, mut temp_file) = owned_temp
        .ok_or_else(|| "Failed to allocate unique temporary snapshot file".to_string())?;

    if let Err(e) = temp_file.write_all(&data).and_then(|_| temp_file.sync_all()) {
        drop(temp_file);
        let _ = std::fs::remove_file(&temp_path);
        return Err(format!("Failed to write snapshot file: {}", e));
    }
    drop(temp_file);

    if let Ok(meta) = std::fs::symlink_metadata(&file_path) {
        if meta.file_type().is_symlink() || meta.is_dir() {
            let _ = std::fs::remove_file(&temp_path);
            return Err("Cannot overwrite directories or symlinks".to_string());
        }
    }

    if let Err(e) = std::fs::rename(&temp_path, &file_path) {
        let _ = std::fs::remove_file(&temp_path);
        return Err(format!("Failed to finalize snapshot file: {}", e));
    }
    Ok(true)
}

#[tauri::command]
fn exit_app(app: tauri::AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn restart_app(app: tauri::AppHandle) {
    app.restart();
}

#[tauri::command]
fn get_available_displays(app: tauri::AppHandle) -> Vec<DisplayInfo> {
    let mut list = Vec::new();
    let window = app.get_webview_window("main");
    let current_pos = window.as_ref().and_then(|w| w.outer_position().ok());

    if let Ok(monitors) = app.available_monitors() {
        for (i, m) in monitors.into_iter().enumerate() {
            let m_pos = m.position();
            let is_curr = current_pos
                .map(|cp| cp.x == m_pos.x && cp.y == m_pos.y)
                .unwrap_or(i == 0);
            let name = m.name().cloned().unwrap_or_else(|| format!("Display {}", i + 1));
            let size = m.size();
            list.push(DisplayInfo {
                id: i,
                name,
                width: size.width,
                height: size.height,
                scale_factor: m.scale_factor(),
                is_current: is_curr,
            });
        }
    }
    list
}

#[tauri::command]
async fn switch_display(
    state: tauri::State<'_, SharedOverlayState>,
    app: tauri::AppHandle,
    display_id: usize,
) -> Result<(), String> {
    static DISPLAY_OP_LOCK: OnceLock<Mutex<()>> = OnceLock::new();

    let monitors = app.available_monitors().map_err(|e| e.to_string())?;
    let target_monitor = monitors
        .get(display_id)
        .ok_or_else(|| "Display not found".to_string())?;
    let pos = *target_monitor.position();
    let size = *target_monitor.size();
    let window = app
        .get_webview_window("main")
        .ok_or_else(|| "Window not found".to_string())?;

    let switch_gen = {
        let mut s = state.lock().map_err(|e| e.to_string())?;
        s.display_switch_gen = s.display_switch_gen.wrapping_add(1);
        s.display_switch_gen
    };

    let state_clone = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        let _op_guard = DISPLAY_OP_LOCK
            .get_or_init(|| Mutex::new(()))
            .lock()
            .map_err(|e| e.to_string())?;

        if let Ok(s) = state_clone.lock() {
            if s.display_switch_gen != switch_gen {
                return Ok(());
            }
        }

        // On Windows, moving a fullscreen window across monitors requires disabling fullscreen,
        // positioning precisely, updating the size, and restoring fullscreen.
        window.set_fullscreen(false).map_err(|e| e.to_string())?;
        window.set_position(pos).map_err(|e| e.to_string())?;
        window.set_size(size).map_err(|e| e.to_string())?;

        std::thread::sleep(Duration::from_millis(50));

        if let Ok(s) = state_clone.lock() {
            if s.display_switch_gen != switch_gen {
                return Ok(());
            }
        }

        window.set_position(pos).map_err(|e| e.to_string())?;
        window.set_size(size).map_err(|e| e.to_string())?;
        window.set_fullscreen(true).map_err(|e| e.to_string())?;
        let _ = window.set_focus();
        let _ = window.emit("display-changed", ());
        Ok(())
    })
    .await
    .map_err(|e| format!("Display switch task failed: {}", e))?
}

#[tauri::command]
async fn switch_to_next_display(
    state: tauri::State<'_, SharedOverlayState>,
    app: tauri::AppHandle,
) -> Result<usize, String> {
    let monitors = app.available_monitors().map_err(|e| e.to_string())?;
    if monitors.is_empty() {
        return Ok(0);
    }
    let window = match app.get_webview_window("main") {
        Some(w) => w,
        None => return Err("Window not found".to_string()),
    };
    let current_pos = window.outer_position().unwrap_or(tauri::PhysicalPosition { x: 0, y: 0 });

    let current_idx = monitors.iter().position(|m| {
        let p = m.position();
        let s = m.size();
        current_pos.x >= p.x && current_pos.x < (p.x + s.width as i32)
            && current_pos.y >= p.y && current_pos.y < (p.y + s.height as i32)
    }).unwrap_or(0);

    let next_idx = (current_idx + 1) % monitors.len();
    switch_display(state, app, next_idx).await?;
    Ok(next_idx)
}

#[tauri::command]
fn set_glass_mode(
    state: tauri::State<'_, SharedOverlayState>,
    app: tauri::AppHandle,
    active: bool,
) {
    let mut s = match state.lock() {
        Ok(guard) => guard,
        Err(_) => return,
    };
    s.is_glass_mode = active;
    s.mode_generation = s.mode_generation.wrapping_add(1);
    if !active {
        s.is_cursor_in_toolbar = true;
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.set_ignore_cursor_events(false);
        }
    } else {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.set_ignore_cursor_events(!s.is_cursor_in_toolbar);
        }
    }
}

#[tauri::command]
fn set_toolbar_drag_state(
    state: tauri::State<'_, SharedOverlayState>,
    app: tauri::AppHandle,
    is_dragging: bool,
) {
    if let Ok(mut s) = state.lock() {
        s.is_dragging = is_dragging;
        s.mode_generation = s.mode_generation.wrapping_add(1);
        if is_dragging {
            s.is_cursor_in_toolbar = true;
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_ignore_cursor_events(false);
            }
        }
    }
}

#[tauri::command]
fn set_toolbar_hover(
    state: tauri::State<'_, SharedOverlayState>,
    app: tauri::AppHandle,
    hovered: bool,
) {
    let should_ignore = if let Ok(mut s) = state.lock() {
        if !s.is_glass_mode || s.is_dragging {
            return;
        }
        s.is_cursor_in_toolbar = hovered;
        s.mode_generation = s.mode_generation.wrapping_add(1);
        !hovered
    } else {
        return;
    };
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_ignore_cursor_events(should_ignore);
    }
}

#[tauri::command]
fn update_toolbar_bounds(
    state: tauri::State<'_, SharedOverlayState>,
    bounds: Rect,
) {
    if !bounds.x.is_finite()
        || !bounds.y.is_finite()
        || !bounds.width.is_finite()
        || !bounds.height.is_finite()
        || bounds.width < 0.0
        || bounds.height < 0.0
    {
        return;
    }
    if let Ok(mut s) = state.lock() {
        s.toolbar_bounds = bounds;
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let overlay_state: SharedOverlayState = Arc::new(Mutex::new(OverlayState::default()));
            load_persisted_license(app.handle(), &overlay_state);
            app.manage(overlay_state.clone());

            let toggle_i = MenuItem::with_id(app, "toggle", "Toggle Inkova (Show / Hide)", true, None::<&str>)?;
            let show_i = MenuItem::with_id(app, "show", "Show & Focus", true, None::<&str>)?;
            let hide_i = MenuItem::with_id(app, "hide", "Hide to Tray", true, None::<&str>)?;
            let update_i = MenuItem::with_id(app, "update", "Check for Updates...", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Quit Inkova", true, None::<&str>)?;

            let menu = Menu::new(app)?;
            menu.append(&toggle_i)?;
            menu.append(&show_i)?;
            menu.append(&hide_i)?;

            let available_monitors = app.available_monitors().unwrap_or_default();
            if available_monitors.len() > 1 {
                if let Ok(display_sub) = Submenu::new(app, "🖥️ Switch Display", true) {
                    for (idx, mon) in available_monitors.iter().enumerate() {
                        let name = mon.name().cloned().unwrap_or_else(|| format!("Display {}", idx + 1));
                        let size = mon.size();
                        let label = format!("{}: {}x{}", name, size.width, size.height);
                        if let Ok(item) = MenuItem::with_id(app, format!("disp_{idx}"), label, true, None::<&str>) {
                            let _ = display_sub.append(&item);
                        }
                    }
                    let _ = menu.append(&display_sub);
                }
            }
            menu.append(&update_i)?;
            menu.append(&quit_i)?;

            let icon = app
                .default_window_icon()
                .cloned()
                .or_else(|| Image::from_bytes(include_bytes!("../icons/32x32.png")).ok());

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .show_menu_on_left_click(false);

            if let Some(ref ic) = icon {
                tray_builder = tray_builder.icon(ic.clone());
            }

            let state_for_tray = overlay_state.clone();
            let tray_result = tray_builder
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "quit" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.emit("quit-requested", ());
                            let app_handle = app.clone();
                            std::thread::spawn(move || {
                                std::thread::sleep(std::time::Duration::from_millis(350));
                                app_handle.exit(0);
                            });
                        } else {
                            app.exit(0);
                        }
                    }
                    "toggle" => {
                        if let Some(window) = app.get_webview_window("main") {
                            if window.is_visible().unwrap_or(false) {
                                let _ = window.hide();
                            } else {
                                if let Ok(mut s) = state_for_tray.lock() {
                                    s.is_glass_mode = false;
                                    s.is_cursor_in_toolbar = true;
                                    s.mode_generation = s.mode_generation.wrapping_add(1);
                                }
                                let _ = window.show();
                                let _ = window.set_ignore_cursor_events(false);
                                let _ = window.set_focus();
                                let _ = window.emit("glass-mode-disable", ());
                            }
                        }
                    }
                    "show" => {
                        if let Some(window) = app.get_webview_window("main") {
                            if let Ok(mut s) = state_for_tray.lock() {
                                s.is_glass_mode = false;
                                s.is_cursor_in_toolbar = true;
                                s.mode_generation = s.mode_generation.wrapping_add(1);
                            }
                            let _ = window.show();
                            let _ = window.set_ignore_cursor_events(false);
                            let _ = window.set_focus();
                            let _ = window.emit("glass-mode-disable", ());
                        }
                    }
                    "hide" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.hide();
                        }
                    }
                    "update" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                            let _ = window.emit("check-update-requested", ());
                        }
                    }
                    id if id.starts_with("disp_") => {
                        if let Ok(idx) = id.trim_start_matches("disp_").parse::<usize>() {
                            let app_clone = app.clone();
                            tauri::async_runtime::spawn(async move {
                                let state: tauri::State<SharedOverlayState> = app_clone.state();
                                let _ = switch_display(state, app_clone.clone(), idx).await;
                            });
                        }
                    }
                    _ => {}
                })
                .on_tray_icon_event({
                    let state_for_tray_click = overlay_state.clone();
                    move |tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event {
                            let app = tray.app_handle();
                            if let Some(window) = app.get_webview_window("main") {
                                if window.is_visible().unwrap_or(false) {
                                    let _ = window.hide();
                                } else {
                                    if let Ok(mut s) = state_for_tray_click.lock() {
                                        s.is_glass_mode = false;
                                        s.is_cursor_in_toolbar = true;
                                        s.mode_generation = s.mode_generation.wrapping_add(1);
                                    }
                                    let _ = window.show();
                                    let _ = window.set_ignore_cursor_events(false);
                                    let _ = window.set_focus();
                                    let _ = window.emit("glass-mode-disable", ());
                                }
                            }
                        }
                    }
                })
                .build(app);

            if let Err(e) = tray_result {
                eprintln!("[WARN] System tray creation skipped: {e}");
            }

            // High-precision DPI-aware background cursor tracker:
            // Translates physical screen cursor position relative to the window's physical screen coordinates.
            // Works seamlessly across 100%, 125%, 150%, 200% DPI and multi-monitor setups.
            #[cfg(target_os = "windows")]
            {
                let app_handle = app.handle().clone();
                let state_clone = overlay_state.clone();
                std::thread::spawn(move || {
                    #[repr(C)]
                    struct POINT {
                        x: i32,
                        y: i32,
                    }
                    unsafe extern "system" {
                        fn GetCursorPos(lpPoint: *mut POINT) -> i32;
                        fn GetAsyncKeyState(vKey: i32) -> i16;
                    }

                    loop {
                        std::thread::sleep(Duration::from_millis(25));

                        let (is_glass, is_dragging, bounds, was_in_toolbar, mode_gen) = {
                            let s = match state_clone.lock() {
                                Ok(guard) => guard,
                                Err(_) => break,
                            };
                            (s.is_glass_mode, s.is_dragging, s.toolbar_bounds, s.is_cursor_in_toolbar, s.mode_generation)
                        };

                        if !is_glass {
                            continue;
                        }

                        // While actively dragging, check physical mouse button (VK_LBUTTON = 0x01).
                        // Never drop mouse capture while left mouse button is physically held down.
                        if is_dragging {
                            let is_lbutton_down = unsafe { (GetAsyncKeyState(0x01) as u16 & 0x8000) != 0 };
                            if is_lbutton_down {
                                continue;
                            } else {
                                // Mouse released physically outside window
                                if let Ok(mut s) = state_clone.lock() {
                                    s.is_dragging = false;
                                }
                            }
                        }

                        let window = match app_handle.get_webview_window("main") {
                            Some(w) => w,
                            None => continue,
                        };
                        if !window.is_visible().unwrap_or(false) {
                            continue;
                        }

                        let win_pos = window.outer_position().unwrap_or(tauri::PhysicalPosition { x: 0, y: 0 });

                        let mut pt = POINT { x: 0, y: 0 };
                        if unsafe { GetCursorPos(&mut pt) } == 0 {
                            continue;
                        }

                        // Relative physical cursor inside window
                        let px = (pt.x - win_pos.x) as f64;
                        let py = (pt.y - win_pos.y) as f64;

                        // Generous padding around the toolbar for smooth hover entry
                        let pad = 16.0;
                        let in_toolbar = px >= (bounds.x - pad)
                            && px <= (bounds.x + bounds.width + pad)
                            && py >= (bounds.y - pad)
                            && py <= (bounds.y + bounds.height + pad);

                        if in_toolbar != was_in_toolbar {
                            let apply_ignore = if let Ok(mut s) = state_clone.lock() {
                                if !s.is_glass_mode || s.is_dragging || s.mode_generation != mode_gen {
                                    None
                                } else {
                                    s.is_cursor_in_toolbar = in_toolbar;
                                    Some(!in_toolbar)
                                }
                            } else {
                                None
                            };
                            if let Some(ignore) = apply_ignore {
                                let _ = window.set_ignore_cursor_events(ignore);
                            }
                        }
                    }
                });
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            save_snapshot_native,
            exit_app,
            restart_app,
            set_glass_mode,
            set_toolbar_hover,
            set_toolbar_drag_state,
            update_toolbar_bounds,
            get_license_entitlement,
            set_license_entitlement,
            get_available_displays,
            switch_display,
            switch_to_next_display
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn overlay_state_defaults_are_safe() {
        let s = OverlayState::default();
        assert!(s.is_glass_mode);
        assert!(!s.is_dragging);
        assert!(!s.is_pro_licensed);
        assert!(s.license_expires_at.is_none());
    }

    #[test]
    fn license_tag_is_deterministic_and_tamper_sensitive() {
        let t1 = compute_license_tag(true, Some(2_000_000_000), Some("inst-1"));
        let t2 = compute_license_tag(true, Some(2_000_000_000), Some("inst-1"));
        let t3 = compute_license_tag(true, Some(2_000_000_001), Some("inst-1"));
        let t4 = compute_license_tag(false, Some(2_000_000_000), Some("inst-1"));
        assert_eq!(t1, t2);
        assert_ne!(t1, t3);
        assert_ne!(t1, t4);
    }

    #[test]
    fn entitlement_active_checks_flag_and_expiry() {
        let mut s = OverlayState::default();
        assert!(!is_entitlement_active(&s));

        s.is_pro_licensed = true;
        assert!(is_entitlement_active(&s));

        s.license_expires_at = Some(1);
        assert!(!is_entitlement_active(&s));

        s.license_expires_at = Some(4_102_444_800);
        assert!(is_entitlement_active(&s));
    }
}
