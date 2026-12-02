import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const source = '冰菓_ep.12_限りなく積まれた例のあれ_01m29s-01m37s.m2ts';
const assets = 'public/assets';
const temp = mkdtempSync(join(tmpdir(), 'kanya-'));
const ff = (...args) => execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args]);
const width = 1592;
const height = 956; // First row of the navigation bar in page coordinates.
const stride = width * 3;

function extractFrames(first, last, filter, name) {
  ff('-i', source, '-vf', `select='between(n,${first},${last})',${filter}`,
    '-an', '-fps_mode', 'passthrough', '-start_number', String(first),
    '-c:v', 'rawvideo', '-pix_fmt', 'rgb24', '-f', 'image2', join(temp, name + '-%03d.rgb'));
}

function readFrame(name, number) {
  return readFileSync(join(temp, `${name}-${String(number).padStart(3, '0')}.rgb`));
}

// The emblem touches the film's top edge. Recover the clear sky from the
// preceding frame and continue the sloping edge behind the emblem up to it.
function clearReturnLabel(frame, sky, hasIllustration) {
  for (let y = 0; y < 58; y++) {
    for (let x = 1114; x < 1574; x++) {
      const dst = y * stride + x * 3;
      if (hasIllustration && x < 1260) {
        const sampleX = x + Math.round((58 - y) * 0.64);
        const src = 58 * stride + sampleX * 3;
        frame.copy(frame, dst, src, src + 3);
      } else {
        sky.copy(frame, dst, dst, dst + 3);
      }
    }
  }
}

const encode = ['-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an'];
mkdirSync(assets, {recursive: true});
try {
  const crop = 'crop=1592:1080:164:0';
  // Remove the filmed pointer while it crosses the countdown. The earlier
  // sky frames can be repaired exactly using the same sky at a different time.
  extractFrames(62, 85, crop, 'intro');
  extractFrames(141, 155, crop, 'settled');
  const sky = readFrame('intro', 74);
  const header = Buffer.alloc(stride * height);
  let sequence = 0;
  function saveFrame() {
    writeFileSync(join(temp, `header-${String(++sequence).padStart(3, '0')}.ppm`),
      Buffer.concat([Buffer.from(`P6\n${width} ${height}\n255\n`), header]));
  }

  // Frame 81 is the last view with every letter of KANYA 54 intact.
  // Later shots stretch the numerals as their tops leave the viewport.
  // Follow the gap below the logo so a cut never crosses either numeral.
  function updateLowerArtwork(frame, offset) {
    for (let x = 0; x < width; x++) {
      const belowLogo = x < 972 ? 600 : x < 1030 ? 600 + (x - 972) * 2 : x >= 1220 && x < 1304 ? 692 : 716;
      const start = Math.max(offset, Math.ceil(belowLogo));
      for (let y = start; y < height; y++) {
        const dst = y * stride + x * 3;
        const src = dst - offset * stride;
        header[dst] = frame[src];
        header[dst + 1] = frame[src + 1];
        header[dst + 2] = frame[src + 2];
      }
    }
  }

  // Measured against the paper chain on the left of the page. Freeze rows
  // that scroll out of view and replace every row still visible in the shot.
  const scrollOffsets = [155, 311, 466, 621, 777];
  for (let n = 62; n <= 85; n++) {
    const frame = readFrame('intro', n);
    const offset = n <= 80 ? 0 : scrollOffsets[n - 81];
    if (n <= 75) {
      const clean = n < 69 ? sky : readFrame('intro', 62);
      const x = 1242 - (n - 62) * 9;
      const y = 530 + (n - 62) * 12;
      for (let row = y; row < y + 72; row++) {
        const start = row * stride + x * 3;
        clean.copy(frame, start, start, start + 96 * 3);
      }
    } else if (n <= 81) {
      const clean = readFrame('intro', 82);
      const x = 1102 - (n - 76) * 9;
      const y = 700 + (n - 76) * 11;
      for (let row = y; row < y + 62; row++) {
        const src = (row + offset - 311) * stride + x * 3;
        clean.copy(frame, row * stride + x * 3, src, src + 70 * 3);
      }
    }
    if (n >= 75 && n <= 80) clearReturnLabel(frame, sky, n >= 76);
    if (n <= 81) frame.copy(header, offset * stride, 0, (height - offset) * stride);
    else updateLowerArtwork(frame, offset);
    saveFrame();
  }
  for (let n = 141; n <= 155; n++) {
    updateLowerArtwork(readFrame('settled', n), 336);
    saveFrame();
  }
  ff('-i', join(temp, 'header-001.ppm'), '-vf', 'scale=1194:718',
    '-q:v', '2', `${assets}/festival-start.jpg`);
  ff('-framerate', '24000/1001', '-i', join(temp, 'header-%03d.ppm'),
    '-vf', 'scale=1194:718', ...encode, `${assets}/festival-intro.mp4`);
  ff('-i', join(temp, `header-${String(sequence).padStart(3, '0')}.ppm`),
    '-vf', 'scale=1194:718', '-q:v', '2', `${assets}/festival-header.jpg`);

  const still = (frame, filter, file) => ff('-i', source, '-vf',
    `select='eq(n,${frame})',${filter}`, '-frames:v', '1', `${assets}/${file}`);
  // On frame 24 the sign is at rest, but the arrow covers announcement
  // text. The same paragraph is unobstructed on frame 12.
  ff('-i', source, '-filter_complex', [
    '[0:v]split[rest][earlier]',
    "[rest]select='eq(n,24)',setpts=PTS-STARTPTS[school]",
    "[earlier]select='eq(n,12)',setpts=PTS-STARTPTS,crop=96:88:1398:580[text]",
    '[school][text]overlay=1398:580,scale=1440:-1'
  ].join(';'), '-frames:v', '1', `${assets}/school.jpg`);
  still(24, 'crop=168:168:260:72,scale=64:64', 'crest.png');
  still(92, 'crop=1592:94:164:178', 'festival-nav.png');

  // Keep the filmed decorations. Clear the two text areas with blank paper
  // from the same panel so the welcome copy and update list can be HTML.
  extractFrames(92, 92, crop, 'welcome');
  extractFrames(102, 102, crop, 'updates');
  const welcome = readFrame('welcome', 92);
  const updates = readFrame('updates', 102);
  function clearText(frame, left, right, top, bottom, blankRow) {
    for (let y = top; y < bottom; y++) {
      frame.copy(frame, y * stride + left * 3,
        blankRow * stride + left * 3, blankRow * stride + right * 3);
    }
  }
  clearText(welcome, 368, 1390, 556, 790, 799);
  clearText(updates, 87, 712, 278, 882, 894);
  const joinRow = 796;
  const body = Buffer.concat([
    welcome.subarray(272 * stride, joinRow * stride),
    updates.subarray((joinRow - 691) * stride)
  ]);
  const bodyFile = join(temp, 'body.ppm');
  writeFileSync(bodyFile, Buffer.concat([
    Buffer.from(`P6\n${width} ${body.length / stride}\n255\n`), body
  ]));
  ff('-i', bodyFile, '-q:v', '2', `${assets}/festival-body.jpg`);
  // Frames 29–37 show one outward swing. Rotate a clean copy of the
  // lettering around the pin (230, 30) to cover the filmed hand in each
  // pose. Keep the rest of the shot, including the paper behind the sign.
  const angles = [0, -1, -2.15, -3.4, -4.4, -5.45, -6.15, -6.65, -7];
  const poseAngle = angles.map((angle, i) => `${angle}*eq(n,${i})`).join('+');
  ff('-i', source, '-filter_complex', [
    '[0:v]crop=460:340:1190:230,split[shot][still]',
    "[shot]select='eq(n,24)+between(n,30,37)',setpts=N/FRAME_RATE/TB[swing]",
    "[still]select='eq(n,24)',trim=end_frame=1,setpts=PTS-STARTPTS,loop=8:1:0,setpts=N/FRAME_RATE/TB," +
      'format=rgba,crop=214:94:200:200,pad=460:620:200:480:color=black@0,' +
      `rotate='(${poseAngle})*PI/180':c=none,crop=266:132:192:452[repair]`,
    '[swing][repair]overlay=192:172:shortest=1,split[outward][back]',
    '[back]trim=start_frame=1:end_frame=8,reverse,setpts=PTS-STARTPTS[return]',
    '[outward][return]concat=n=2:v=1:a=0'
  ].join(';'), ...encode, `${assets}/school-sign.mp4`);
} finally {
  rmSync(temp, {recursive: true, force: true});
}
