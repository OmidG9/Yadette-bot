import { describe, expect, it } from 'vitest';
import { parseDateSpec, parsePlannerIndex } from '../../src/bot/conversations/planner.flows.js';

describe('planner flow parsing', () => {
  it('parses a date spec with Persian and English type tokens', () => {
    expect(parseDateSpec('wedding | ۱۸ مهر ۱۳۹۰')).toEqual({
      type: 'WEDDING',
      title: null,
      month: 7,
      day: 18,
      year: 1390,
      recurrence: 'YEARLY',
    });

    expect(parseDateSpec('سالگرد | ۵ اردیبهشت')).toEqual({
      type: 'ANNIVERSARY',
      title: null,
      month: 2,
      day: 5,
      year: null,
      recurrence: 'YEARLY',
    });

    expect(parseDateSpec('friendship | ۲۱ آذر | once')).toEqual({
      type: 'FRIENDSHIP',
      title: null,
      month: 9,
      day: 21,
      year: null,
      recurrence: 'NONE',
    });
  });

  it('treats a third part as a label for custom events', () => {
    expect(parseDateSpec('custom | ۲۱ آذر | جشن خانه')).toEqual({
      type: 'CUSTOM',
      title: 'جشن خانه',
      month: 9,
      day: 21,
      year: null,
      recurrence: 'YEARLY',
    });

    // …or as a recurrence keyword, with the label in the fourth part.
    expect(parseDateSpec('custom | ۲۱ آذر ۱۴۰۳ | جشن خانه | yearly')).toEqual({
      type: 'CUSTOM',
      title: 'جشن خانه',
      month: 9,
      day: 21,
      year: 1403,
      recurrence: 'YEARLY',
    });
  });

  it('rejects malformed specs', () => {
    expect(parseDateSpec('wedding')).toBeNull();
    expect(parseDateSpec('secret | ۱۸ مهر')).toBeNull();
    expect(parseDateSpec('wedding | فلان تاریخ')).toBeNull();
    expect(parseDateSpec('custom | ۱۸ مهر')).toBeNull();
    expect(parseDateSpec('wedding | ۱۸ مهر | once | extra | more')).toBeNull();
    // A one-time date without a year parses, but the service rejects it.
    expect(parseDateSpec('anniversary | ۱۸ مهر | once')?.recurrence).toBe('NONE');
  });

  it('parses Persian remove indexes', () => {
    expect(parsePlannerIndex('۲')).toBe(2);
    expect(parsePlannerIndex('2')).toBe(2);
    expect(parsePlannerIndex('۰')).toBeNull();
    expect(parsePlannerIndex('دوم')).toBeNull();
  });
});
