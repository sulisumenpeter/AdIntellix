import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';

vi.mock('bullmq', () => ({
  Worker: class {
    constructor(queueName: string, processFn: unknown) {
      (this as {processFn?: unknown}).processFn = processFn;
    }
    on() {}
    close() { return Promise.resolve(); }
  },
  Queue: class {
    add = vi.fn().mockResolvedValue({ id: 'job-123' });
    close = vi.fn().mockResolvedValue(undefined);
  },
  QueueEvents: class {
    on() {}
    close() { return Promise.resolve(); }
  }
}));

import { landingPageMatchWorker, LandingPageMatchJobSchema } from '../../src/lib/queue/landing-page-match-worker';
import { safeFetch, CrawlerRateLimitError } from '../../src/lib/crawling/fetcher';
import { aiGateway, AIRateLimitError } from '../../src/lib/ai/ai-gateway';

const mockSingle = vi.fn();
const mockEq = vi.fn();
const mockSelect = vi.fn();
const mockInsert = vi.fn();

vi.mock('../../src/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === 'advertisements') {
        return {
          select: mockSelect.mockReturnThis(),
          eq: mockEq.mockReturnThis(),
          single: mockSingle
        };
      }
      if (table === 'ad_to_landing_page_matches') {
        return {
          insert: mockInsert.mockReturnThis(),
          select: mockSelect.mockReturnThis(),
          single: mockSingle
        };
      }
      return {};
    }
  })
}));

vi.mock('../../src/lib/ai/ai-gateway', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/lib/ai/ai-gateway')>();
  return {
    ...actual,
    aiGateway: {
      generate: vi.fn().mockResolvedValue({
        content: {
          overall_score: 85,
          hook_alignment: 90,
          offer_alignment: 80,
          cta_alignment: 100,
          messaging_alignment: 80,
          mismatches: ['Missing explicit warranty'],
          supporting_evidence: 'Matches well',
          recommendations: ['Add warranty info']
        }
      })
    }
  };
});

vi.mock('../../src/lib/crawling/fetcher', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/lib/crawling/fetcher')>();
  return {
    ...actual,
    safeFetch: vi.fn().mockResolvedValue({
      url: 'https://example.com/landing',
      content: 'Landing page content with offer and hook',
      headers: {}
    })
  };
});

describe('Landing Page Match Worker Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    await landingPageMatchWorker.close();
  });

  it('should validate and parse complete job schema correctly', () => {
    const validData = {
      organizationId: '550e8400-e29b-41d4-a716-446655440000',
      projectId: '550e8400-e29b-41d4-a716-446655440001',
      advertisementId: '550e8400-e29b-41d4-a716-446655440002',
      destinationUrl: 'https://example.com/landing'
    };
    const result = LandingPageMatchJobSchema.safeParse(validData);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.projectId).toBe(validData.projectId);
      expect(result.data.destinationUrl).toBe(validData.destinationUrl);
    }
  });

  it('should reject invalid job schemas', () => {
    // Missing destinationUrl
    const missingUrl = {
      organizationId: '550e8400-e29b-41d4-a716-446655440000',
      projectId: '550e8400-e29b-41d4-a716-446655440001',
      advertisementId: '550e8400-e29b-41d4-a716-446655440002'
    };
    expect(LandingPageMatchJobSchema.safeParse(missingUrl).success).toBe(false);

    // Invalid URL format
    const invalidUrl = {
      ...missingUrl,
      destinationUrl: 'not-a-valid-url'
    };
    expect(LandingPageMatchJobSchema.safeParse(invalidUrl).success).toBe(false);
  });

  it('should process landing page match successfully and persist all fields', async () => {
    const jobData = {
      organizationId: '550e8400-e29b-41d4-a716-446655440000',
      projectId: '550e8400-e29b-41d4-a716-446655440001',
      advertisementId: '550e8400-e29b-41d4-a716-446655440002',
      destinationUrl: 'https://example.com/landing'
    };

    // ad single
    mockSingle.mockResolvedValueOnce({
      data: {
        id: '550e8400-e29b-41d4-a716-446655440002',
        advertisement_analyses: [{
          hook: 'Buy now',
          offer: '20% off',
          cta: 'Click here',
          messaging_theme: 'Discount'
        }]
      },
      error: null
    });

    // match insert single
    mockSingle.mockResolvedValueOnce({
      data: { id: 'match-1', overall_score: 85 },
      error: null
    });

    const worker = landingPageMatchWorker as unknown as { processFn: (job: { id: string, data: typeof jobData }) => Promise<{status: string, data: Record<string, unknown>}> };
    const result = await worker.processFn({ id: 'job-1', data: jobData });
    
    expect(result.status).toBe('success');
    expect(result.data.overall_score).toBe(85);
    expect(safeFetch).toHaveBeenCalledWith('https://example.com/landing');
    expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({
      destination_url: 'https://example.com/landing',
      project_id: '550e8400-e29b-41d4-a716-446655440001',
      advertisement_id: '550e8400-e29b-41d4-a716-446655440002',
      organization_id: '550e8400-e29b-41d4-a716-446655440000',
      overall_score: 85
    }));
  });

  it('should fall back to ad creative text when advertisement_analyses record is absent', async () => {
    const jobData = {
      organizationId: '550e8400-e29b-41d4-a716-446655440000',
      projectId: '550e8400-e29b-41d4-a716-446655440001',
      advertisementId: '550e8400-e29b-41d4-a716-446655440002',
      destinationUrl: 'https://example.com/promo'
    };

    // ad with no pre-computed analysis, but with headline and ad_text
    mockSingle.mockResolvedValueOnce({
      data: {
        id: '550e8400-e29b-41d4-a716-446655440002',
        headline: 'Exclusive Spring Sale',
        ad_text: 'Get 50% discount on all sneakers today only!',
        cta_text: 'Shop Now',
        advertisement_analyses: []
      },
      error: null
    });

    mockSingle.mockResolvedValueOnce({
      data: { id: 'match-fallback', overall_score: 88 },
      error: null
    });

    const worker = landingPageMatchWorker as unknown as { processFn: (job: { id: string, data: typeof jobData }) => Promise<{status: string, data: Record<string, unknown>}> };
    const result = await worker.processFn({ id: 'job-fallback', data: jobData });

    expect(result.status).toBe('success');
    expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({
      destination_url: 'https://example.com/promo'
    }));
  });

  it('should fail cleanly when safeFetch fails', async () => {
    const jobData = {
      organizationId: '550e8400-e29b-41d4-a716-446655440000',
      projectId: '550e8400-e29b-41d4-a716-446655440001',
      advertisementId: '550e8400-e29b-41d4-a716-446655440002',
      destinationUrl: 'https://unreachable-destination.com'
    };

    mockSingle.mockResolvedValueOnce({
      data: {
        id: '550e8400-e29b-41d4-a716-446655440002',
        advertisement_analyses: [{ hook: 'Hook', offer: 'Offer', cta: 'CTA' }]
      },
      error: null
    });

    vi.mocked(safeFetch).mockRejectedValueOnce(new Error('Connection refused: SSRF or DNS error'));

    const worker = landingPageMatchWorker as unknown as { processFn: (job: { id: string, data: typeof jobData }) => Promise<unknown> };
    await expect(worker.processFn({ id: 'job-fail-fetch', data: jobData })).rejects.toThrow('Connection refused: SSRF or DNS error');
  });

  it('should fail cleanly when AI gateway throws', async () => {
    const jobData = {
      organizationId: '550e8400-e29b-41d4-a716-446655440000',
      projectId: '550e8400-e29b-41d4-a716-446655440001',
      advertisementId: '550e8400-e29b-41d4-a716-446655440002',
      destinationUrl: 'https://example.com/landing'
    };

    mockSingle.mockResolvedValueOnce({
      data: {
        id: '550e8400-e29b-41d4-a716-446655440002',
        advertisement_analyses: [{ hook: 'Hook', offer: 'Offer', cta: 'CTA' }]
      },
      error: null
    });

    vi.mocked(aiGateway.generate).mockRejectedValueOnce(new Error('AI Service Unavailable'));

    const worker = landingPageMatchWorker as unknown as { processFn: (job: { id: string, data: typeof jobData }) => Promise<unknown> };
    await expect(worker.processFn({ id: 'job-fail-ai', data: jobData })).rejects.toThrow('AI Service Unavailable');
  });

  it('should clearly identify destination website when crawler encounters HTTP 429', async () => {
    const jobData = {
      organizationId: '550e8400-e29b-41d4-a716-446655440000',
      projectId: '550e8400-e29b-41d4-a716-446655440001',
      advertisementId: '550e8400-e29b-41d4-a716-446655440002',
      destinationUrl: 'https://ecommerce-store.com/promo'
    };

    mockSingle.mockResolvedValueOnce({
      data: {
        id: '550e8400-e29b-41d4-a716-446655440002',
        advertisement_analyses: [{ hook: 'Hook', offer: 'Offer', cta: 'CTA' }]
      },
      error: null
    });

    vi.mocked(safeFetch).mockRejectedValueOnce(new CrawlerRateLimitError('ecommerce-store.com', 5));

    const worker = landingPageMatchWorker as unknown as { processFn: (job: { id: string, data: typeof jobData }) => Promise<unknown> };
    
    try {
      await worker.processFn({ id: 'job-crawler-429', data: jobData });
      expect.fail('Should have thrown CrawlerRateLimitError');
    } catch (err: unknown) {
      expect(err).toBeInstanceOf(CrawlerRateLimitError);
      const msg = (err as Error).message;
      expect(msg).toContain('Destination website (ecommerce-store.com)');
      expect(msg).toContain('HTTP 429');
      expect(msg).not.toContain('Gemini');
      expect(msg).not.toContain('Claude');
    }
  });

  it('should clearly identify Google Gemini when AI provider encounters HTTP 429 without leaking sensitive data', async () => {
    const jobData = {
      organizationId: '550e8400-e29b-41d4-a716-446655440000',
      projectId: '550e8400-e29b-41d4-a716-446655440001',
      advertisementId: '550e8400-e29b-41d4-a716-446655440002',
      destinationUrl: 'https://example.com/landing'
    };

    mockSingle.mockResolvedValueOnce({
      data: {
        id: '550e8400-e29b-41d4-a716-446655440002',
        advertisement_analyses: [{ hook: 'Hook', offer: 'Offer', cta: 'CTA' }]
      },
      error: null
    });

    vi.mocked(aiGateway.generate).mockRejectedValueOnce(new AIRateLimitError('gemini', 34));

    const worker = landingPageMatchWorker as unknown as { processFn: (job: { id: string, data: typeof jobData }) => Promise<unknown> };
    
    try {
      await worker.processFn({ id: 'job-ai-429', data: jobData });
      expect.fail('Should have thrown AIRateLimitError');
    } catch (err: unknown) {
      expect(err).toBeInstanceOf(AIRateLimitError);
      const msg = (err as Error).message;
      expect(msg).toContain('Google Gemini');
      expect(msg).toContain('HTTP 429');
      expect(msg).toContain('34s');
      expect(msg).not.toContain('Destination website');
      expect(msg).not.toContain('generativelanguage.googleapis.com');
      expect(msg).not.toContain('key=');
    }
  });
});

