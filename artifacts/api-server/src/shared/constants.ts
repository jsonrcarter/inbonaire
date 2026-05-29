export const EVENT_CATEGORIES = [
  { id: "music", name: "Music", icon: "🎵" },
  { id: "food", name: "Food & Drink", icon: "🍷" },
  { id: "party", name: "Parties", icon: "🎊" },
  { id: "sports", name: "Sports", icon: "🏃" },
  { id: "cultural", name: "Cultural", icon: "🎭" },
  { id: "wellness", name: "Wellness", icon: "🧘" },
  { id: "festival", name: "Festival", icon: "🎪" },
  { id: "community", name: "Community", icon: "🤝" },
  { id: "kids", name: "Kids", icon: "👶" },
  { id: "other", name: "Other", icon: "🎉" },
] as const;

export const EVENT_CATEGORY_IDS = EVENT_CATEGORIES.map(c => c.id);

export type EventCategoryId = (typeof EVENT_CATEGORIES)[number]["id"];

const categoryLookup = new Map(EVENT_CATEGORIES.map(c => [c.id, c]));

const legacyNameToId = new Map<string, string>();
for (const c of EVENT_CATEGORIES) {
  legacyNameToId.set(c.name.toLowerCase(), c.id);
}
legacyNameToId.set('sport', 'sports');
legacyNameToId.set('food', 'food');
legacyNameToId.set('food & drink', 'food');

export function normalizeEventCategory(category: string | null | undefined): string {
  if (!category) return '';
  const lower = category.toLowerCase();
  if ((categoryLookup as Map<string, (typeof EVENT_CATEGORIES)[number]>).has(lower)) return lower;
  return legacyNameToId.get(lower) || lower;
}

export function getEventCategoryLabel(categoryId: string | null | undefined): string {
  if (!categoryId) return '';
  const normalized = normalizeEventCategory(categoryId);
  const cat = (categoryLookup as Map<string, (typeof EVENT_CATEGORIES)[number]>).get(normalized);
  if (cat) return `${cat.icon} ${cat.name}`;
  return categoryId.charAt(0).toUpperCase() + categoryId.slice(1);
}
