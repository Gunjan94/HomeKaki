import { formatPhone, normalizePhone, telUrl } from '../domain/phone';

describe('phone', () => {
  it('normalizes spaces, dashes and brackets', () => {
    expect(normalizePhone('1800 339 5505')).toBe('18003395505');
    expect(normalizePhone('+65 (9123)-4567')).toBe('+6591234567');
  });

  it('builds a tel: url', () => {
    expect(telUrl('999')).toBe('tel:999');
    expect(telUrl('+65 9787 3122')).toBe('tel:+6597873122');
  });

  it('formats Singapore numbers for reading', () => {
    expect(formatPhone('+6591234567')).toBe('+65 9123 4567');
    expect(formatPhone('67377422')).toBe('6737 7422');
    expect(formatPhone('18003395505')).toBe('1800 339 5505');
    expect(formatPhone('1767')).toBe('1767');
    expect(formatPhone('+44 20 7946 0000')).toBe('+442079460000');
  });
});
