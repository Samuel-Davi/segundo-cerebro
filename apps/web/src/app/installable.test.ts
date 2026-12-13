// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import manifest from './manifest';

const read = (path: string) => readFileSync(path, 'utf8');

describe('the installed app', () => {
  it('opens in its own window, with every icon it names', () => {
    const { display, icons = [] } = manifest();
    expect(display).toBe('standalone');
    for (const icon of icons) {
      const png = readFileSync(`public${icon.src}`);
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes); // PNG header
    }
  });

  it("uses the notebook's paper wherever CSS variables do not reach", () => {
    const [light, dark] = [...read('src/app/globals.css').matchAll(/--paper: (#\w+);/g)].map(
      (match) => match[1],
    );
    expect(manifest()).toMatchObject({ theme_color: light, background_color: light });
    for (const file of ['public/theme.js', 'src/lib/theme.ts', 'public/offline.html']) {
      expect(read(file)).toContain(light);
      expect(read(file)).toContain(dark);
    }
  });

  it('keeps nothing on the phone but the "no internet" page', () => {
    const worker = read('public/sw.js');
    const kept = /addAll\(\[(.+)\]\)/.exec(worker)?.[1]?.match(/\/[\w.]+/g) ?? [];
    expect(kept).toEqual(['/offline.html', '/theme.js']);
    expect(kept.every((path) => existsSync(`public${path}`))).toBe(true);
    expect(worker).not.toContain('cache.put');
  });
});
