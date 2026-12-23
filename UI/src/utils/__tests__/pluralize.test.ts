import { describe, it, expect } from 'vitest';
import { pluralize } from '../pluralize';

describe('pluralize', () => {
  describe('pluralize', () => {
    it('uses the singular form for a count of one', () => {
      expect(pluralize(1, 'report')).toBe('1 report');
    });

    it('uses the plural form for zero', () => {
      expect(pluralize(0, 'report')).toBe('0 reports');
    });

    it('uses the plural form for counts above one', () => {
      expect(pluralize(2, 'report')).toBe('2 reports');
      expect(pluralize(15, 'report')).toBe('15 reports');
    });

    it('uses a custom plural form when given', () => {
      expect(pluralize(1, 'vulnerability', 'vulnerabilities')).toBe('1 vulnerability');
      expect(pluralize(3, 'vulnerability', 'vulnerabilities')).toBe('3 vulnerabilities');
    });
  });
});
