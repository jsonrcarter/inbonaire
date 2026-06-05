/**
 * Returns true when the business has an active inBonaire Business Pro subscription.
 * `'INBONAIRE_TEAMS'` is the DB enum value for Business Pro.
 */
export function isBusinessPro(subscriptionType?: string | null): boolean {
  return subscriptionType === 'INBONAIRE_TEAMS';
}
