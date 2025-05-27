import OpenAI from 'openai';
import { logger } from './logger';

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Supported languages with their codes and native names
export const SUPPORTED_LANGUAGES = {
  'en': { name: 'English', nativeName: 'English' },
  'es': { name: 'Spanish', nativeName: 'Español' },
  'nl': { name: 'Dutch', nativeName: 'Nederlands' },
  'pt': { name: 'Portuguese', nativeName: 'Português' },
  'fr': { name: 'French', nativeName: 'Français' },
  'de': { name: 'German', nativeName: 'Deutsch' },
  'it': { name: 'Italian', nativeName: 'Italiano' },
  'zh': { name: 'Chinese', nativeName: '中文' },
  'ja': { name: 'Japanese', nativeName: '日本語' },
  'ko': { name: 'Korean', nativeName: '한국어' },
  'ar': { name: 'Arabic', nativeName: 'العربية' },
  'ru': { name: 'Russian', nativeName: 'Русский' },
  'hi': { name: 'Hindi', nativeName: 'हिन्दी' },
  'th': { name: 'Thai', nativeName: 'ไทย' },
  'vi': { name: 'Vietnamese', nativeName: 'Tiếng Việt' },
  'tr': { name: 'Turkish', nativeName: 'Türkçe' },
  'pl': { name: 'Polish', nativeName: 'Polski' },
  'sv': { name: 'Swedish', nativeName: 'Svenska' },
  'da': { name: 'Danish', nativeName: 'Dansk' },
  'no': { name: 'Norwegian', nativeName: 'Norsk' }
};

// Translation cache to avoid redundant API calls
const translationCache = new Map<string, Map<string, string>>();

/**
 * Get cache key for translation
 */
function getCacheKey(text: string, targetLanguage: string): string {
  return `${text.slice(0, 100)}:${targetLanguage}`;
}

/**
 * Detect the language of given text
 */
export async function detectLanguage(text: string): Promise<string> {
  try {
    if (!text?.trim()) return 'en';

    const response = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        {
          role: "system",
          content: `You are a language detection expert. Detect the language of the given text and respond with only the ISO 639-1 language code (2 letters). 
          Supported codes: ${Object.keys(SUPPORTED_LANGUAGES).join(', ')}. 
          If uncertain or the language is not supported, respond with 'en'.`
        },
        {
          role: "user",
          content: text
        }
      ],
      max_tokens: 10,
      temperature: 0
    });

    const detectedLang = response.choices[0]?.message?.content?.trim().toLowerCase() || 'en';
    
    // Validate the detected language is supported
    if (SUPPORTED_LANGUAGES[detectedLang as keyof typeof SUPPORTED_LANGUAGES]) {
      return detectedLang;
    }
    
    return 'en'; // Default to English if not supported
  } catch (error) {
    logger.error('Language detection failed:', error);
    return 'en'; // Default to English on error
  }
}

/**
 * Translate text to target language
 */
export async function translateText(
  text: string, 
  targetLanguage: string, 
  sourceLanguage?: string,
  context?: string
): Promise<string> {
  try {
    // Return original text if target language is not supported
    if (!SUPPORTED_LANGUAGES[targetLanguage as keyof typeof SUPPORTED_LANGUAGES]) {
      return text;
    }

    // Return original text if empty or too short
    if (!text?.trim() || text.trim().length < 2) {
      return text;
    }

    // Check cache first
    const cacheKey = getCacheKey(text, targetLanguage);
    if (translationCache.has(cacheKey)) {
      const cachedTranslation = translationCache.get(cacheKey);
      if (cachedTranslation) {
        return cachedTranslation.get(targetLanguage) || text;
      }
    }

    // Detect source language if not provided
    if (!sourceLanguage) {
      sourceLanguage = await detectLanguage(text);
    }

    // Return original text if source and target are the same
    if (sourceLanguage === targetLanguage) {
      return text;
    }

    const targetLangInfo = SUPPORTED_LANGUAGES[targetLanguage as keyof typeof SUPPORTED_LANGUAGES];
    const sourceLangInfo = SUPPORTED_LANGUAGES[sourceLanguage as keyof typeof SUPPORTED_LANGUAGES];

    // Create translation prompt with context
    let systemPrompt = `You are a professional translator specializing in business and tourism content. 
    Translate the following text from ${sourceLangInfo?.name || sourceLanguage} to ${targetLangInfo?.name || targetLanguage}.
    
    Guidelines:
    - Maintain the original tone and style
    - Keep business names, proper nouns, and specific terms unchanged
    - Preserve formatting and structure
    - Use natural, native-sounding language
    - For business descriptions, focus on attracting customers
    - Return only the translated text, no explanations`;

    if (context) {
      systemPrompt += `\n- Context: This text is ${context}`;
    }

    const response = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        {
          role: "system",
          content: systemPrompt
        },
        {
          role: "user",
          content: text
        }
      ],
      max_tokens: Math.min(4000, text.length * 3), // Allow for language expansion
      temperature: 0.3 // Slightly creative but consistent
    });

    const translatedText = response.choices[0]?.message?.content?.trim() || text;

    // Cache the translation
    if (!translationCache.has(cacheKey)) {
      translationCache.set(cacheKey, new Map());
    }
    translationCache.get(cacheKey)!.set(targetLanguage, translatedText);

    logger.info(`Translated text from ${sourceLanguage} to ${targetLanguage}`, {
      originalLength: text.length,
      translatedLength: translatedText.length,
      context
    });

    return translatedText;
  } catch (error) {
    logger.error('Translation failed:', error);
    return text; // Return original text on error
  }
}

/**
 * Translate business object fields
 */
export async function translateBusiness(
  business: any, 
  targetLanguage: string,
  sourceLanguage?: string
): Promise<any> {
  try {
    if (!business || targetLanguage === 'en') {
      return business; // Return original if English or no business
    }

    const translatedBusiness = { ...business };

    // Translate description
    if (business.description) {
      translatedBusiness.description = await translateText(
        business.description,
        targetLanguage,
        sourceLanguage,
        'a business description'
      );
    }

    // Translate business name if it's not a proper noun
    if (business.name && !isProperNoun(business.name)) {
      translatedBusiness.name = await translateText(
        business.name,
        targetLanguage,
        sourceLanguage,
        'a business name'
      );
    }

    // Translate additional fields if they exist
    const fieldsToTranslate = [
      'shortDescription',
      'specialties',
      'services',
      'features',
      'welcomeMessage'
    ];

    for (const field of fieldsToTranslate) {
      if (business[field]) {
        translatedBusiness[field] = await translateText(
          business[field],
          targetLanguage,
          sourceLanguage,
          `business ${field}`
        );
      }
    }

    return translatedBusiness;
  } catch (error) {
    logger.error('Business translation failed:', error);
    return business; // Return original on error
  }
}

/**
 * Translate multiple businesses
 */
export async function translateBusinesses(
  businesses: any[], 
  targetLanguage: string,
  sourceLanguage?: string
): Promise<any[]> {
  try {
    if (!businesses?.length || targetLanguage === 'en') {
      return businesses;
    }

    // Process translations in batches to avoid rate limits
    const batchSize = 5;
    const translatedBusinesses = [];

    for (let i = 0; i < businesses.length; i += batchSize) {
      const batch = businesses.slice(i, i + batchSize);
      const batchPromises = batch.map(business => 
        translateBusiness(business, targetLanguage, sourceLanguage)
      );
      
      const batchResults = await Promise.all(batchPromises);
      translatedBusinesses.push(...batchResults);

      // Small delay between batches to respect rate limits
      if (i + batchSize < businesses.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    return translatedBusinesses;
  } catch (error) {
    logger.error('Businesses translation failed:', error);
    return businesses; // Return original on error
  }
}

/**
 * Simple check if text is likely a proper noun (business name)
 */
function isProperNoun(text: string): boolean {
  // Simple heuristics for proper nouns
  const properNounPatterns = [
    /^[A-Z][a-z]+\s+[A-Z][a-z]+/, // Two capitalized words
    /\b(Restaurant|Hotel|Cafe|Shop|Store|Bar|Grill|Bistro|Plaza|Center|Market)\b/i,
    /\b(LLC|Ltd|Inc|Corp|Co\.)\b/i, // Business suffixes
    /^\w+\s*&\s*\w+/i, // Name & Name pattern
  ];

  return properNounPatterns.some(pattern => pattern.test(text));
}

/**
 * Clear translation cache (for memory management)
 */
export function clearTranslationCache(): void {
  translationCache.clear();
  logger.info('Translation cache cleared');
}

/**
 * Get translation cache stats
 */
export function getTranslationCacheStats(): { size: number; languages: string[] } {
  const languages = new Set<string>();
  translationCache.forEach(langMap => {
    langMap.forEach((_, lang) => languages.add(lang));
  });

  return {
    size: translationCache.size,
    languages: Array.from(languages)
  };
}

export default {
  translateText,
  translateBusiness,
  translateBusinesses,
  detectLanguage,
  SUPPORTED_LANGUAGES,
  clearTranslationCache,
  getTranslationCacheStats
};