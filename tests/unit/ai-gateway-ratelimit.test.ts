import { describe, it, expect, vi, beforeEach } from 'vitest';
import { 
  AIRateLimitError, 
  parseAIRetryDelay, 
  isAIRateLimitError, 
  AIGateway 
} from '../../src/lib/ai/ai-gateway';

describe('AI Gateway Rate Limiting & 429 Sanitization', () => {
  describe('Helper Functions', () => {
    it('parses retry delay from Gemini error payload', () => {
      const geminiError = `[GoogleGenerativeAI Error]: Error fetching from https://generativelanguage.googleapis.com/...: [429 ] You exceeded your current quota. Please retry in 34.46s. [{"retryDelay":"34s"}]`;
      const delay = parseAIRetryDelay(geminiError);
      expect(delay).toBe(34);
    });

    it('parses fractional retry delay from rate limit text', () => {
      const genericMsg = 'Rate limited. Please retry in 12.5s';
      const delay = parseAIRetryDelay(genericMsg);
      expect(delay).toBe(12.5);
    });

    it('returns undefined when no retry delay is indicated', () => {
      const err = new Error('429 Too Many Requests');
      expect(parseAIRetryDelay(err)).toBeUndefined();
    });

    it('correctly identifies rate limit and quota errors', () => {
      expect(isAIRateLimitError(new Error('429 Too Many Requests'))).toBe(true);
      expect(isAIRateLimitError(new Error('Quota exceeded for metric'))).toBe(true);
      expect(isAIRateLimitError(new Error('RESOURCE_EXHAUSTED: Daily limit reached'))).toBe(true);
      expect(isAIRateLimitError(new Error('rate_limit_error'))).toBe(true);
      expect(isAIRateLimitError(new Error('SyntaxError: Unexpected token'))).toBe(false);
    });
  });

  describe('AIRateLimitError Sanitization', () => {
    it('formats clean error message for Google Gemini without exposing sensitive URLs or credentials', () => {
      const err = new AIRateLimitError('gemini', 34);
      expect(err.message).toBe('Google Gemini API rate limit exceeded (HTTP 429: Quota exceeded). Please retry in 34s.');
      expect(err.provider).toBe('gemini');
      expect(err.retryAfter).toBe(34);
      expect(err.message).not.toContain('generativelanguage.googleapis.com');
      expect(err.message).not.toContain('API_KEY');
      expect(err.message).not.toContain('key=');
    });

    it('formats clean error message for Anthropic Claude', () => {
      const err = new AIRateLimitError('claude', undefined);
      expect(err.message).toBe('Anthropic Claude API rate limit exceeded (HTTP 429: Quota exceeded). Please try again later.');
      expect(err.provider).toBe('claude');
      expect(err.retryAfter).toBeUndefined();
    });
  });

  describe('AIGateway Execution & 429 Fast-Fail', () => {
    it('throws AIRateLimitError identifying Google Gemini when Gemini quota is exhausted', async () => {
      const gateway = new AIGateway();
      
      // Mock Gemini generative model to return 429 quota error
      const mockGetGenerativeModel = vi.fn().mockReturnValue({
        generateContent: vi.fn().mockRejectedValue(new Error(
          '[GoogleGenerativeAI Error]: Error fetching from https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent: [429 ] You exceeded your current quota, please check your plan and billing details. [{"retryDelay":"30s"}]'
        ))
      });

      // @ts-expect-error Mock internal gemini instance
      gateway['gemini'] = { getGenerativeModel: mockGetGenerativeModel };

      await expect(gateway.generate('test prompt', {
        feature: 'landing-page-match',
        organizationId: '550e8400-e29b-41d4-a716-446655440000',
        maxRetries: 1
      })).rejects.toThrow(AIRateLimitError);

      try {
        await gateway.generate('test prompt', {
          feature: 'landing-page-match',
          organizationId: '550e8400-e29b-41d4-a716-446655440000',
          maxRetries: 1
        });
      } catch (err: unknown) {
        expect(err).toBeInstanceOf(AIRateLimitError);
        const rateLimitErr = err as AIRateLimitError;
        expect(rateLimitErr.provider).toBe('gemini');
        expect(rateLimitErr.retryAfter).toBe(30);
        expect(rateLimitErr.message).toContain('Google Gemini');
        expect(rateLimitErr.message).not.toContain('https://generativelanguage.googleapis.com');
      }
    });
  });
});
