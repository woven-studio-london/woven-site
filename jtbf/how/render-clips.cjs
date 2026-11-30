// Cut the Threads video (HQ marketing/assets/jtbf-four-steps/four-steps.html, 14 Dec post) into four square
// looping clips and posters for the How it works steps, without its header and caption band.
// Needs playwright-core and ffmpeg-static on NODE_PATH, and a Chromium (CHROMIUM=/path/to/binary):
//   NODE_PATH=<dir>/node_modules CHROMIUM=<chromium> node jtbf/how/render-clips.cjs <path to four-steps.html> jtbf/how
const path = require("path"), fs = require("fs"), os = require("os");
const { execFileSync } = require("child_process");
const { chromium } = require("playwright-core");
const ffmpeg = require("ffmpeg-static");
const [SRC, OUT] = process.argv.slice(2), FPS = 30, SIZE = 600, CROP = { x: 80, y: 510, width: 920, height: 920 };
// [name, start, end, hold (s on last frame), poster time]
const CLIPS = [["step-1", 0, 4.4, 0.4, 0.85], ["step-2", 4.9, 7.95, 1.4, 7.95], ["step-3", 8.0, 14.6, 0.8, 14.5], ["step-4", 15.0, 19.15, 1.4, 19.0]];
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto("file://" + SRC); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.addStyleTag({ content: ".k-eyebrow,.k-rule,.k-band,.k-dots{display:none!important}" });
  const clip = CROP;
  for (const [name, a, z, hold, poster] of CLIPS) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "clip-"));
    const n = Math.round((z - a) * FPS), h = Math.round(hold * FPS);
    for (let i = 0; i < n + h; i++) {
      await p.evaluate((t) => seek(t), a + Math.min(i, n) / FPS);
      await p.screenshot({ path: path.join(dir, String(i).padStart(4, "0") + ".png"), clip });
    }
    const dur = (n + h) / FPS;
    execFileSync(ffmpeg, ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(dir, "%04d.png"),
      "-vf", `scale=${SIZE}:${SIZE}:flags=lanczos,fade=t=in:st=0:d=0.3:color=0x11192b,fade=t=out:st=${(dur - 0.35).toFixed(2)}:d=0.35:color=0x11192b`,
      "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "24", "-preset", "slow", "-an", "-movflags", "+faststart", path.join(OUT, name + ".mp4")]);
    await p.evaluate((t) => seek(t), poster);
    const png = path.join(dir, "poster.png"); await p.screenshot({ path: png, clip });
    execFileSync(ffmpeg, ["-y", "-loglevel", "error", "-i", png, "-vf", `scale=${SIZE}:${SIZE}:flags=lanczos`, "-q:v", "4", path.join(OUT, name + ".jpg")]);
    fs.rmSync(dir, { recursive: true, force: true });
    console.log(name, dur.toFixed(2) + "s");
  }
  await b.close();
})();
