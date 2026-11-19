import { encodeQr, formatBits, rsRemainder, utf8Bytes } from '../domain/qr';

const finderAt = (m: readonly (readonly boolean[])[], r: number, c: number) => {
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 7; x++) {
      const ring = Math.max(Math.abs(y - 3), Math.abs(x - 3));
      expect(m[r + y][c + x]).toBe(ring !== 2);
    }
  }
};

describe('QR encoder (byte mode, ECC L, versions 1-5)', () => {
  it('computes Reed-Solomon EC codewords (ISO 18004 HELLO WORLD 1-M example)', () => {
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    expect(rsRemainder(data, 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  it('builds the standard format string for ECC L', () => {
    expect(formatBits(0).toString(2).padStart(15, '0')).toBe('111011111000100');
    expect(formatBits(4).toString(2).padStart(15, '0')).toBe('110011000101111');
  });

  it('encodes UTF-8', () => {
    expect(utf8Bytes('A')).toEqual([65]);
    expect(utf8Bytes('é')).toEqual([0xc3, 0xa9]);
    expect(utf8Bytes('家')).toEqual([0xe5, 0xae, 0xb6]);
    expect(utf8Bytes('😀')).toEqual([0xf0, 0x9f, 0x98, 0x80]);
  });

  it('picks the smallest version that fits', () => {
    expect(encodeQr('HK').size).toBe(21);
    expect(encodeQr('homekaki://household/join?code=ABCD2345').size).toBe(29);
    expect(encodeQr('x'.repeat(100)).size).toBe(37);
  });

  it('draws finder patterns, timing patterns and the dark module', () => {
    const { modules, size } = encodeQr('homekaki://household/join?code=ABCD2345');
    finderAt(modules, 0, 0);
    finderAt(modules, 0, size - 7);
    finderAt(modules, size - 7, 0);
    for (let i = 8; i < size - 8; i++) {
      expect(modules[6][i]).toBe(i % 2 === 0);
      expect(modules[i][6]).toBe(i % 2 === 0);
    }
    expect(modules[size - 8][8]).toBe(true);
  });

  it('writes both copies of the format information consistently', () => {
    const { modules, size, mask } = encodeQr('HELLO');
    const bits = formatBits(mask);
    const bit = (i: number) => ((bits >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) expect(modules[i][8]).toBe(bit(i));
    for (let i = 0; i < 8; i++) expect(modules[8][size - 1 - i]).toBe(bit(i));
    for (let i = 8; i < 15; i++) expect(modules[size - 15 + i][8]).toBe(bit(i));
  });

  it('is deterministic and rejects payloads that are too long', () => {
    expect(encodeQr('same')).toEqual(encodeQr('same'));
    expect(() => encodeQr('x'.repeat(200))).toThrow(/too long/);
  });
});
