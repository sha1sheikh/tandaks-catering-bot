import Anthropic from '@anthropic-ai/sdk';

let claudeClient: Anthropic | null = null;

export function getClaudeClient(): Anthropic {
  if (claudeClient) return claudeClient;

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('Missing ANTHROPIC_API_KEY env var');
  }

  claudeClient = new Anthropic({ apiKey });
  return claudeClient;
}

export const CLAUDE_MODEL = 'claude-opus-4-6';
