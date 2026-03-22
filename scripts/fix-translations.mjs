/**
 * Translation fixer script
 * Translates all untranslated keys in NL, ES, PAP, ZH using OpenAI
 * Run with: node scripts/fix-translations.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE = path.join(__dirname, '../client/src/lib/i18n');

const OPENAI_API_KEY = process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY;
const OPENAI_BASE_URL = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL;
if (!OPENAI_API_KEY) {
  console.error('Missing OPENAI_API_KEY');
  process.exit(1);
}
console.log(`API Base URL: ${OPENAI_BASE_URL ? OPENAI_BASE_URL.slice(0, 30) + '...' : '(default openai)'}`);
console.log(`API Key prefix: ${OPENAI_API_KEY.slice(0, 8)}...`);

const LANG_NAMES = {
  nl: 'Dutch',
  es: 'Spanish (Latin American)',
  pap: 'Papiamentu (the creole language spoken on Bonaire island in the Caribbean, closely related to but distinct from Cape Verdean Creole; uses Latin alphabet)',
  zh: 'Simplified Mandarin Chinese',
};

// Words/phrases to NEVER translate (brand/technical terms)
const PRESERVE = ['inBonaire', 'inWallet', 'inBiz', 'CXPay', 'Sentoo', 'QR', 'POS'];

function flatten(obj, prefix = '') {
  const result = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      Object.assign(result, flatten(v, key));
    } else {
      result[key] = v;
    }
  }
  return result;
}

function unflatten(flat) {
  const result = {};
  for (const [key, value] of Object.entries(flat)) {
    const parts = key.split('.');
    let current = result;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!current[parts[i]]) current[parts[i]] = {};
      current = current[parts[i]];
    }
    current[parts[parts.length - 1]] = value;
  }
  return result;
}

function isLikelyOK(enVal) {
  const s = String(enVal);
  if (s.length <= 3) return true;
  if (/^\d+(\.\d+)?%?$/.test(s)) return true;
  if (PRESERVE.includes(s)) return true;
  return false;
}

async function translateBatch(entries, targetLang) {
  const langName = LANG_NAMES[targetLang];
  const preserveNote = PRESERVE.map(p => `"${p}"`).join(', ');
  
  const inputObj = {};
  for (const [key, val] of entries) {
    inputObj[key] = val;
  }
  
  const prompt = `You are a professional translator for a mobile app called "inBonaire" — a local business discovery and commerce platform for Bonaire island in the Caribbean.

Translate the following JSON object values from English to ${langName}.

IMPORTANT RULES:
- Keep these brand/technical terms exactly as-is (do NOT translate): ${preserveNote}, "Wi-Fi", "QR", "PIN", "SMS", "URL", "PDF", "CSV"
- Keep placeholders like {name}, {count}, {amount}, {date} exactly as-is
- Keep HTML tags and special characters exactly as-is
- Use natural, conversational language appropriate for a mobile commerce app
- For Papiamentu: use the Bonaire variant (not Curaçao or Aruba variant where they differ)
- Return ONLY a valid JSON object with the same keys, translated values

Input:
${JSON.stringify(inputObj, null, 2)}

Return ONLY the JSON object, no explanation.`;

  const apiUrl = OPENAI_BASE_URL
    ? `${OPENAI_BASE_URL}/chat/completions`
    : 'https://api.openai.com/v1/chat/completions';
  
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
      response_format: { type: 'json_object' },
    }),
  });
  
  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI API error: ${response.status} ${err}`);
  }
  
  const data = await response.json();
  const content = data.choices[0].message.content;
  
  try {
    return JSON.parse(content);
  } catch (e) {
    console.error('Failed to parse OpenAI response:', content.slice(0, 200));
    throw e;
  }
}

async function processLanguage(lang) {
  console.log(`\n=== Processing ${lang.toUpperCase()} (${LANG_NAMES[lang]}) ===`);
  
  const enData = JSON.parse(fs.readFileSync(path.join(BASE, 'en.json'), 'utf8'));
  const langData = JSON.parse(fs.readFileSync(path.join(BASE, `${lang}.json`), 'utf8'));
  
  const enFlat = flatten(enData);
  const langFlat = flatten(langData);
  
  // Find genuinely untranslated keys
  const toTranslate = [];
  for (const [key, enVal] of Object.entries(enFlat)) {
    const langVal = langFlat[key];
    if (langVal === undefined) continue; // missing - skip (shouldn't happen)
    if (langVal !== enVal) continue; // already translated
    if (isLikelyOK(enVal)) continue; // OK to keep same
    toTranslate.push([key, enVal]);
  }
  
  console.log(`  Found ${toTranslate.length} keys to translate`);
  
  if (toTranslate.length === 0) {
    console.log('  Nothing to do!');
    return;
  }
  
  // Process in batches of 60
  const BATCH_SIZE = 60;
  let translated = 0;
  const results = { ...langFlat };
  
  for (let i = 0; i < toTranslate.length; i += BATCH_SIZE) {
    const batch = toTranslate.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(toTranslate.length / BATCH_SIZE);
    
    process.stdout.write(`  Batch ${batchNum}/${totalBatches} (${batch.length} keys)... `);
    
    try {
      const batchResult = await translateBatch(batch, lang);
      
      // Merge results back using the original flat keys
      let batchTranslated = 0;
      for (const [key] of batch) {
        // The batchResult uses same keys (full dot-notation)
        if (batchResult[key] !== undefined) {
          results[key] = batchResult[key];
          batchTranslated++;
        } else {
          // Try to find by last segment
          const lastSeg = key.split('.').pop();
          if (batchResult[lastSeg] !== undefined) {
            results[key] = batchResult[lastSeg];
            batchTranslated++;
          }
        }
      }
      
      translated += batchTranslated;
      console.log(`done (${batchTranslated} translated)`);
    } catch (err) {
      console.log(`FAILED: ${err.message}`);
    }
    
    // Small delay to avoid rate limits
    if (i + BATCH_SIZE < toTranslate.length) {
      await new Promise(r => setTimeout(r, 200));
    }
  }
  
  console.log(`  Total translated: ${translated}/${toTranslate.length}`);
  
  // Rebuild nested structure and write file
  const nested = unflatten(results);
  fs.writeFileSync(
    path.join(BASE, `${lang}.json`),
    JSON.stringify(nested, null, 2) + '\n'
  );
  console.log(`  ✓ Written to ${lang}.json`);
}

async function main() {
  console.log('Translation fixer starting...');
  console.log(`Using model: gpt-4o`);
  
  // Process ZH first (only 1 key)
  await processLanguage('zh');
  
  // Process NL, ES, PAP in sequence (rate limit friendly)
  await processLanguage('nl');
  await processLanguage('es');
  await processLanguage('pap');
  
  console.log('\n=== ALL DONE ===');
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
