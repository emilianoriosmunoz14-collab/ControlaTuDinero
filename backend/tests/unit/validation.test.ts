
import { describe, expect, it } from 'vitest';
import {
  parsePositiveId,
  positiveIdSchema,
} from '../../src/utils/validation.js';

describe('Validacion de identificadores', () => {
  it.each([
    [1, 1],
    [25, 25],
    ['1', 1],
    ['25', 25],
    [4294967295, 4294967295],
    ['4294967295', 4294967295],
  ])('acepta %s', (input, expected) => {
    expect(parsePositiveId(input)).toBe(expected);
  });

  it.each([
    0,
    -1,
    1.5,
    true,
    false,
    null,
    undefined,
    '',
    ' ',
    'abc',
    '-1',
    '1.5',
    '1e2',
    '0x10',
    ' 1 ',
    [1],
    {},
    NaN,
    Infinity,
    4294967296,
    '4294967296',
  ])('rechaza el identificador invalido %j', (input) => {
    expect(parsePositiveId(input)).toBeNull();
  });

  it('convierte un identificador string a number', () => {
    const result = positiveIdSchema.safeParse('123');

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data).toBe(123);
    }
  });
});
