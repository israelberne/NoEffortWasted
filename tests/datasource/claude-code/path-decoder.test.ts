import { decodeProjectPath, encodeProjectPath } from '../../../src/datasource/claude-code/path-decoder';

describe('decodeProjectPath', () => {
  it('decodes Windows path with drive letter', () => {
    expect(decodeProjectPath('E--AIPROJECT--CODE--OfferManager'))
      .toBe('E:\\AIPROJECT\\CODE\\OfferManager');
  });

  it('handles single-segment path', () => {
    expect(decodeProjectPath('C--Users')).toBe('C:\\Users');
  });

  it('handles empty string', () => {
    expect(decodeProjectPath('')).toBe('');
  });

  it('handles path with no separators', () => {
    expect(decodeProjectPath('OfferManager')).toBe('OfferManager');
  });
});

describe('encodeProjectPath', () => {
  it('encodes Windows path with backslashes', () => {
    expect(encodeProjectPath('E:\\AIPROJECT\\CODE\\OfferManager'))
      .toBe('E--AIPROJECT--CODE--OfferManager');
  });

  it('encodes path with forward slashes (colon preserved — known limitation)', () => {
    // encodeProjectPath only replaces :\ not :/ so forward-slash paths keep the colon
    expect(encodeProjectPath('E:/AIPROJECT/CODE/OfferManager'))
      .toBe('E:--AIPROJECT--CODE--OfferManager');
  });

  it('handles empty string', () => {
    expect(encodeProjectPath('')).toBe('');
  });

  it('round-trips encode/decode', () => {
    const original = 'E:\\AIPROJECT\\CODE\\OfferManager';
    const encoded = encodeProjectPath(original);
    expect(decodeProjectPath(encoded)).toBe(original);
  });
});