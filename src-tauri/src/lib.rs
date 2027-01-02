use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, RunEvent, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_updater::UpdaterExt;

const APP_PORT: u16 = 47821;
const JWT_CALLBACK_PREFIX: &str = "http://127.0.0.1:47821/__tauri_jwt_callback?jwt=";

struct ServerChild(Mutex<Option<Child>>);

impl ServerChild {
    fn kill(&self) {
        if let Ok(mut guard) = self.0.lock() {
            if let Some(mut child) = guard.take() {
                let _ = child.kill();
                let _ = child.wait();
            }
        }
    }
}

fn post_token_to_backend(jwt: &str) {
    let payload = serde_json::json!({ "jwt": jwt }).to_string();
    if let Ok(mut stream) = TcpStream::connect(("127.0.0.1", APP_PORT)) {
        let req = format!(
            "POST /api/auth/set-token HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            APP_PORT,
            payload.len(),
            payload
        );
        let _ = stream.write_all(req.as_bytes());
        let _ = stream.flush();
    }
}

fn percent_decode(input: &str) -> String {
    let mut out = Vec::with_capacity(input.len());
    let bytes = input.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex, 16) {
                    out.push(val);
                    i += 3;
                    continue;
                }
            }
        } else if bytes[i] == b'+' {
            out.push(b' ');
            i += 1;
            continue;
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}

const LOGIN_CAPTURE_SCRIPT: &str = r#"
(() => {
  if (window.__mlbbJwtHooked) return;
  window.__mlbbJwtHooked = true;
  const JWT_RE = /[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g;
  const tried = new Set();
  let sent = false;

  function isValidJwtPayload(token) {
    try {
      const parts = token.split('.');
      if (parts.length !== 3 || token.length <= 40) return false;
      const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const pad = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
      const payload = JSON.parse(atob(pad));
      if (!payload || typeof payload !== 'object') return false;
      if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) return false;
      return Boolean(payload.roleId || payload.RoleId || payload.ext || payload.Ext || payload.exp);
    } catch {
      return false;
    }
  }

  function trySubmit(raw) {
    if (sent || !raw) return;
    const matches = String(raw).match(JWT_RE);
    if (!matches) return;
    for (const token of matches) {
      if (tried.has(token)) continue;
      tried.add(token);
      if (isValidJwtPayload(token)) {
        sent = true;
        window.location.href = 'http://127.0.0.1:47821/__tauri_jwt_callback?jwt=' + encodeURIComponent(token);
        return;
      }
    }
  }

  function checkHeaders(headers) {
    if (!headers) return;
    try {
      if (typeof headers.get === 'function') {
        for (const k of ['authorization', 'x-token', 'token', 'x_token']) {
          const v = headers.get(k);
          if (v) trySubmit(v);
        }
      } else if (Array.isArray(headers)) {
        for (const [k, v] of headers) {
          if (/^(authorization|x-token|token|x_token)$/i.test(String(k))) trySubmit(v);
        }
      } else if (typeof headers === 'object') {
        for (const k of Object.keys(headers)) {
          if (/^(authorization|x-token|token|x_token)$/i.test(k)) trySubmit(headers[k]);
        }
      }
    } catch {}
  }

  function scanStorage() {
    try {
      if (document.cookie) trySubmit(document.cookie);
      for (const store of [window.localStorage, window.sessionStorage]) {
        if (!store) continue;
        for (let i = 0; i < store.length; i++) {
          trySubmit(store.getItem(store.key(i)));
        }
      }
    } catch {}
  }

  const origFetch = window.fetch;
  if (origFetch) {
    window.fetch = async function(...args) {
      try {
        if (args[0] && typeof args[0] === 'object' && args[0].headers) checkHeaders(args[0].headers);
        if (args[1] && args[1].headers) checkHeaders(args[1].headers);
      } catch {}
      const res = await origFetch.apply(this, args);
      try {
        const clone = res.clone();
        clone.text().then(trySubmit).catch(() => {});
      } catch {}
      return res;
    };
  }

  const origSetHeader = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.setRequestHeader = function(name, value) {
    try {
      if (/^(authorization|x-token|token|x_token)$/i.test(String(name))) trySubmit(value);
    } catch {}
    return origSetHeader.apply(this, arguments);
  };

  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(...args) {
    this.addEventListener('load', () => {
      try { trySubmit(this.responseText); } catch {}
    });
    return origOpen.apply(this, args);
  };

  setInterval(scanStorage, 1200);
})();
"#;

fn open_moonton_window(app: &AppHandle, label: &'static str, visible: bool, auto_close_ms: Option<u64>) {
    if let Some(existing) = app.get_webview_window(label) {
        if visible {
            let _ = existing.unminimize();
            let _ = existing.show();
            let _ = existing.set_focus();
        }
        return;
    }

    let url = match "https://www.mobilelegends.com/".parse() {
        Ok(u) => u,
        Err(_) => return,
    };

    let app_for_nav = app.clone();
    let visible_for_nav = visible;
    let built = WebviewWindowBuilder::new(app, label, WebviewUrl::External(url))
        .title(if visible {
            "Login Akun Moonton — MLBB Tracker"
        } else {
            "Refresh Sesi Moonton"
        })
        .inner_size(1020.0, 740.0)
        .resizable(true)
        .visible(visible)
        .skip_taskbar(!visible)
        .initialization_script(LOGIN_CAPTURE_SCRIPT)
        .on_navigation(move |nav_url| {
            let s = nav_url.as_str();
            if let Some(encoded_jwt) = s.strip_prefix(JWT_CALLBACK_PREFIX) {
                let jwt = percent_decode(encoded_jwt);
                post_token_to_backend(&jwt);
                let handle = app_for_nav.clone();
                let win_label = label.to_string();
                std::thread::spawn(move || {
                    if let Some(win) = handle.get_webview_window(&win_label) {
                        let _ = win.close();
                    }
                    if visible_for_nav {
                        if let Some(main_win) = handle.get_webview_window("main") {
                            let _ = main_win.set_focus();
                        }
                    }
                });
                return false;
            }
            true
        })
        .build();

    if built.is_ok() {
        if let Some(ms) = auto_close_ms {
            let handle = app.clone();
            let close_label = label.to_string();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_millis(ms));
                if let Some(win) = handle.get_webview_window(&close_label) {
                    let _ = win.close();
                }
            });
        }
    }
}

fn start_bridge_server(app: AppHandle) -> Option<u16> {
    let listener = TcpListener::bind(("127.0.0.1", 0)).ok()?;
    let port = listener.local_addr().ok()?.port();
    std::thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let mut s = stream;
            let mut buf = [0u8; 1024];
            let n = s.read(&mut buf).unwrap_or(0);
            let req = String::from_utf8_lossy(&buf[..n]);

            if req.contains("POST /check-update") {
                let handle = app.clone();
                let res_json = tauri::async_runtime::block_on(async move {
                    match handle.updater() {
                        Ok(updater) => match updater.check().await {
                            Ok(Some(update)) => {
                                let ver = update.version.clone();
                                match update.download_and_install(|_, _| {}, || {}).await {
                                    Ok(_) => serde_json::json!({
                                        "ok": true,
                                        "status": "updated",
                                        "version": ver,
                                        "message": format!("Update v{} selesai diunduh & diinstal. Restart aplikasi untuk menerapkan.", ver)
                                    }),
                                    Err(e) => serde_json::json!({
                                        "ok": false,
                                        "status": "error",
                                        "message": format!("Gagal mengunduh update: {}", e)
                                    }),
                                }
                            }
                            Ok(None) => serde_json::json!({
                                "ok": true,
                                "status": "up-to-date",
                                "message": "Aplikasi sudah menggunakan versi terbaru."
                            }),
                            Err(e) => serde_json::json!({
                                "ok": false,
                                "status": "error",
                                "message": format!("Gagal cek update: {}", e)
                            }),
                        },
                        Err(e) => serde_json::json!({
                            "ok": false,
                            "status": "error",
                            "message": format!("Updater tidak aktif: {}", e)
                        }),
                    }
                })
                .to_string();
                let http_res = format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    res_json.len(),
                    res_json
                );
                let _ = s.write_all(http_res.as_bytes());
                let _ = s.flush();
                continue;
            }

            if req.contains("POST /refresh-jwt") {
                let handle = app.clone();
                let _ = app.run_on_main_thread(move || {
                    open_moonton_window(&handle, "moonton-refresh", false, Some(30_000));
                });
                let res_json = r#"{"ok":true,"status":"refresh-started"}"#;
                let http_res = format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    res_json.len(),
                    res_json
                );
                let _ = s.write_all(http_res.as_bytes());
                let _ = s.flush();
                continue;
            }

            let _ = s.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok");
            let _ = s.flush();
            let handle = app.clone();
            let _ = app.run_on_main_thread(move || {
                open_moonton_window(&handle, "moonton-login", true, None);
            });
        }
    });
    Some(port)
}

fn clean_path(p: PathBuf) -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        if let Some(s) = p.to_str() {
            if let Some(stripped) = s.strip_prefix(r"\\?\") {
                return PathBuf::from(stripped);
            }
        }
    }
    p
}

fn resolve_backend_paths(app: &AppHandle) -> (PathBuf, PathBuf, PathBuf) {
    let exe_dir = clean_path(
        std::env::current_exe()
            .ok()
            .and_then(|p| p.parent().map(|d| d.to_path_buf()))
            .unwrap_or_else(|| PathBuf::from(".")),
    );

    // Sidecar node binary sits next to the main executable in Tauri bundles
    let sidecar_name = if cfg!(target_os = "windows") { "node.exe" } else { "node" };
    let sidecar_node = exe_dir.join(sidecar_name);
    let node_bin = if sidecar_node.exists() {
        sidecar_node
    } else {
        PathBuf::from("node")
    };

    let res_root = app.path().resource_dir().ok().map(clean_path);
    let candidates: Vec<PathBuf> = [
        Some(exe_dir.join("_up_")),
        res_root.as_ref().map(|d| d.join("_up_")),
        res_root,
        Some(exe_dir.clone()),
        std::env::current_dir().ok().map(clean_path),
    ]
    .into_iter()
    .flatten()
    .collect();

    let resource_dir = candidates
        .into_iter()
        .find(|d| d.join("server.js").exists())
        .unwrap_or_else(|| exe_dir.clone());

    let data_dir = app
        .path()
        .app_data_dir()
        .map(clean_path)
        .unwrap_or_else(|_| resource_dir.clone());

    (node_bin, resource_dir, data_dir)
}

fn spawn_backend(app: &AppHandle, trigger_port: Option<u16>) -> Option<Child> {
    let (node_bin, resource_dir, data_dir) = resolve_backend_paths(app);
    let server_js = resource_dir.join("server.js");

    let mut cmd = Command::new(node_bin);
    cmd.arg(server_js)
        .current_dir(&resource_dir)
        .stdin(Stdio::piped())
        .env("PORT", APP_PORT.to_string())
        .env("HOST", "127.0.0.1")
        .env("MLBB_DATA_DIR", data_dir);

    if let Some(p) = trigger_port {
        cmd.env("TAURI_BRIDGE_URL", format!("http://127.0.0.1:{}", p));
        cmd.env("TAURI_LOGIN_TRIGGER_URL", format!("http://127.0.0.1:{}/open-login", p));
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    cmd.spawn().ok()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .manage(ServerChild(Mutex::new(None)))
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.unminimize();
                let _ = win.show();
                let _ = win.set_focus();
            }
        }))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let trigger_port = start_bridge_server(app.handle().clone());
            let backend = spawn_backend(app.handle(), trigger_port);
            if let Ok(mut guard) = app.state::<ServerChild>().0.lock() {
                *guard = backend;
            }

            // Wait for local Node server in background so the UI main thread never blocks/hangs
            let nav_handle = app.handle().clone();
            std::thread::spawn(move || {
                let addr: std::net::SocketAddr = ([127, 0, 0, 1], APP_PORT).into();
                for _ in 0..300 {
                    if TcpStream::connect_timeout(&addr, std::time::Duration::from_millis(80)).is_ok() {
                        break;
                    }
                    std::thread::sleep(std::time::Duration::from_millis(50));
                }
                let main_handle = nav_handle.clone();
                let _ = nav_handle.run_on_main_thread(move || {
                    if let Some(win) = main_handle.get_webview_window("main") {
                        let url = format!("http://127.0.0.1:{}", APP_PORT);
                        if let Ok(parsed) = url.parse() {
                            let _ = win.navigate(parsed);
                        }
                    }
                });
            });
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|app_handle, event| match event {
        RunEvent::ExitRequested { .. } | RunEvent::Exit => {
            app_handle.state::<ServerChild>().kill();
        }
        _ => {}
    });
}
