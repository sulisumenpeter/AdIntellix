import { describe, it, expect, vi, beforeEach } from 'vitest';
import { isPrivateIP, resolveAndValidateURL, ValidationError } from '../../src/lib/crawling/validator';
import { safeFetch, FetchError, createPinnedLookup, CrawlerRateLimitError } from '../../src/lib/crawling/fetcher';
import { crawlWorker } from '../../src/lib/queue/crawl-worker';
import dns from 'dns';
import https from 'https';
import http from 'http';
import { EventEmitter } from 'events';

// Mock DNS
vi.mock('dns', () => {
  const resolve4 = vi.fn();
  const resolve6 = vi.fn();
  return {
    default: { resolve4, resolve6 },
    resolve4,
    resolve6
  };
});

// Mock HTTP/HTTPS
const { mockRequest } = vi.hoisted(() => ({ mockRequest: vi.fn() }));
vi.mock('https', () => ({
  default: { request: mockRequest },
  request: mockRequest
}));
vi.mock('http', () => ({
  default: { request: mockRequest },
  request: mockRequest
}));

vi.mock('../../src/lib/provenance/tracker', () => ({
  logDataProvenance: vi.fn().mockResolvedValue(undefined)
}));

describe('Secure Crawling Architecture', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('URL Validation & SSRF Protection', () => {
    it('should reject localhost / 127.0.0.1', () => {
      expect(isPrivateIP('127.0.0.1')).toBe(true);
      expect(isPrivateIP('127.0.1.5')).toBe(true);
    });

    it('should reject IPv6 loopback', () => {
      expect(isPrivateIP('::1')).toBe(true);
    });

    it('should reject private IP ranges', () => {
      expect(isPrivateIP('10.0.0.5')).toBe(true);
      expect(isPrivateIP('172.16.0.1')).toBe(true);
      expect(isPrivateIP('192.168.1.1')).toBe(true);
    });

    it('should reject cloud metadata endpoint 169.254.169.254', () => {
      expect(isPrivateIP('169.254.169.254')).toBe(true);
    });

    it('should reject invalid protocols', async () => {
      await expect(resolveAndValidateURL('ftp://example.com')).rejects.toThrow(ValidationError);
      await expect(resolveAndValidateURL('file:///etc/passwd')).rejects.toThrow(ValidationError);
    });

    it('should prevent DNS rebinding by rejecting if DNS resolves to private IP', async () => {
      // @ts-expect-error Mocking module
      (dns.resolve4).mockImplementation((hostname: string, cb: (err: Error | null, addresses: string[]) => void) => cb(null, ['10.0.0.1']));
      await expect(resolveAndValidateURL('http://rebinder.com')).rejects.toThrow('DNS resolved to a private IP');
    });

    it('should pass valid public IPs', async () => {
      // @ts-expect-error Mocking module
      (dns.resolve4).mockImplementation((hostname: string, cb: (err: Error | null, addresses: string[]) => void) => cb(null, ['93.184.216.34']));
      const ip = await resolveAndValidateURL('http://example.com');
      expect(ip).toBe('93.184.216.34');
    });
  });

  describe('Resource Limits & Safe Fetching', () => {
    
    it('enforces redirect limit', async () => {
      // Mock DNS
      // @ts-expect-error Mocking module
      (dns.resolve4).mockImplementation((hostname: string, cb: (err: Error | null, addresses: string[]) => void) => cb(null, ['93.184.216.34']));

      // Mock request to always redirect
      mockRequest.mockImplementation((options: unknown, cb: (res: EventEmitter) => void) => {
        const res = new EventEmitter() as EventEmitter & { statusCode?: number; headers?: Record<string, string> };
        res.statusCode = 301;
        res.headers = { location: 'https://example.com/redirect' };
        
        const req = new EventEmitter() as EventEmitter & { end: () => void; destroy: () => void };
        req.end = vi.fn(() => cb(res));
        req.destroy = vi.fn();
        return req;
      });

      await expect(safeFetch('https://example.com', { maxRedirects: 2 })).rejects.toThrow('Too many redirects');
    });

    it('rejects invalid Content-Type', async () => {
      // @ts-expect-error Mocking module
      (dns.resolve4).mockImplementation((hostname: string, cb: (err: Error | null, addresses: string[]) => void) => cb(null, ['93.184.216.34']));
      mockRequest.mockImplementation((options: unknown, cb: (res: EventEmitter) => void) => {
        const res = new EventEmitter() as EventEmitter & { statusCode?: number; headers?: Record<string, string> };
        res.statusCode = 200;
        res.headers = { 'content-type': 'application/x-executable' };
        const req = new EventEmitter() as EventEmitter & { end: () => void; destroy: () => void };
        req.end = vi.fn(() => cb(res));
        req.destroy = vi.fn();
        return req;
      });

      await expect(safeFetch('https://example.com')).rejects.toThrow('Unsupported Content-Type');
    });
    
    it('rejects large response bodies', async () => {
      // @ts-expect-error Mocking module
      (dns.resolve4).mockImplementation((hostname: string, cb: (err: Error | null, addresses: string[]) => void) => cb(null, ['93.184.216.34']));
      mockRequest.mockImplementation((options: unknown, cb: (res: EventEmitter) => void) => {
        const res = new EventEmitter() as EventEmitter & { statusCode?: number; headers?: Record<string, string> };
        res.statusCode = 200;
        res.headers = { 'content-type': 'text/html' };
        const req = new EventEmitter() as EventEmitter & { end: () => void; destroy: () => void };
        req.end = vi.fn(() => {
          cb(res);
          res.emit('data', Buffer.alloc(6000000)); // 6MB
        });
        req.destroy = vi.fn();
        return req;
      });

      await expect(safeFetch('https://example.com', { maxResponseSize: 5000000 })).rejects.toThrow('Response size exceeded limit');
    });
    
    it('sanitizes successful HTML responses', async () => {
      // @ts-expect-error Mocking module
      (dns.resolve4).mockImplementation((hostname: string, cb: (err: Error | null, addresses: string[]) => void) => cb(null, ['93.184.216.34']));
      mockRequest.mockImplementation((options: unknown, cb: (res: EventEmitter) => void) => {
        const res = new EventEmitter() as EventEmitter & { statusCode?: number; headers?: Record<string, string> };
        res.statusCode = 200;
        res.headers = { 'content-type': 'text/html' };
        const req = new EventEmitter() as EventEmitter & { end: () => void; destroy: () => void };
        req.end = vi.fn(() => {
          cb(res);
          res.emit('data', Buffer.from('<h1>Hello</h1><script>alert(1)</script>'));
          res.emit('end');
        });
        req.destroy = vi.fn();
        return req;
      });

      const result = await safeFetch('https://example.com');
      expect(result.content).toBe('<h1>Hello</h1>');
      expect(result.content).not.toContain('<script>');
    });
  });

  describe('Custom DNS Lookup & Node.js Happy Eyeballs Regression Tests', () => {
    it('returns an array of address objects when options.all is true (Node 20+ Happy Eyeballs)', () => {
      const lookup = createPinnedLookup('93.184.216.34');
      const callback = vi.fn();

      lookup('example.com', { all: true }, callback);

      expect(callback).toHaveBeenCalledWith(null, [
        { address: '93.184.216.34', family: 4 }
      ]);
    });

    it('returns address and family as separate arguments for standard callback signatures', () => {
      const lookup = createPinnedLookup('93.184.216.34');
      const callback = vi.fn();

      // Standard call with options object without all: true
      lookup('example.com', { family: 4 }, callback);
      expect(callback).toHaveBeenCalledWith(null, '93.184.216.34', 4);

      // Standard 2-argument signature where options is the callback function
      const directCallback = vi.fn();
      lookup('example.com', directCallback);
      expect(directCallback).toHaveBeenCalledWith(null, '93.184.216.34', 4);
    });

    it('correctly determines IPv6 family via net.isIP rather than hostname', () => {
      const ipv6Address = '2607:f8b0:4005:805::200e';
      const lookup = createPinnedLookup(ipv6Address);
      
      const allCallback = vi.fn();
      // Hostname does not contain colons, but IP is IPv6
      lookup('ipv6.example.com', { all: true }, allCallback);
      expect(allCallback).toHaveBeenCalledWith(null, [
        { address: ipv6Address, family: 6 }
      ]);

      const standardCallback = vi.fn();
      lookup('ipv6.example.com', {}, standardCallback);
      expect(standardCallback).toHaveBeenCalledWith(null, ipv6Address, 6);
    });

    it('safely calls back with error when validatedIp is invalid or missing', () => {
      const lookupEmpty = createPinnedLookup('');
      const cbEmpty = vi.fn();
      lookupEmpty('example.com', { all: true }, cbEmpty);
      expect(cbEmpty).toHaveBeenCalledWith(expect.any(Error));
      expect(cbEmpty.mock.calls[0][0].message).toContain('Invalid IP address');

      const lookupInvalid = createPinnedLookup('not-an-ip');
      const cbInvalid = vi.fn();
      lookupInvalid('example.com', {}, cbInvalid);
      expect(cbInvalid).toHaveBeenCalledWith(expect.any(Error));
      expect(cbInvalid.mock.calls[0][0].message).toContain('Invalid IP address: not-an-ip');
    });

    it('attaches compliant pinned lookup to safeFetch request options', async () => {
      // @ts-expect-error Mocking module
      (dns.resolve4).mockImplementation((hostname: string, cb: (err: Error | null, addresses: string[]) => void) => cb(null, ['93.184.216.34']));

      let capturedOptions: Record<string, unknown> | null = null;
      mockRequest.mockImplementation((options: unknown, cb: (res: EventEmitter) => void) => {
        capturedOptions = options as Record<string, unknown>;
        const res = new EventEmitter() as EventEmitter & { statusCode?: number; headers?: Record<string, string> };
        res.statusCode = 200;
        res.headers = { 'content-type': 'text/plain' };
        const req = new EventEmitter() as EventEmitter & { end: () => void; destroy: () => void };
        req.end = vi.fn(() => {
          cb(res);
          res.emit('data', Buffer.from('ok'));
          res.emit('end');
        });
        req.destroy = vi.fn();
        return req;
      });

      await safeFetch('https://example.com/test');
      expect(capturedOptions).not.toBeNull();
      const lookup = capturedOptions!.lookup as (hostname: string, opts: unknown, cb: (err: Error | null, res: unknown) => void) => void;
      expect(typeof lookup).toBe('function');

      const allCallback = vi.fn();
      lookup('example.com', { all: true }, allCallback);
      expect(allCallback).toHaveBeenCalledWith(null, [{ address: '93.184.216.34', family: 4 }]);
    });
  });

  describe('Crawler Rate Limiting & Bounded Retries', () => {
    it('throws CrawlerRateLimitError identifying destination website on HTTP 429', async () => {
      // @ts-expect-error Mocking module
      (dns.resolve4).mockImplementation((hostname: string, cb: (err: Error | null, addresses: string[]) => void) => cb(null, ['93.184.216.34']));

      mockRequest.mockImplementation((options: unknown, cb: (res: EventEmitter) => void) => {
        const res = new EventEmitter() as EventEmitter & { statusCode?: number; headers?: Record<string, string> };
        res.statusCode = 429;
        res.headers = { 'retry-after': '5' };
        const req = new EventEmitter() as EventEmitter & { end: () => void; destroy: () => void };
        req.end = vi.fn(() => cb(res));
        req.destroy = vi.fn();
        return req;
      });

      // Pass maxRetries: 0 to test immediate error throwing
      await expect(safeFetch('https://target-store.com/deal', { maxRetries: 0 })).rejects.toThrow(CrawlerRateLimitError);

      try {
        await safeFetch('https://target-store.com/deal', { maxRetries: 0 });
      } catch (err: unknown) {
        expect(err).toBeInstanceOf(CrawlerRateLimitError);
        const rateLimitErr = err as CrawlerRateLimitError;
        expect(rateLimitErr.hostname).toBe('target-store.com');
        expect(rateLimitErr.retryAfter).toBe(5);
        expect(rateLimitErr.message).toContain('Destination website (target-store.com) rate limited');
      }
    });

    it('does not retry permanent HTTP errors like 404', async () => {
      // @ts-expect-error Mocking module
      (dns.resolve4).mockImplementation((hostname: string, cb: (err: Error | null, addresses: string[]) => void) => cb(null, ['93.184.216.34']));

      let callCount = 0;
      mockRequest.mockImplementation((options: unknown, cb: (res: EventEmitter) => void) => {
        callCount++;
        const res = new EventEmitter() as EventEmitter & { statusCode?: number; headers?: Record<string, string> };
        res.statusCode = 404;
        res.headers = {};
        const req = new EventEmitter() as EventEmitter & { end: () => void; destroy: () => void };
        req.end = vi.fn(() => cb(res));
        req.destroy = vi.fn();
        return req;
      });

      await expect(safeFetch('https://example.com/notfound', { maxRetries: 2 })).rejects.toThrow('HTTP Error: 404');
      // Should NOT have retried 404
      expect(callCount).toBe(1);
    });

    it('fails fast when Retry-After is greater than 10 seconds without blocking worker', async () => {
      // @ts-expect-error Mocking module
      (dns.resolve4).mockImplementation((hostname: string, cb: (err: Error | null, addresses: string[]) => void) => cb(null, ['93.184.216.34']));

      let callCount = 0;
      mockRequest.mockImplementation((options: unknown, cb: (res: EventEmitter) => void) => {
        callCount++;
        const res = new EventEmitter() as EventEmitter & { statusCode?: number; headers?: Record<string, string> };
        res.statusCode = 429;
        res.headers = { 'retry-after': '60' }; // 60s is too long
        const req = new EventEmitter() as EventEmitter & { end: () => void; destroy: () => void };
        req.end = vi.fn(() => cb(res));
        req.destroy = vi.fn();
        return req;
      });

      await expect(safeFetch('https://example.com/blocked', { maxRetries: 2 })).rejects.toThrow(CrawlerRateLimitError);
      // Fail fast without waiting 60s
      expect(callCount).toBe(1);
    });
  });
});


