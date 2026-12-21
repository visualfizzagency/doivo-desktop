//! Real mouse-control demo harness. Runs on a Windows machine (CI runner),
//! drives the actual cursor through the app's own SendInput backend
//! (input::demo -> win::move_to/click/type_text, same code the Tauri
//! commands call), types into a browser text box and clicks Post.
//! Screen size passed as args: mouse_demo <width> <height>

#[cfg(windows)]
fn main() {
    use doivo_desktop_lib::input::demo;
    use std::thread::sleep;
    use std::time::Duration;

    let args: Vec<String> = std::env::args().collect();
    let w: i32 = args.get(1).and_then(|s| s.parse().ok()).unwrap_or(1920);
    let h: i32 = args.get(2).and_then(|s| s.parse().ok()).unwrap_or(1080);
    let px = |fx: f64| (w as f64 * fx) as i32;
    let py = |fy: f64| (h as f64 * fy) as i32;

    // Smooth glide so the cursor movement is visible on video.
    let glide = |x1: i32, y1: i32, x2: i32, y2: i32, ms: u64| {
        let steps = 60;
        for i in 1..=steps {
            let t = i as f64 / steps as f64;
            let e = t * t * (3.0 - 2.0 * t); // smoothstep
            let x = x1 + ((x2 - x1) as f64 * e) as i32;
            let y = y1 + ((y2 - y1) as f64 * e) as i32;
            demo::move_to(x, y).expect("move");
            sleep(Duration::from_millis(ms / steps));
        }
    };

    sleep(Duration::from_millis(1500));
    // Start top-left area, glide to the text box (center, ~42% height).
    demo::move_to(px(0.08), py(0.12)).expect("move");
    sleep(Duration::from_millis(800));
    glide(px(0.08), py(0.12), px(0.50), py(0.405), 2200);
    sleep(Duration::from_millis(600));
    demo::click(px(0.50), py(0.405)).expect("click textarea");
    sleep(Duration::from_millis(900));

    // Type slowly, chunk by chunk, so typing is visible.
    let text = "Hello from Doivo Desktop! আমি নিজে মাউস চালিয়ে ব্রাউজারে এই পোস্টটা লিখলাম। No hands, just the agent.";
    for chunk in text.chars().collect::<Vec<_>>().chunks(4) {
        let s: String = chunk.iter().collect();
        demo::type_text(&s).expect("type");
        sleep(Duration::from_millis(160));
    }
    sleep(Duration::from_millis(1200));

    // Glide down to the Post button (~62% height) and click it.
    glide(px(0.50), py(0.405), px(0.50), py(0.55), 1600);
    sleep(Duration::from_millis(700));
    demo::click(px(0.50), py(0.55)).expect("click post");
    sleep(Duration::from_millis(2500));

    // Move aside + scroll a little to show the posted card.
    glide(px(0.50), py(0.55), px(0.72), py(0.50), 1200);
    demo::scroll(-3).expect("scroll");
    sleep(Duration::from_millis(3000));
    println!("mouse demo done");
}

#[cfg(not(windows))]
fn main() {
    eprintln!("mouse_demo is Windows-only");
}
