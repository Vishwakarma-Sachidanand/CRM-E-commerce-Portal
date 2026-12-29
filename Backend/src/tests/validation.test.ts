import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ApiError, parseInput, parseUuid } from '../lib/http.js';

describe('request validation', () => {
  const schema = z.object({
    name: z.string().trim().min(2, 'Name is required'),
    amount: z.number().positive('Amount must be greater than zero'),
  });

  it('returns parsed data for a valid payload', () => {
    expect(parseInput(schema, { name: '  Priya  ', amount: 500 })).toEqual({ name: 'Priya', amount: 500 });
  });

  it('throws a 422 ApiError with the first issue message', () => {
    try {
      parseInput(schema, { name: 'P', amount: 500 });
      throw new Error('expected parseInput to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(422);
      expect((error as ApiError).message).toMatch(/name/i);
    }
  });

  it('validates uuid parameters', () => {
    expect(parseUuid('10000000-0000-4000-8000-000000000001')).toBe('10000000-0000-4000-8000-000000000001');
    expect(() => parseUuid('ST-1049')).toThrowError(/invalid/i);
  });
});
