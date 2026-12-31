import { describe, expect, it } from 'vitest';
import { searchParamsToUrl } from './search-params';

describe('searchParamsToUrl', () => {
  it('keeps single and repeated values and skips undefined ones', () => {
    const params = searchParamsToUrl({ q: 'lens', status: ['a', 'b'], page: undefined });
    expect(params.get('q')).toBe('lens');
    expect(params.getAll('status')).toEqual(['a', 'b']);
    expect(params.has('page')).toBe(false);
  });
});
