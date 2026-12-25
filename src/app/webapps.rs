//! Universal Web Apps (PWA): procedural & PNG-in-ICO icon encoding and
//! native Windows COM (`IShellLinkW` + `IPersistFile`) Desktop & Start Menu shortcuts.

use std::path::Path;

#[cfg(any(target_os = "windows", test))]
fn sanitize_windows_filename(raw: &str) -> String {
    let cleaned: String = raw
        .trim()
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            c if c.is_control() => '_',
            other => other,
        })
        .take(64)
        .collect();
    let trimmed = cleaned.trim().trim_matches('.');
    if trimmed.is_empty() {
        "Fynexo Web App".to_string()
    } else {
        trimmed.to_string()
    }
}

fn render_tinted_webapp_icon_rgba(size: u32, seed: &str) -> Vec<u8> {
    const PALETTE: &[(f32, f32, f32)] = &[
        (99.0, 102.0, 241.0),  // Indigo
        (56.0, 189.0, 248.0),  // Sky
        (52.0, 211.0, 153.0),  // Emerald
        (244.0, 114.0, 182.0), // Pink
        (251.0, 146.0, 60.0),  // Orange
        (167.0, 139.0, 250.0), // Violet
    ];
    let h = crate::util::fnv1a_hash64(seed.as_bytes()) as usize;
    let (ar, ag, ab) = PALETTE[h % PALETTE.len()];

    let mut rgba = vec![0u8; (size * size * 4) as usize];
    let s = size as f32;
    let half = s * 0.5;
    let radius = s * 0.44;
    let corner = s * 0.14;

    for y in 0..size {
        for x in 0..size {
            let px = x as f32 + 0.5 - half;
            let py = y as f32 + 0.5 - half;
            let qx = px.abs() - (radius - corner);
            let qy = py.abs() - (radius - corner);
            let sdf = (qx.max(0.0).hypot(qy.max(0.0)) + qx.max(qy).min(0.0)) - corner;
            let alpha = (0.5 - sdf).clamp(0.0, 1.0);
            if alpha <= 0.0 {
                continue;
            }
            let grad = ((y as f32) / s).clamp(0.0, 1.0);
            let mut r = ar * (1.0 - grad * 0.25);
            let mut g = ag * (1.0 - grad * 0.25);
            let mut b = ab * (1.0 - grad * 0.20);

            let d = (px.abs() + py.abs()) / (s * 0.24);
            if d < 1.0 {
                let inner_a = ((1.0 - d) * 3.5).clamp(0.0, 1.0);
                r = r * (1.0 - inner_a) + 255.0 * inner_a;
                g = g * (1.0 - inner_a) + 255.0 * inner_a;
                b = b * (1.0 - inner_a) + 255.0 * inner_a;
            }

            let idx = ((y * size + x) * 4) as usize;
            rgba[idx] = r.round().clamp(0.0, 255.0) as u8;
            rgba[idx + 1] = g.round().clamp(0.0, 255.0) as u8;
            rgba[idx + 2] = b.round().clamp(0.0, 255.0) as u8;
            rgba[idx + 3] = (alpha * 255.0).round().clamp(0.0, 255.0) as u8;
        }
    }
    rgba
}

/// Build a `tao::window::Icon` for a standalone Web App window.
pub fn build_webapp_window_icon(seed: &str) -> Option<tao::window::Icon> {
    let rgba = render_tinted_webapp_icon_rgba(64, seed);
    tao::window::Icon::from_rgba(rgba, 64, 64).ok()
}

fn encode_rgba_bmp_ico(rgba: &[u8], size: u32) -> Vec<u8> {
    let xor_bytes = (size * size * 4) as usize;
    let and_row_bytes = (((size + 31) / 32) * 4) as usize;
    let and_bytes = and_row_bytes * size as usize;
    let dib_size = 40 + xor_bytes + and_bytes;

    let mut out = Vec::with_capacity(22 + dib_size);
    out.extend_from_slice(&[0, 0, 1, 0, 1, 0]);
    let dim_byte = if size >= 256 { 0u8 } else { size as u8 };
    out.push(dim_byte);
    out.push(dim_byte);
    out.push(0);
    out.push(0);
    out.extend_from_slice(&1u16.to_le_bytes());
    out.extend_from_slice(&32u16.to_le_bytes());
    out.extend_from_slice(&(dib_size as u32).to_le_bytes());
    out.extend_from_slice(&22u32.to_le_bytes());
    out.extend_from_slice(&40u32.to_le_bytes());
    out.extend_from_slice(&(size as i32).to_le_bytes());
    out.extend_from_slice(&((size * 2) as i32).to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes());
    out.extend_from_slice(&32u16.to_le_bytes());
    out.extend_from_slice(&0u32.to_le_bytes());
    out.extend_from_slice(&((xor_bytes + and_bytes) as u32).to_le_bytes());
    out.extend_from_slice(&0i32.to_le_bytes());
    out.extend_from_slice(&0i32.to_le_bytes());
    out.extend_from_slice(&0u32.to_le_bytes());
    out.extend_from_slice(&0u32.to_le_bytes());
    for y in (0..size).rev() {
        for x in 0..size {
            let idx = ((y * size + x) * 4) as usize;
            out.push(rgba[idx + 2]);
            out.push(rgba[idx + 1]);
            out.push(rgba[idx]);
            out.push(rgba[idx + 3]);
        }
    }
    out.resize(out.len() + and_bytes, 0u8);
    out
}

fn encode_png_ico(png_bytes: &[u8]) -> Option<Vec<u8>> {
    if png_bytes.len() < 32 || &png_bytes[..8] != b"\x89PNG\r\n\x1a\n" {
        return None;
    }
    let w = u32::from_be_bytes([png_bytes[16], png_bytes[17], png_bytes[18], png_bytes[19]]);
    let h = u32::from_be_bytes([png_bytes[20], png_bytes[21], png_bytes[22], png_bytes[23]]);
    if w == 0 || h == 0 || w > 256 || h > 256 {
        return None;
    }
    let mut out = Vec::with_capacity(22 + png_bytes.len());
    out.extend_from_slice(&[0, 0, 1, 0, 1, 0]);
    out.push(if w >= 256 { 0 } else { w as u8 });
    out.push(if h >= 256 { 0 } else { h as u8 });
    out.push(0);
    out.push(0);
    out.extend_from_slice(&1u16.to_le_bytes());
    out.extend_from_slice(&32u16.to_le_bytes());
    out.extend_from_slice(&(png_bytes.len() as u32).to_le_bytes());
    out.extend_from_slice(&22u32.to_le_bytes());
    out.extend_from_slice(png_bytes);
    Some(out)
}

fn decode_simple_base64(input: &str) -> Option<Vec<u8>> {
    let raw = input.strip_prefix("data:image/png;base64,").unwrap_or(input);
    let mut out = Vec::with_capacity(raw.len() * 3 / 4);
    let mut buf = 0u32;
    let mut bits = 0u32;
    for b in raw.bytes() {
        let val = match b {
            b'A'..=b'Z' => b - b'A',
            b'a'..=b'z' => b - b'a' + 26,
            b'0'..=b'9' => b - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            b'=' | b'\r' | b'\n' | b' ' => continue,
            _ => return None,
        };
        buf = (buf << 6) | (val as u32);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((buf >> bits) & 0xff) as u8);
        }
    }
    Some(out)
}

/// Writes a `.ico` icon file for an installed Web App (using captured PNG icon if provided,
/// falling back to a crisp procedural 64×64 squircle icon).
pub fn write_webapp_ico(dest_path: &Path, seed: &str, png_b64: Option<&str>) -> std::io::Result<()> {
    if let Some(parent) = dest_path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    if let Some(b64) = png_b64.filter(|s| !s.trim().is_empty() && s.len() <= 512_000) {
        if let Some(png_bytes) = decode_simple_base64(b64) {
            if let Some(ico) = encode_png_ico(&png_bytes) {
                return std::fs::write(dest_path, ico);
            }
        }
    }
    let rgba = render_tinted_webapp_icon_rgba(64, seed);
    let ico = encode_rgba_bmp_ico(&rgba, 64);
    std::fs::write(dest_path, ico)
}

#[cfg(target_os = "windows")]
fn create_windows_lnk(
    lnk_path: &Path,
    exe_path: &Path,
    args: &str,
    description: &str,
    icon_path: &Path,
) -> Result<(), String> {
    use windows::core::{Interface, HSTRING};
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoUninitialize, IPersistFile, CLSCTX_INPROC_SERVER,
        COINIT_APARTMENTTHREADED,
    };
    use windows::Win32::UI::Shell::{IShellLinkW, ShellLink};

    if let Some(parent) = lnk_path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }

    unsafe {
        let hr = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let should_uninit = hr.is_ok();
        let res = (|| -> Result<(), String> {
            let link: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)
                .map_err(|e| format!("CoCreateInstance ShellLink: {}", e))?;
            let exe_str = exe_path.to_string_lossy().to_string();
            link.SetPath(&HSTRING::from(&exe_str))
                .map_err(|e| format!("SetPath: {}", e))?;
            link.SetArguments(&HSTRING::from(args))
                .map_err(|e| format!("SetArguments: {}", e))?;
            link.SetDescription(&HSTRING::from(description))
                .map_err(|e| format!("SetDescription: {}", e))?;
            if let Some(work_dir) = exe_path.parent() {
                let _ = link.SetWorkingDirectory(&HSTRING::from(work_dir.to_string_lossy().as_ref()));
            }
            if icon_path.is_file() {
                let _ = link.SetIconLocation(&HSTRING::from(icon_path.to_string_lossy().as_ref()), 0);
            }
            let persist: IPersistFile = link
                .cast()
                .map_err(|e| format!("Cast IPersistFile: {}", e))?;
            persist
                .Save(&HSTRING::from(lnk_path.to_string_lossy().as_ref()), true)
                .map_err(|e| format!("IPersistFile::Save: {}", e))?;
            Ok(())
        })();
        if should_uninit {
            CoUninitialize();
        }
        res
    }
}

#[cfg(target_os = "windows")]
fn windows_desktop_dir() -> Option<std::path::PathBuf> {
    use windows::Win32::System::Com::CoTaskMemFree;
    use windows::Win32::UI::Shell::{FOLDERID_Desktop, SHGetKnownFolderPath, KF_FLAG_DEFAULT};

    unsafe {
        if let Ok(pwstr) = SHGetKnownFolderPath(&FOLDERID_Desktop, KF_FLAG_DEFAULT, None) {
            let s = pwstr.to_string().ok();
            CoTaskMemFree(Some(pwstr.0 as *const core::ffi::c_void));
            if let Some(p) = s.filter(|v| !v.is_empty()) {
                return Some(std::path::PathBuf::from(p));
            }
        }
    }
    std::env::var("USERPROFILE")
        .ok()
        .map(|home| std::path::PathBuf::from(home).join("Desktop"))
}

/// Creates Windows Desktop and/or Start Menu `.lnk` shortcuts launching `fynexo.exe --app=<id>`.
#[cfg(target_os = "windows")]
pub fn create_webapp_shortcuts(
    app_id: &str,
    app_name: &str,
    icon_path: &Path,
    profile_id: &str,
    desktop: bool,
    start_menu: bool,
) -> (bool, bool) {
    let Ok(exe) = std::env::current_exe() else {
        return (false, false);
    };
    let safe_name = sanitize_windows_filename(app_name);
    let args = if !profile_id.is_empty() && profile_id != "default" {
        format!("--profile {} --app={}", profile_id, app_id)
    } else {
        format!("--app={}", app_id)
    };
    let desc = format!("{} (Fynexo Web App)", app_name);

    let mut made_desktop = false;
    if desktop {
        if let Some(desktop_dir) = windows_desktop_dir() {
            let lnk = desktop_dir.join(format!("{}.lnk", safe_name));
            if create_windows_lnk(&lnk, &exe, &args, &desc, icon_path).is_ok() {
                made_desktop = true;
            }
        }
    }

    let mut made_start = false;
    if start_menu {
        if let Ok(appdata) = std::env::var("APPDATA") {
            let lnk = Path::new(&appdata)
                .join("Microsoft")
                .join("Windows")
                .join("Start Menu")
                .join("Programs")
                .join("Fynexo Apps")
                .join(format!("{}.lnk", safe_name));
            if create_windows_lnk(&lnk, &exe, &args, &desc, icon_path).is_ok() {
                made_start = true;
            }
        }
    }
    (made_desktop, made_start)
}

#[cfg(not(target_os = "windows"))]
pub fn create_webapp_shortcuts(
    _app_id: &str,
    _app_name: &str,
    _icon_path: &Path,
    _profile_id: &str,
    _desktop: bool,
    _start_menu: bool,
) -> (bool, bool) {
    (false, false)
}

/// Removes Desktop/Start Menu `.lnk` shortcuts and `.ico` icon file for an uninstalled Web App.
#[cfg(target_os = "windows")]
pub fn remove_webapp_shortcuts(app_name: &str, icon_path: &str) {
    let safe_name = sanitize_windows_filename(app_name);
    if let Some(desktop_dir) = windows_desktop_dir() {
        let _ = std::fs::remove_file(desktop_dir.join(format!("{}.lnk", safe_name)));
    }
    if let Ok(appdata) = std::env::var("APPDATA") {
        let start_lnk = Path::new(&appdata)
            .join("Microsoft")
            .join("Windows")
            .join("Start Menu")
            .join("Programs")
            .join("Fynexo Apps")
            .join(format!("{}.lnk", safe_name));
        let _ = std::fs::remove_file(start_lnk);
    }
    if !icon_path.is_empty() {
        let _ = std::fs::remove_file(icon_path);
    }
}

#[cfg(not(target_os = "windows"))]
pub fn remove_webapp_shortcuts(_app_name: &str, _icon_path: &str) {}
