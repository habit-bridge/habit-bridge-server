import { isValidXrplClassicAddress } from './xrpl-address.util';

describe('isValidXrplClassicAddress', () => {
  it('accepts plausible r-address length', () => {
    expect(
      isValidXrplClassicAddress('rPT1Sjq2YGrBMTttX4GZHjKu9dyfzbpAYe'),
    ).toBe(true);
  });

  it('rejects invalid prefix or charset', () => {
    expect(isValidXrplClassicAddress('xN7n7otQDd6FczFgLdlqtyMV1bA8Ak')).toBe(false);
    expect(isValidXrplClassicAddress('r')).toBe(false);
  });
});
