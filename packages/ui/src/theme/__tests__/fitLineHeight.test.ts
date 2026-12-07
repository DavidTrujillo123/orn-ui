import { fitLineHeight } from '../fitLineHeight';

describe('fitLineHeight', () => {
  const base = { fontSize: 12, lineHeight: 16 };

  it('keeps the base ratio for a new fontSize', () => {
    expect(fitLineHeight(base, { fontSize: 24 })).toEqual({ lineHeight: 32 });
  });

  it('reads fontSize from a style array', () => {
    expect(fitLineHeight(base, [{ color: 'red' }, { fontSize: 18 }])).toEqual({ lineHeight: 24 });
  });

  it('does nothing without an override, a new fontSize, or with an explicit lineHeight', () => {
    expect(fitLineHeight(base, undefined)).toBeUndefined();
    expect(fitLineHeight(base, { color: 'red' })).toBeUndefined();
    expect(fitLineHeight(base, { fontSize: 20, lineHeight: 22 })).toBeUndefined();
  });

  it('does nothing when the base has no fixed line', () => {
    expect(fitLineHeight({ fontSize: 12 }, { fontSize: 20 })).toBeUndefined();
  });
});
