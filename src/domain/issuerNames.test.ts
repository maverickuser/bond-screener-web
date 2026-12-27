// U-WEB-62: the readable issuer names (decision 0043).
import { describe, expect, it } from 'vitest';
import { ISSUER_NAMES, issuerLabel } from './issuerNames';

describe('U-WEB-62 issuer names', () => {
  it('shows each listed name in its readable form, acronyms kept', () => {
    expect(issuerLabel('NHPC LIMITED')).toBe('NHPC');
    expect(issuerLabel('REC LIMITED')).toBe('REC');
    expect(issuerLabel('IIFL HOME FINANCE LIMITED')).toBe('IIFL Home Finance');
    expect(issuerLabel('L&T FINANCE LIMITED')).toBe('L&T Finance');
    expect(issuerLabel('INDEL MONEY  LIMITED')).toBe('Indel Money');
    expect(issuerLabel('ANS PRIVATE LIMITED')).toBe('ANS Pvt Ltd');
  });

  it('shows an unlisted name as sent', () => {
    expect(issuerLabel('SOME NEW ISSUER LIMITED')).toBe('SOME NEW ISSUER LIMITED');
  });

  it('never gives two issuers one label, nor the name of another issuer', () => {
    const names = ISSUER_NAMES.map(([api]) => api);
    const labels = ISSUER_NAMES.map(([, shown]) => shown.toLowerCase());

    expect(new Set(names).size).toBe(names.length);
    expect(new Set(labels).size).toBe(labels.length);
    for (const [api, shown] of ISSUER_NAMES) {
      expect(
        names.filter((name) => name.toLowerCase() === shown.toLowerCase() && name !== api),
      ).toEqual([]);
    }
  });
});
