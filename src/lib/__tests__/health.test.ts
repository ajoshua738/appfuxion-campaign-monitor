import { failureRate, healthOf, sortWorstFirst } from '../health';

const c = (name: string, sentCount: number, failedCount: number) => ({
  name,
  sentCount,
  failedCount,
});

describe('failureRate', () => {
  it('is failed over processed', () => {
    expect(failureRate({ sentCount: 75, failedCount: 25 })).toBe(0.25);
  });

  it('is 0 before anything is processed', () => {
    expect(failureRate({ sentCount: 0, failedCount: 0 })).toBe(0);
  });
});

describe('healthOf', () => {
  it.each([
    [0, 'healthy'],
    [14.9, 'healthy'],
    [15, 'atRisk'],
    [20, 'atRisk'],
    [20.1, 'highFailure'],
    [100, 'highFailure'],
  ])('%s%% failed is %s', (pct, expected) => {
    const failedCount = pct * 10;
    expect(healthOf({ sentCount: 1000 - failedCount, failedCount })).toBe(expected);
  });
});

describe('sortWorstFirst', () => {
  it('orders by health, then by failure rate, then by name', () => {
    const sorted = sortWorstFirst([
      c('green b', 97, 3),
      c('amber', 83, 17),
      c('red 21', 79, 21),
      c('green a', 97, 3),
      c('red 30', 70, 30),
    ]);
    expect(sorted.map((x) => x.name)).toEqual(['red 30', 'red 21', 'amber', 'green a', 'green b']);
  });

  it('does not change the input array', () => {
    const input = [c('b', 1, 0), c('a', 0, 1)];
    sortWorstFirst(input);
    expect(input.map((x) => x.name)).toEqual(['b', 'a']);
  });
});
