// Cut the Threads video (HQ marketing/assets/jtbf-four-steps/four-steps.html, 14 Dec post) into four square
// clips and posters, played one after another, for the How it works steps, without its header and caption band.
// Needs playwright-core and ffmpeg-static on NODE_PATH, and a Chromium (CHROMIUM=/path/to/binary):
//   NODE_PATH=<dir>/node_modules CHROMIUM=<chromium> node jtbf/how/render-clips.cjs <path to four-steps.html> jtbf/how
const path = require("path"), fs = require("fs"), os = require("os");
const { execFileSync } = require("child_process");
const { chromium } = require("playwright-core");
const ffmpeg = require("ffmpeg-static");
const [SRC, OUT] = process.argv.slice(2), FPS = 30, SIZE = 600, CROP = { x: 80, y: 510, width: 920, height: 920 };
// [name, start, end, hold (s on last frame), poster time, speed]. Step 3 is the paper plane only, slowed a little.
const CLIPS = [["step-1", 0, 4.4, 0.4, 0.85], ["step-2", 4.9, 7.95, 1.4, 7.95], ["step-3", 7.95, 9.9, 0.5, 9.0, 0.7], ["step-4", 15.0, 19.15, 1.4, 19.0]];
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto("file://" + SRC); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  // Drop the header and caption band, and redraw the objects for the page's cream canvas instead of navy.
  await p.addStyleTag({ content: `
    .k-eyebrow,.k-rule,.k-band,.k-dots,#track{display:none!important}
    .k-stage{background:#fffdf8}
    .k-index,.k-paper{border:1px solid #e6dccb;box-shadow:0 14px 34px rgba(22,24,29,.12)}
    .k-index{border-top:10px solid #b38b45}
    .k-bubble{box-shadow:0 12px 30px rgba(22,24,29,.10)!important}
    .k-rail{background:#e6dccb}
    .k-stop{border-color:#e6dccb;background:#fffdf8}
    .k-stop.on{border-color:#b38b45;background:#b38b45}
    .k-stop-label{color:#69645a}.k-stop-label.on{color:#16181d}
    #plane{filter:drop-shadow(0 10px 16px rgba(22,24,29,.18))}` });
  const clip = CROP;
  for (const [name, a, z, hold, poster, speed = 1] of CLIPS) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "clip-"));
    const n = Math.round((z - a) / speed * FPS), h = Math.round(hold * FPS);
    for (let i = 0; i < n + h; i++) {
      await p.evaluate((t) => seek(t), a + Math.min(i, n) / FPS * speed);
      await p.screenshot({ path: path.join(dir, String(i).padStart(4, "0") + ".png"), clip });
    }
    const dur = (n + h) / FPS;
    execFileSync(ffmpeg, ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(dir, "%04d.png"),
      "-vf", `scale=${SIZE}:${SIZE}:flags=lanczos`,
      "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "24", "-preset", "slow", "-an", "-movflags", "+faststart", path.join(OUT, name + ".mp4")]);
    await p.evaluate((t) => seek(t), poster);
    const png = path.join(dir, "poster.png"); await p.screenshot({ path: png, clip });
    execFileSync(ffmpeg, ["-y", "-loglevel", "error", "-i", png, "-vf", `scale=${SIZE}:${SIZE}:flags=lanczos`, "-q:v", "4", path.join(OUT, name + ".jpg")]);
    fs.rmSync(dir, { recursive: true, force: true });
    console.log(name, dur.toFixed(2) + "s");
  }
  await b.close();
})();
