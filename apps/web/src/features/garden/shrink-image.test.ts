import { shrinkImage, targetSize } from './shrink-image';

describe('targetSize', () => {
  it('keeps what already fits', () => {
    expect(targetSize(1080, 2400)).toEqual({ width: 1080, height: 2400 });
  });

  it('keeps a long screenshot readable', () => {
    const { width, height } = targetSize(1080, 12000);
    expect(width).toBe(1080);
    expect(height).toBe(12000);
  });

  it('brings a photo down, keeping its shape', () => {
    const { width, height } = targetSize(8000, 6000);
    expect(height).toBe(2000);
    expect(width).toBe(2666);
  });

  it('never passes the area a phone can draw', () => {
    const { width, height } = targetSize(2000, 40000);
    expect(width * height).toBeLessThanOrEqual(16_000_000);
  });
});

describe('shrinkImage', () => {
  it('sends a small image exactly as it came', async () => {
    const file = new File(['x'], 'tela.png', { type: 'image/png' });
    expect(await shrinkImage(file)).toBe(file);
  });
});
