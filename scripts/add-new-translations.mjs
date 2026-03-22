/**
 * Add new translation keys for pages that previously had no translation support.
 * Run: node scripts/add-new-translations.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE = path.join(__dirname, '../client/src/lib/i18n');

const OPENAI_API_KEY = process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY;
const OPENAI_BASE_URL = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL;

const LANG_NAMES = {
  nl: 'Dutch',
  es: 'Spanish (Latin American)',
  pap: 'Papiamentu (the creole language spoken on Bonaire island in the Caribbean; uses Latin alphabet)',
  zh: 'Simplified Mandarin Chinese',
};

const PRESERVE = ['inBonaire', 'inWallet', 'inBiz', 'CXPay', 'Sentoo', 'QR', 'POS'];

// ============================================================
// NEW KEYS TO ADD (organized by section, matching en.json structure)
// ============================================================
const NEW_KEYS = {
  common: {
    pageNotFound: "404 Page Not Found",
    pageNotFoundDesc: "The page you are looking for does not exist.",
    backToHome: "Back to Home",
  },
  wallet: {
    confirmingPayment: "Confirming your payment",
    paymentBeingConfirmed: "Your bank payment is being confirmed. This usually takes a moment.",
    checkingStatus: "Checking status...",
    paymentConfirmed: "Payment confirmed!",
    walletCredited: "Your wallet has been credited successfully.",
    goToMyWallet: "Go to My Wallet",
    paymentNotCompleted: "Payment not completed",
    paymentNotCompletedDesc: "The bank payment was not completed. No money has been charged.",
  },
  business: {
    subscription: {
      subscriptionActivated: "Subscription Activated",
      activating: "Activating Subscription...",
      activated: "Subscription Activated!",
      waitSetup: "Please wait while we set up your subscription...",
      isNowActive: "is now active",
      activeFor: "Active for",
      planIncludes: "Your plan includes:",
      confirmationSentEmail: "A confirmation has been sent to your email.",
      goToDashboard: "Go to Business Dashboard",
      manage: "Manage Subscription",
    }
  },
  myPeople: {
    title: "My People",
    businessAccountRequired: "Business Account Required",
    businessAccountRequiredDesc: "You need a business account to access the My People feature.",
    setUpBusiness: "Set Up Business",
  },
  leaderboard: {
    title: "Island Leaderboard",
    searchPlaceholder: "Search participants...",
    weekly: "Weekly",
    monthly: "Monthly",
    allTime: "All-Time",
    noResults: "No results found",
    tryAdjusting: "Try adjusting your search query.",
    challenges: "Challenges",
    loadMore: "Load More",
    showingAll: "Showing all {count} participants",
    wantToBeOnBoard: "Want to be on the board?",
    wantToBeOnBoardDesc: "Complete challenges from your favorite local businesses to earn points and climb the ranks!",
    browseChallenges: "Browse Challenges",
  },
  customerDisplay: {
    waitingForTransaction: "Waiting for transaction...",
    itemsWillAppear: "Items will appear here as they are added",
    thankYou: "Thank You!",
    thanksForVisiting: "Thanks for visiting",
    totalPaid: "Total Paid",
    noItemsYet: "No items yet",
    discount: "Discount",
  },
};

function deepMerge(target, source) {
  const result = { ...target };
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === 'object' && value !== null && !Array.isArray(value) &&
        typeof target[key] === 'object' && target[key] !== null) {
      result[key] = deepMerge(target[key], value);
    } else if (!(key in target)) {
      result[key] = value;
    }
    // Don't overwrite existing keys
  }
  return result;
}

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

async function translateBatch(entries, targetLang) {
  const langName = LANG_NAMES[targetLang];
  const preserveNote = PRESERVE.map(p => `"${p}"`).join(', ');
  
  const inputObj = {};
  for (const [key, val] of entries) {
    inputObj[key] = val;
  }
  
  const prompt = `You are a professional translator for "inBonaire" — a local business discovery and commerce platform for Bonaire island in the Caribbean.

Translate the following JSON values from English to ${langName}.

RULES:
- Keep these terms exactly as-is: ${preserveNote}, "Wi-Fi", "QR", "PIN", "SMS"
- Keep placeholders like {count}, {name}, {amount} exactly as-is
- Return ONLY a valid JSON object with same keys and translated values

Input:
${JSON.stringify(inputObj, null, 2)}

Return ONLY the JSON object.`;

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
    throw new Error(`OpenAI API error: ${response.status} ${err.slice(0, 200)}`);
  }
  
  const data = await response.json();
  return JSON.parse(data.choices[0].message.content);
}

async function main() {
  console.log('Adding new translation keys...\n');
  
  const newFlat = flatten(NEW_KEYS);
  const newEntries = Object.entries(newFlat);
  console.log(`New keys to add: ${newEntries.length}`);
  
  // Step 1: Add to EN
  const enData = JSON.parse(fs.readFileSync(path.join(BASE, 'en.json'), 'utf8'));
  const enUpdated = deepMerge(enData, NEW_KEYS);
  fs.writeFileSync(path.join(BASE, 'en.json'), JSON.stringify(enUpdated, null, 2) + '\n');
  console.log(`✓ Updated en.json (+${newEntries.length} new keys)`);
  
  // Step 2: Translate to each language
  for (const lang of ['nl', 'es', 'pap', 'zh']) {
    console.log(`\nTranslating to ${lang.toUpperCase()} (${LANG_NAMES[lang]})...`);
    const langData = JSON.parse(fs.readFileSync(path.join(BASE, `${lang}.json`), 'utf8'));
    
    // Only translate keys that don't exist yet in target lang
    const langFlat = flatten(langData);
    const toTranslate = newEntries.filter(([k]) => !(k in langFlat));
    
    if (toTranslate.length === 0) {
      console.log(`  Nothing new to translate`);
      const langUpdated = deepMerge(langData, NEW_KEYS);
      fs.writeFileSync(path.join(BASE, `${lang}.json`), JSON.stringify(langUpdated, null, 2) + '\n');
      continue;
    }
    
    // Translate in one batch (small set)
    process.stdout.write(`  Translating ${toTranslate.length} keys... `);
    
    let translations = {};
    try {
      translations = await translateBatch(toTranslate, lang);
      console.log(`done`);
    } catch (err) {
      console.log(`FAILED: ${err.message} - using English fallbacks`);
      for (const [k, v] of toTranslate) translations[k] = v;
    }
    
    // Merge translated values into language file
    const mergedFlat = { ...langFlat };
    for (const [key] of toTranslate) {
      if (translations[key] !== undefined) {
        mergedFlat[key] = translations[key];
      } else {
        // Use English as fallback
        const idx = newEntries.findIndex(([k]) => k === key);
        if (idx >= 0) mergedFlat[key] = newEntries[idx][1];
      }
    }
    
    const nested = unflatten(mergedFlat);
    fs.writeFileSync(path.join(BASE, `${lang}.json`), JSON.stringify(nested, null, 2) + '\n');
    console.log(`  ✓ Written to ${lang}.json`);
  }
  
  console.log('\n=== Done adding new translation keys ===');
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
