import type { Request, Response, NextFunction } from 'express';
import { db } from './db';
import { moderationLogs } from '../shared/schema';

type ViolationCategory = 'profanity' | 'sexual' | 'slurs' | 'hate_speech' | 'threats';

interface BlocklistEntry {
  pattern: RegExp;
  category: ViolationCategory;
  original: string;
}

const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i|l',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '8': 'b',
  '@': 'a',
  '$': 's',
  '!': 'i|l',
  '+': 't',
};

function buildEvasionPattern(word: string): string {
  let pattern = '';
  for (const char of word.toLowerCase()) {
    const leetAlts = Object.entries(LEET_MAP)
      .filter(([, v]) => v.split('|').includes(char))
      .map(([k]) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

    const escaped = char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const charClass = leetAlts.length > 0
      ? `[${escaped}${leetAlts.join('')}]`
      : escaped;

    pattern += charClass + '+[\\s\\u200B\\u200C\\u200D\\uFEFF\\-_.*]*';
  }
  pattern = pattern.replace(/\[\\s\\u200B\\u200C\\u200D\\uFEFF\\-_\.\*\]\*$/, '');
  return pattern;
}

function createBlocklistEntry(word: string, category: ViolationCategory): BlocklistEntry {
  const evasionPattern = buildEvasionPattern(word);
  const suffixes = '(?:t?ing|t?ed|t?er|t?ers|es|s|t?y|ier|iest|ness|ly|in)?';
  return {
    pattern: new RegExp(`(?<![a-zA-Z])${evasionPattern}${suffixes}(?![a-zA-Z])`, 'i'),
    category,
    original: word,
  };
}

const PROFANITY_WORDS = [
  'fuck', 'shit', 'bitch', 'asshole', 'ass', 'damn', 'crap', 'piss',
  'dick', 'cock', 'pussy', 'bastard', 'motherfucker', 'bullshit',
  'dumbass', 'jackass', 'goddam', 'cunt', 'twat', 'wanker',
  'bollocks', 'arse', 'arsehole', 'shithead', 'dipshit', 'fuckhead',
  'douchebag', 'douche', 'wtf', 'stfu', 'gtfo',
];

const SEXUAL_WORDS = [
  'porn', 'pornography', 'hentai', 'xxx', 'nude', 'nudes',
  'orgasm', 'blowjob', 'handjob', 'dildo', 'vibrator',
  'milf', 'anal', 'bondage', 'fetish', 'stripper',
  'hooker', 'prostitute', 'whore', 'slut',
];

const SLUR_WORDS = [
  'nigger', 'nigga', 'chink', 'gook', 'spic', 'wetback',
  'kike', 'hymie', 'raghead', 'towelhead', 'beaner',
  'cracker', 'honky', 'gringo', 'redskin', 'injun',
  'faggot', 'fag', 'dyke', 'tranny', 'shemale', 'homo',
  'retard', 'retarded', 'cripple',
];

const HATE_SPEECH_WORDS = [
  'white power', 'white supremacy', 'heil hitler', 'sieg heil',
  'gas the', 'race war', 'ethnic cleansing', 'lynch',
  'go back to your country', 'subhuman',
];

const THREAT_WORDS = [
  'kill you', 'murder you', 'gonna kill', 'going to kill',
  'death threat', 'bomb threat', 'shoot you', 'stab you',
  'rape you', 'beat you up', 'burn you',
];

const BLOCKLIST: BlocklistEntry[] = [
  ...PROFANITY_WORDS.map(w => createBlocklistEntry(w, 'profanity')),
  ...SEXUAL_WORDS.map(w => createBlocklistEntry(w, 'sexual')),
  ...SLUR_WORDS.map(w => createBlocklistEntry(w, 'slurs')),
  ...HATE_SPEECH_WORDS.map(w => createBlocklistEntry(w, 'hate_speech')),
  ...THREAT_WORDS.map(w => createBlocklistEntry(w, 'threats')),
];

function normalizeText(text: string): string {
  return text
    .replace(/(.)\1{2,}/g, '$1')
    .replace(/[\u200B\u200C\u200D\uFEFF]/g, '');
}

interface ModerationResult {
  flagged: boolean;
  violations: Array<{
    category: ViolationCategory;
    matched: string;
    snippet: string;
  }>;
}

export function checkContent(text: string): ModerationResult {
  if (!text || typeof text !== 'string') {
    return { flagged: false, violations: [] };
  }

  const normalized = normalizeText(text);
  const violations: ModerationResult['violations'] = [];

  for (const entry of BLOCKLIST) {
    const match = normalized.match(entry.pattern);
    if (match) {
      const matchIndex = match.index || 0;
      const snippetStart = Math.max(0, matchIndex - 10);
      const snippetEnd = Math.min(normalized.length, matchIndex + match[0].length + 10);
      const snippet = normalized.slice(snippetStart, snippetEnd);

      violations.push({
        category: entry.category,
        matched: entry.original,
        snippet,
      });
    }
  }

  return {
    flagged: violations.length > 0,
    violations,
  };
}

function extractStrings(obj: any, depth = 0): string[] {
  if (depth > 5) return [];
  const strings: string[] = [];

  if (typeof obj === 'string') {
    strings.push(obj);
  } else if (Array.isArray(obj)) {
    for (const item of obj) {
      strings.push(...extractStrings(item, depth + 1));
    }
  } else if (obj && typeof obj === 'object' && !(obj instanceof Date)) {
    for (const key of Object.keys(obj)) {
      if (['password', 'token', 'secret', 'hash', 'signature', 'paymentToken', 'cxpayVaultId', 'stripeCustomerId', 'stripePaymentIntentId', 'stripeSubscriptionId', 'qrCode'].includes(key)) {
        continue;
      }
      strings.push(...extractStrings(obj[key], depth + 1));
    }
  }

  return strings;
}

const MODERATION_SKIP_PATHS = [
  '/api/firestore',
  '/api/sentoo/webhook',
  '/api/webhooks',
  '/api/login',
  '/api/register',
  '/api/forgot-password',
  '/api/reset-password',
  '/api/change-password',
  '/api/cxpay',
  '/api/stripe',
  '/api/push-subscription',
  '/api/upload',
  '/api/admin/moderation-logs',
  '/api/admin/system',
  '/api/admin/analytics',
];

export function contentModerationMiddleware(req: Request, res: Response, next: NextFunction) {
  if (req.method !== 'POST' && req.method !== 'PUT' && req.method !== 'PATCH') {
    return next();
  }

  if (MODERATION_SKIP_PATHS.some(p => req.path.startsWith(p))) {
    return next();
  }

  if (!req.body || typeof req.body !== 'object') {
    return next();
  }

  const strings = extractStrings(req.body);
  if (strings.length === 0) {
    return next();
  }

  const allViolations: ModerationResult['violations'] = [];
  for (const str of strings) {
    const result = checkContent(str);
    if (result.flagged) {
      allViolations.push(...result.violations);
    }
  }

  if (allViolations.length === 0) {
    return next();
  }

  const userId = (req as any).user?.id || null;
  const categories = [...new Set(allViolations.map(v => v.category))];

  try {
    db.insert(moderationLogs).values({
      userId,
      endpoint: req.path,
      method: req.method,
      flaggedContent: allViolations.map(v => v.snippet).join(' | ').slice(0, 500),
      violationCategory: categories.join(', '),
      action: 'BLOCKED',
    }).execute().catch(err => {
      console.error('[ContentModeration] Failed to log violation:', err);
    });
  } catch (err) {
    console.error('[ContentModeration] Failed to log violation:', err);
  }

  return res.status(400).json({
    message: "Your message contains language that isn't allowed on inBonaire. Please revise and try again.",
    contentViolation: true,
    categories,
  });
}
