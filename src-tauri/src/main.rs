#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde_json::{json, Value};
use std::{
    io::{BufRead, BufReader, Write},
    process::{ChildStdin, Command, Stdio},
    sync::Mutex,
};
use tauri::{Emitter, Manager};
use tauri_plugin_dialog::DialogExt;

struct Engine(Mutex<ChildStdin>);

#[tauri::command]
fn request(message: Value, state: tauri::State<'_, Engine>) -> Result<(), String> {
    let mut pipe = state.0.lock().map_err(|_| "Engine unavailable")?;
    writeln!(pipe, "{message}").map_err(|_| "Engine stopped. Restart Epictetus.".into())
}

#[tauri::command]
async fn export_theme(app: tauri::AppHandle, text: String) -> Result<(), String> {
    let file = app
        .dialog()
        .file()
        .add_filter("Theme", &["json"])
        .set_file_name("epictetus.json")
        .blocking_save_file();
    if let Some(file) = file {
        let path = file.into_path().map_err(|e| e.to_string())?;
        if path.extension().and_then(|s| s.to_str()) != Some("json") {
            return Err("Choose a .json file".into());
        }
        std::fs::write(path, text).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let root = if cfg!(debug_assertions) {
                std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            } else {
                app.path().resource_dir()?
            };
            let exe = root.join("engine").join(if cfg!(windows) {
                "engine.exe"
            } else {
                "engine"
            });
            let mut cmd = Command::new(exe);
            #[cfg(windows)]
            {
                use std::os::windows::process::CommandExt;
                cmd.creation_flags(0x08000000);
            }
            let mut child = cmd
                .arg(app.path().app_data_dir()?)
                .stdin(Stdio::piped())
                .stdout(Stdio::piped())
                .spawn()?;
            let reader = BufReader::new(child.stdout.take().unwrap());
            app.manage(Engine(Mutex::new(child.stdin.take().unwrap())));
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                for line in reader.lines().map_while(Result::ok) {
                    if let Ok(value) = serde_json::from_str::<Value>(&line) {
                        let _ = handle.emit("backend", value);
                    }
                }
                let _ = child.wait();
                let _ = handle.emit(
                    "backend",
                    json!({"event":"error","data":{
                        "op":"engine","message":"Local engine exited. Restart Epictetus."
                    }}),
                );
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![request, export_theme])
        .run(tauri::generate_context!())
        .expect("Unable to launch Epictetus");
}
