import { describe, expect, it } from 'vitest';
import { change, dollars, joinNames, parseTyped, tidyTyped } from './format';

describe('typed amounts', () => {
  it.each([
    ['12800', 12_800],
    [' $12,800.50 ', 12_800.5],
    ['.5', 0.5],
    ['-3', -3],
    ['', null],
    ['  ', null],
    ['12k', '12k'],
    ['1e9', '1e9'],
    ['1.2.3', '1.2.3'],
  ])('reads %o as %o', (typed, expected) => {
    expect(parseTyped(typed)).toBe(expected);
  });

  it('adds commas, and leaves what it cannot read', () => {
    expect(tidyTyped('160000')).toBe('160,000');
    expect(tidyTyped('12k')).toBe('12k');
  });
});

describe('amounts on screen', () => {
  it('never rounds a limit up', () => {
    expect(dollars(926_297.86)).toBe('$926,297');
    expect(dollars(-120_000)).toBe('-$120,000');
  });

  it('shows which way a change goes', () => {
    expect([change(25_000), change(-39_000), change(0)]).toEqual(['+$25,000', '-$39,000', 'no change']);
  });

  it('joins lender names', () => {
    expect(joinNames(['A'])).toBe('A');
    expect(joinNames(['A', 'B', 'C'])).toBe('A, B and C');
  });
});
