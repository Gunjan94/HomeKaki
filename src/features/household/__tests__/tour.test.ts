import { HELPER_TOUR, nextStep, prevStep } from '../domain/tour';

describe('helper tour (A6)', () => {
  it('has unique steps with pictures', () => {
    expect(new Set(HELPER_TOUR.map((s) => s.key)).size).toBe(HELPER_TOUR.length);
    expect(HELPER_TOUR.every((s) => s.picture.length > 0)).toBe(true);
  });
  it('navigates within bounds', () => {
    expect(nextStep(0)).toBe(1);
    expect(nextStep(HELPER_TOUR.length - 1)).toBeNull();
    expect(prevStep(0)).toBeNull();
    expect(prevStep(2)).toBe(1);
  });
});
