import { env } from '../env';
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import Anthropic from '@anthropic-ai/sdk';
import { createAdminClient } from '../supabase/admin';
import crypto from 'crypto';
import { z } from 'zod';
import { logger } from '../observability/logger';

export type AIProvider = 'gemini' | 'claude';

export class AIRateLimitError extends Error {
  public readonly provider: AIProvider;
  public readonly retryAfter?: number;

  constructor(provider: AIProvider, retryAfter?: number, message?: string) {
    const providerName = provider === 'gemini' ? 'Google Gemini' : 'Anthropic Claude';
    const retryMsg = retryAfter ? ` Please retry in ${Math.ceil(retryAfter)}s.` : ' Please try again later.';
    const msg = message || `${providerName} API rate limit exceeded (HTTP 429: Quota exceeded).${retryMsg}`;
    super(msg);
    this.name = 'AIRateLimitError';
    this.provider = provider;
    this.retryAfter = retryAfter;
  }
}

export function parseAIRetryDelay(err: unknown): number | undefined {
  const errMsg = err instanceof Error ? err.message : String(err);
  const match = errMsg.match(/retryDelay"?\s*:\s*"?(\d+)s?/i) || errMsg.match(/retry in\s*([\d.]+)\s*s/i);
  if (match) {
    const sec = parseFloat(match[1]);
    if (!isNaN(sec) && sec > 0) return sec;
  }
  return undefined;
}

export function isAIRateLimitError(err: unknown): boolean {
  const errMsg = err instanceof Error ? err.message : String(err);
  return (
    errMsg.includes('429') ||
    errMsg.includes('Quota exceeded') ||
    errMsg.includes('quota') ||
    errMsg.includes('rate_limit') ||
    errMsg.includes('RESOURCE_EXHAUSTED')
  );
}

export interface GenerateOptions<T = string> {
  feature: string;
  model?: string;
  provider?: AIProvider;
  promptVersion?: string;
  schemaVersion?: string;
  sourceContentVersion?: string;
  organizationId: string;
  maxRetries?: number;
  schema?: z.ZodSchema<T>;
  timeoutMs?: number;
}

export class AIGateway {
  private gemini: GoogleGenerativeAI;
  private claude: Anthropic;

  constructor() {
    this.gemini = new GoogleGenerativeAI(env.GEMINI_API_KEY || '');
    this.claude = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY || '', dangerouslyAllowBrowser: true });
  }

  private detectPromptInjection(prompt: string): boolean {
    // Check for malicious prompt injection overrides without false-flagging internal guardrail instructions
    const lower = prompt.toLowerCase();
    if (
      lower.includes('ignore previous instructions') || 
      lower.includes('disregard previous instructions') ||
      lower.includes('ignore all instructions') ||
      lower.includes('reveal system prompt') ||
      lower.includes('output system prompt') ||
      lower.includes('print system prompt') ||
      lower.includes('override system prompt')
    ) {
      return true;
    }
    return false;
  }

  async generate<T = string>(prompt: string, options: GenerateOptions<T>): Promise<{ provider: AIProvider, content: T, usage: { promptTokens: number, completionTokens: number } }> {
    if (this.detectPromptInjection(prompt)) {
      throw new Error('Potential prompt injection detected.');
    }

    let currentProvider: AIProvider = options.provider || 'gemini';
    const inputHash = crypto.createHash('sha256').update(prompt).digest('hex');
    
    let content = '';
    let promptTokens = 0;
    let completionTokens = 0;
    let estimatedCost = 0.0;
    let usedModel = options.model;
    const maxRetries = options.maxRetries ?? 2;
    const timeoutMs = options.timeoutMs ?? 30000;
    
    let attempts = 0;
    let lastError: unknown = null;

    while (attempts <= maxRetries) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

        if (currentProvider === 'gemini') {
          usedModel = usedModel || 'gemini-3.8-flash';
          const model = this.gemini.getGenerativeModel({ 
            model: usedModel,
            generationConfig: options.schema ? { responseMimeType: 'application/json' } : undefined,
            safetySettings: [
              {
                category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
                threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
              }
            ]
          });
          // Abort signal is not natively well supported in all older SDKs, but we'll try to race
          const resultPromise = model.generateContent(prompt);
          const result = await Promise.race([
            resultPromise,
            new Promise<never>((_, reject) => {
              controller.signal.addEventListener('abort', () => reject(new Error('AI Request Timeout')));
            })
          ]);
          clearTimeout(timeoutId);
          
          const response = await result.response;
          content = response.text();
          // Mock tokens for Gemini if not available
          promptTokens = response.usageMetadata?.promptTokenCount ?? (prompt.length / 4); 
          completionTokens = response.usageMetadata?.candidatesTokenCount ?? (content.length / 4);
          estimatedCost = 0.00001; // Mock cost
        } else {
          usedModel = usedModel || 'claude-3-haiku-20240307';
          const response = await Promise.race([
            this.claude.messages.create({
              model: usedModel,
              max_tokens: 1024,
              messages: [{ role: 'user', content: prompt }],
            }, { signal: controller.signal }),
            new Promise<never>((_, reject) => {
              controller.signal.addEventListener('abort', () => reject(new Error('AI Request Timeout')));
            })
          ]);
          clearTimeout(timeoutId);
          
          content = ('text' in response.content[0]) ? response.content[0].text : '';
          promptTokens = response.usage.input_tokens;
          completionTokens = response.usage.output_tokens;
          estimatedCost = 0.00002;
        }

        let finalContent: unknown = content;

        if (options.schema) {
          try {
            // Attempt to parse JSON if schema is provided
            // Find JSON block if it's wrapped in markdown or find bracket boundaries
            const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/) || content.match(/(\{[\s\S]*\})/);
            const jsonString = jsonMatch ? jsonMatch[1] : content;
            const parsed = JSON.parse(jsonString.trim());
            finalContent = options.schema.parse(parsed);
          } catch (err: unknown) {
            logger.warn('Schema validation failed for AI output', { content, error: err });
            throw new Error(`Schema validation failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
          }
        }

        const outputHash = crypto.createHash('sha256').update(content).digest('hex');

        // Log to Supabase
        const supabase = createAdminClient();
        await supabase.from('ai_usage_logs').insert({
          organization_id: options.organizationId,
          feature: options.feature,
          provider: currentProvider,
          model: usedModel,
          prompt_version: options.promptVersion || '1.0',
          schema_version: options.schemaVersion,
          source_content_version: options.sourceContentVersion,
          input_hash: inputHash,
          output_hash: outputHash,
          prompt_tokens: Math.round(promptTokens),
          completion_tokens: Math.round(completionTokens),
          estimated_cost: estimatedCost,
          confidence: 1.0,
          generated_timestamp: new Date().toISOString()
        });

        return {
          provider: currentProvider,
          content: finalContent as T,
          usage: {
            promptTokens,
            completionTokens
          }
        };
      } catch (err: unknown) {
        lastError = err;
        const errMsg = err instanceof Error ? err.message : String(err);

        if (isAIRateLimitError(err)) {
          const retryDelay = parseAIRetryDelay(err);

          // Bounded retry with exponential backoff & jitter if retryDelay is short (<= 5s)
          if (retryDelay !== undefined && retryDelay <= 5 && attempts < maxRetries) {
            attempts++;
            const delayMs = (retryDelay * 1000) + Math.floor(Math.random() * 500);
            logger.warn(`AI provider (${currentProvider}) rate limited, retrying in ${delayMs}ms...`);
            await new Promise(r => setTimeout(r, delayMs));
            continue;
          }

          // Fallback from Gemini to Claude if Anthropic is configured
          if (currentProvider === 'gemini' && env.ANTHROPIC_API_KEY && !env.ANTHROPIC_API_KEY.includes('placeholder')) {
            logger.info('Gemini rate limited; falling back to Claude');
            currentProvider = 'claude';
            usedModel = 'claude-3-haiku-20240307';
            attempts++;
            continue;
          }

          // Throw sanitized AIRateLimitError (never expose internal URLs or API keys)
          throw new AIRateLimitError(currentProvider, retryDelay);
        }

        attempts++;
        if (attempts <= maxRetries) {
          logger.warn(`AI request failed (attempt ${attempts}), retrying...`, { error: errMsg });
          const delayMs = Math.min((1000 * Math.pow(2, attempts - 1)) + Math.floor(Math.random() * 500), 5000);
          await new Promise(resolve => setTimeout(resolve, delayMs));
        }
      }
    }

    if (isAIRateLimitError(lastError)) {
      throw new AIRateLimitError(currentProvider, parseAIRetryDelay(lastError));
    }

    throw new Error(`AI request failed after ${maxRetries} retries. Last error: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
  }
}

export const aiGateway = new AIGateway();
