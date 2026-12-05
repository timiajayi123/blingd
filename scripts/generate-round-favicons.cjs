const sharp = require('sharp');
const path = require('node:path');

// Keep the original wordmark untouched; build all browser icons from it.
async function main() {
  const root = path.resolve(__dirname, '..');
  const size = 512;
  const inset = 76;
  const wordmark = await sharp(path.join(root, 'public/blingd-logo.png'))
    .trim({ background: '#000000', threshold: 20 })
    .resize(size - inset * 2, size - inset * 2, { fit: 'contain', background: '#000000' })
    .png().toBuffer();
  const circle = Buffer.from(`<svg width="512" height="512"><circle cx="256" cy="256" r="252" fill="black"/></svg>`);
  const icon = await sharp({ create: { width: size, height: size, channels: 4, background: '#000000' } })
    .composite([{ input: wordmark, left: inset, top: inset }, { input: circle, blend: 'dest-in' }])
    .png().toBuffer();
  for (const [file, width] of [
    ['public/favicon-48.png', 48], ['public/favicon-192.png', 192],
    ['public/blingd-icon.png', 512], ['app/icon.png', 192], ['app/apple-icon.png', 180],
  ]) {
    await sharp(icon).resize(width, width).png().toFile(path.join(root, file));
    console.log(`Generated ${file} (${width}px)`);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
