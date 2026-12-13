import { describe, it, expect } from 'vitest';
import { sanitizePlainText, sanitizeCsvCell } from '../../src/lib/security/sanitize';

describe('sanitizePlainText', () => {
  it('strips HTML tags and script blocks while preserving clean text', () => {
    const dirty = '  <b>John</b> <script>alert("xss")</script>Doe\u0000\u0007 ';
    expect(sanitizePlainText(dirty)).toBe('John Doe');
  });

  it('keeps normal business punctuation intact', () => {
    const input = 'Save 20% on Q4 plans — "Book a Demo" today!';
    expect(sanitizePlainText(input)).toBe(input);
  });
});

describe('sanitizeCsvCell', () => {
  it('neutralizes spreadsheet formula prefixes', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(sanitizeCsvCell('+1+1')).toBe("'+1+1");
    expect(sanitizeCsvCell('-2*3')).toBe("'-2*3");
    expect(sanitizeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(sanitizeCsvCell('\t=1')).toBe("'\t=1");
  });

  it('quotes cells containing commas, quotes, or newlines without altering safe prefixes', () => {
    expect(sanitizeCsvCell('Acme, "Inc."')).toBe('"Acme, ""Inc."""');
    expect(sanitizeCsvCell('Founder & CEO')).toBe('Founder & CEO');
    expect(sanitizeCsvCell(null)).toBe('');
  });
});
