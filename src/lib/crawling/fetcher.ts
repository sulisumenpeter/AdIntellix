import http from 'http';
import https from 'https';
import net from 'net';
import { URL } from 'url';
import { resolveAndValidateURL, ValidationError } from './validator';
import sanitizeHtml from 'sanitize-html';

export interface FetchOptions {
  maxRedirects?: number;
  maxResponseSize?: number;
  timeoutMs?: number;
  maxRetries?: number;
}

export interface CrawlResult {
  url: string;
  contentType: string;
  content: string;
}

export class FetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FetchError';
  }
}

export class CrawlerRateLimitError extends FetchError {
  public readonly hostname: string;
  public readonly retryAfter?: number;

  constructor(hostname: string, retryAfter?: number, message?: string) {
    const msg = message || `Destination website (${hostname}) rate limited the request (HTTP 429: Too Many Requests)${retryAfter ? `. Retry-After: ${retryAfter}s` : ''}`;
    super(msg);
    this.name = 'CrawlerRateLimitError';
    this.hostname = hostname;
    this.retryAfter = retryAfter;
  }
}

export type LookupCallback = (
  err: NodeJS.ErrnoException | Error | null,
  address?: string | Array<{ address: string; family: number }>,
  family?: number
) => void;

export function createPinnedLookup(validatedIp: string) {
  return (
    hostname: string,
    options: unknown,
    callback?: unknown
  ) => {
    const cb = (typeof options === 'function' ? options : callback) as LookupCallback;
    const opts = typeof options === 'object' && options !== null ? (options as { all?: boolean }) : {};
    const family = net.isIP(validatedIp);

    if (!validatedIp || family === 0) {
      cb(new Error(`Invalid IP address: ${validatedIp}`));
      return;
    }

    if (opts.all) {
      cb(null, [{ address: validatedIp, family }]);
    } else {
      cb(null, validatedIp, family);
    }
  };
}

export async function safeFetch(urlString: string, options: FetchOptions = {}, redirectCount = 0): Promise<CrawlResult> {
  const maxRedirects = options.maxRedirects ?? 5;
  const maxResponseSize = options.maxResponseSize ?? 5 * 1024 * 1024; // 5MB
  const timeoutMs = options.timeoutMs ?? 10000;
  const maxRetries = options.maxRetries ?? 2;

  if (redirectCount > maxRedirects) {
    throw new FetchError('Too many redirects');
  }

  // 1. DNS Resolution and Validation
  const validatedIp = await resolveAndValidateURL(urlString);

  const parsedUrl = new URL(urlString);
  const isHttps = parsedUrl.protocol === 'https:';
  const requestFn = isHttps ? https.request : http.request;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await new Promise<CrawlResult>((resolve, reject) => {
        // We enforce DNS rebinding protection by providing a custom lookup
        // that only returns the validated IP we already checked.
        const reqOptions: http.RequestOptions = {
          protocol: parsedUrl.protocol,
          hostname: parsedUrl.hostname,
          port: parsedUrl.port,
          path: parsedUrl.pathname + parsedUrl.search,
          method: 'GET',
          lookup: createPinnedLookup(validatedIp) as unknown as http.RequestOptions['lookup'],
          timeout: timeoutMs
        };

        const req = requestFn(reqOptions, (res) => {
          // 2. Redirect Validation
          if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            // Handle redirect
            let redirectUrl = res.headers.location;
            if (!redirectUrl.startsWith('http')) {
              redirectUrl = new URL(redirectUrl, urlString).toString();
            }
            
            req.destroy();
            safeFetch(redirectUrl, options, redirectCount + 1)
              .then(resolve)
              .catch(reject);
            return;
          }

          // Handle HTTP 429 Rate Limit from destination website
          if (res.statusCode === 429) {
            req.destroy();
            const retryHeader = res.headers['retry-after'];
            let retryAfter: number | undefined;
            if (retryHeader) {
              const headerVal = Array.isArray(retryHeader) ? retryHeader[0] : retryHeader;
              const parsedSec = parseInt(headerVal, 10);
              if (!isNaN(parsedSec) && parsedSec > 0) {
                retryAfter = parsedSec;
              }
            }
            return reject(new CrawlerRateLimitError(parsedUrl.hostname, retryAfter));
          }

          // Permanent or non-rate-limit HTTP errors
          if (res.statusCode && res.statusCode >= 400) {
            req.destroy();
            return reject(new FetchError(`HTTP Error: ${res.statusCode}`));
          }

          // 3. Content-Type Validation
          const contentType = res.headers['content-type'] || 'text/plain';
          if (!contentType.includes('text/html') && !contentType.includes('application/json') && !contentType.includes('text/plain')) {
            req.destroy();
            return reject(new FetchError(`Unsupported Content-Type: ${contentType}`));
          }

          let size = 0;
          const chunks: Buffer[] = [];

          res.on('data', (chunk) => {
            size += chunk.length;
            if (size > maxResponseSize) {
              req.destroy();
              reject(new FetchError('Response size exceeded limit'));
            } else {
              chunks.push(chunk);
            }
          });

          res.on('end', () => {
            const rawContent = Buffer.concat(chunks).toString('utf-8');
            
            // 4. Sanitize HTML
            const cleanContent = sanitizeHtml(rawContent, {
              allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h1', 'h2']),
              allowedAttributes: false // Allow all for structural extraction, but we sanitize scripts
            });

            resolve({
              url: urlString,
              contentType,
              content: cleanContent
            });
          });
        });

        req.on('timeout', () => {
          req.destroy();
          reject(new FetchError('Request timeout'));
        });

        req.on('error', (err) => {
          reject(new FetchError(`Request failed: ${err.message}`));
        });

        req.end();
      });
    } catch (err: unknown) {
      if (err instanceof CrawlerRateLimitError && attempt < maxRetries) {
        const retryAfter = err.retryAfter;
        // If Retry-After > 10s, fail fast so worker isn't held up indefinitely
        if (retryAfter !== undefined && retryAfter > 10) {
          throw err;
        }
        // Calculate delay with exponential backoff and jitter
        const delayMs = retryAfter !== undefined
          ? (retryAfter * 1000) + Math.floor(Math.random() * 500)
          : Math.min((1000 * Math.pow(2, attempt)) + Math.floor(Math.random() * 500), 5000);

        await new Promise(r => setTimeout(r, delayMs));
        continue;
      }
      throw err;
    }
  }

  throw new FetchError('Request failed: Retries exhausted');
}
