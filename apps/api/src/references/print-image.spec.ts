import { printTypeOf } from './print-image';

describe('printTypeOf', () => {
  it('knows the type by the bytes', () => {
    expect(printTypeOf(Buffer.from('89504e470d0a1a0a00', 'hex'))).toBe('image/png');
    expect(printTypeOf(Buffer.from('ffd8ffe0', 'hex'))).toBe('image/jpeg');
    expect(printTypeOf(Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1'))).toBe('image/webp');
  });

  it('refuses everything else', () => {
    for (const text of ['', '<svg onload="x">', 'GIF89a', 'RIFF\0\0\0\0WAVE', '<html>'])
      expect(printTypeOf(Buffer.from(text, 'latin1'))).toBeNull();
  });
});
