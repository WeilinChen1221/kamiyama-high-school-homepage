import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

export const project = fileURLToPath(new URL('../', import.meta.url));
export const width = 1920;
export const height = 1080;
export const sources = {
  12: '冰菓_ep.12_限りなく積まれた例のあれ_01m29s-01m37s.m2ts',
  15: '氷菓_ep.15_十文字事件_25m21s-25m26s.m2ts',
};

// Decode in presentation order. Keep just one frame in flight even when
// comparing the entire movie. Number from zero, including non-page shots.
export async function* decode(episode, selected = []) {
  const filter = selected.length ? ['-vf', 'select=' + selected.map(n => 'eq(n\\,' + n + ')').join('+')] : [];
  const child = spawn('ffmpeg', ['-v', 'error', '-i', sources[episode], '-an', ...filter,
    '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    { cwd: project, stdio: ['ignore', 'pipe', 'inherit'] });
  const done = once(child, 'close');
  let i = 0, filled = 0;
  let pixels = Buffer.allocUnsafe(width * height * 3);
  try {
    for await (const chunk of child.stdout) {
      for (let start = 0; start < chunk.length;) {
        const size = chunk.copy(pixels, filled, start);
        start += size;
        filled += size;
        if (filled === pixels.length) {
          yield [selected[i] ?? i, pixels];
          i++;
          filled = 0;
          pixels = Buffer.allocUnsafe(pixels.length);
        }
      }
    }
    const [code] = await done;
    if (code !== 0 || filled || !i || (selected.length && i !== selected.length)) {
      throw new Error('Incomplete decode of ' + sources[episode]);
    }
  } finally {
    child.kill();
  }
}
