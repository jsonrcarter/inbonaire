/**
 * Firestore Security Rules Tests
 *
 * Run with the Firebase Local Emulator Suite:
 *   firebase emulators:start --only firestore
 *   node firestore.test.rules.js
 *
 * Or with Jest:
 *   npx jest firestore.test.rules.js
 *
 * Install dev dependency:
 *   pnpm add -D @firebase/rules-unit-testing firebase
 */

const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const fs = require('fs');
const path = require('path');

const PROJECT_ID = 'inbonaire-test';
const RULES_PATH = path.resolve(__dirname, 'firestore.rules');

let testEnv;

async function setup() {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync(RULES_PATH, 'utf8'),
      host: 'localhost',
      port: 8080,
    },
  });
}

async function teardown() {
  await testEnv.cleanup();
}

async function seedDoc(collection, docId, data) {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const parts = collection.split('/');
    let ref = ctx.firestore();
    for (let i = 0; i < parts.length; i += 2) {
      if (i + 1 < parts.length) {
        ref = ref.collection(parts[i]).doc(parts[i + 1]);
      } else {
        ref = ref.collection(parts[i]);
      }
    }
    await ref.doc(docId).set(data);
  });
}

async function runTests() {
  await setup();

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✓ ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ ${name}: ${err.message}`);
      failed++;
    }
  }

  // ── Seed test data ──────────────────────────────────────────────────────────
  const now = new Date().toISOString();

  await seedDoc('businesses', 'biz1', {
    name: 'Test Business', ownerId: 'owner1', type: 'restaurant',
    openStatus: 'open', rating: 4.5, ratingCount: 10,
    premiumStatus: false, menuCategories: [], serviceCategories: [],
    productCategories: [], specialDeals: [], happyHours: [], createdAt: now,
  });

  await seedDoc('conversations', 'conv1', {
    participantUids: ['user1', 'user2'], createdAt: now,
  });

  await seedDoc('conversations/conv1/messages', 'msg1', {
    senderId: 'user1', message: 'Hello', timestamp: now,
  });

  await seedDoc('teamChat/biz1/messages', 'tmsg1', {
    senderId: 'owner1', message: 'Team update', timestamp: now,
  });

  await seedDoc('poolShares', 'pool1', {
    title: 'Test Pool', ownerId: 'user1',
    participants: ['user1', 'user2'],
    contributionAmount: 10, totalTarget: 100, currentAmount: 20,
    status: 'active', payments: [], createdAt: now,
  });

  await seedDoc('poolShares/pool1/participants', 'user1', {
    userId: 'user1', amount: 20, joinedAt: now,
  });

  await seedDoc('orders', 'ord1', { userId: 'user1', total: 29.99, status: 'COMPLETED' });
  await seedDoc('walletTransactions', 'tx1', { userId: 'user1', amount: 10, type: 'CREDIT' });
  await seedDoc('payments', 'pay1', { userId: 'user1', amount: 29.99, status: 'PAID' });
  await seedDoc('securityAuditLogs', 'log1', { action: 'LOGIN', userId: 'user1', createdAt: now });
  await seedDoc('presence', 'user1', { online: true, lastSeen: now });
  await seedDoc('communityChallenges', 'ch1', { title: 'Swim Challenge', businessId: 'biz1' });
  await seedDoc('communityChallenges/ch1/comments', 'cmt1', { userId: 'user1', text: 'Nice!' });
  await seedDoc('communityChallenges/ch1/likes', 'user1', { liked: true });
  await seedDoc('events', 'ev1', { title: 'Beach Party', businessId: 'biz1' });
  await seedDoc('events/ev1/ratings', 'user1', { rating: 5 });
  await seedDoc('userNotifications/user1/notifications', 'notif1', { message: 'Hello', isRead: false, createdAt: now });

  // ── Context helpers ─────────────────────────────────────────────────────────
  const unauthed = testEnv.unauthenticatedContext();
  const user1 = testEnv.authenticatedContext('user1');
  const user2 = testEnv.authenticatedContext('user2');
  const user3 = testEnv.authenticatedContext('user3');
  const owner1 = testEnv.authenticatedContext('owner1');
  const admin = testEnv.authenticatedContext('admin1', { role: 'ADMIN' });
  const support = testEnv.authenticatedContext('sup1', { role: 'SUPPORT' });

  // ── Businesses (public read) ────────────────────────────────────────────────
  console.log('\nBusinesses:');
  await test('unauthenticated can read business', async () => {
    await assertSucceeds(unauthed.firestore().doc('businesses/biz1').get());
  });
  await test('anyone can read business', async () => {
    await assertSucceeds(user3.firestore().doc('businesses/biz1').get());
  });
  await test('nobody can write businesses', async () => {
    await assertFails(user1.firestore().doc('businesses/biz2').set({ name: 'Fake' }));
  });

  // ── Orders (owner-scoped) ───────────────────────────────────────────────────
  console.log('\nOrders:');
  await test('order owner can read their order', async () => {
    await assertSucceeds(user1.firestore().doc('orders/ord1').get());
  });
  await test('support can read any order', async () => {
    await assertSucceeds(support.firestore().doc('orders/ord1').get());
  });
  await test('other user cannot read order', async () => {
    await assertFails(user3.firestore().doc('orders/ord1').get());
  });
  await test('nobody can write orders', async () => {
    await assertFails(user1.firestore().doc('orders/ord2').set({ userId: 'user1', total: 0 }));
  });

  // ── Wallet transactions (owner-scoped) ─────────────────────────────────────
  console.log('\nWallet transactions:');
  await test('tx owner can read their transaction', async () => {
    await assertSucceeds(user1.firestore().doc('walletTransactions/tx1').get());
  });
  await test('non-owner cannot read wallet tx', async () => {
    await assertFails(user3.firestore().doc('walletTransactions/tx1').get());
  });
  await test('admin can read wallet tx', async () => {
    await assertSucceeds(admin.firestore().doc('walletTransactions/tx1').get());
  });
  await test('nobody can write wallet transactions', async () => {
    await assertFails(user1.firestore().doc('walletTransactions/tx2').set({ userId: 'user1', amount: 99 }));
  });

  // ── Payments (owner-scoped) ─────────────────────────────────────────────────
  console.log('\nPayments:');
  await test('payment owner can read their payment', async () => {
    await assertSucceeds(user1.firestore().doc('payments/pay1').get());
  });
  await test('non-owner cannot read payment', async () => {
    await assertFails(user3.firestore().doc('payments/pay1').get());
  });

  // ── Security audit logs (admin-only) ───────────────────────────────────────
  console.log('\nSecurity audit logs:');
  await test('admin can read audit logs', async () => {
    await assertSucceeds(admin.firestore().doc('securityAuditLogs/log1').get());
  });
  await test('regular user cannot read audit logs', async () => {
    await assertFails(user1.firestore().doc('securityAuditLogs/log1').get());
  });
  await test('support cannot read audit logs', async () => {
    await assertFails(support.firestore().doc('securityAuditLogs/log1').get());
  });
  await test('nobody can write audit logs', async () => {
    await assertFails(admin.firestore().doc('securityAuditLogs/log2').set({ action: 'FAKE' }));
  });

  // ── Presence (authenticated reads, owner writes) ────────────────────────────
  console.log('\nPresence:');
  await test('authenticated user can read presence', async () => {
    await assertSucceeds(user2.firestore().doc('presence/user1').get());
  });
  await test('unauthenticated cannot read presence', async () => {
    await assertFails(unauthed.firestore().doc('presence/user1').get());
  });
  await test('user can update their own presence', async () => {
    await assertSucceeds(user1.firestore().doc('presence/user1').set({ online: false }));
  });
  await test('user cannot update another\'s presence', async () => {
    await assertFails(user2.firestore().doc('presence/user1').set({ online: false }));
  });

  // ── Conversations (participant-scoped) ─────────────────────────────────────
  console.log('\nConversations:');
  await test('conversation participant can read', async () => {
    await assertSucceeds(user1.firestore().doc('conversations/conv1').get());
  });
  await test('non-participant cannot read conversation', async () => {
    await assertFails(user3.firestore().doc('conversations/conv1').get());
  });
  await test('admin can read any conversation', async () => {
    await assertSucceeds(admin.firestore().doc('conversations/conv1').get());
  });

  // ── Conversation messages (participant-scoped) ─────────────────────────────
  console.log('\nConversation messages:');
  await test('participant can read messages', async () => {
    await assertSucceeds(user1.firestore().doc('conversations/conv1/messages/msg1').get());
  });
  await test('non-participant cannot read messages', async () => {
    await assertFails(user3.firestore().doc('conversations/conv1/messages/msg1').get());
  });
  await test('participant can create message as self', async () => {
    await assertSucceeds(user1.firestore().doc('conversations/conv1/messages/msg2').set({
      senderId: 'user1', message: 'Hi', timestamp: now,
    }));
  });
  await test('participant cannot spoof senderId', async () => {
    await assertFails(user2.firestore().doc('conversations/conv1/messages/msg3').set({
      senderId: 'user1', message: 'Spoof', timestamp: now,
    }));
  });

  // ── Team chat (owner + admin only) ─────────────────────────────────────────
  console.log('\nTeam chat:');
  await test('business owner can read team chat', async () => {
    await assertSucceeds(owner1.firestore().doc('teamChat/biz1/messages/tmsg1').get());
  });
  await test('admin can read team chat', async () => {
    await assertSucceeds(admin.firestore().doc('teamChat/biz1/messages/tmsg1').get());
  });
  await test('random authenticated user cannot read team chat', async () => {
    await assertFails(user3.firestore().doc('teamChat/biz1/messages/tmsg1').get());
  });
  await test('nobody can write team chat', async () => {
    await assertFails(owner1.firestore().doc('teamChat/biz1/messages/tmsg2').set({ message: 'Hi' }));
  });

  // ── Community challenges (public) ───────────────────────────────────────────
  console.log('\nCommunity challenges:');
  await test('unauthenticated can read challenges', async () => {
    await assertSucceeds(unauthed.firestore().doc('communityChallenges/ch1').get());
  });
  await test('nobody can write challenges', async () => {
    await assertFails(admin.firestore().doc('communityChallenges/ch2').set({ title: 'Fake' }));
  });

  // ── Challenge comments (public read, owner create) ─────────────────────────
  console.log('\nChallenge comments:');
  await test('anyone can read comments', async () => {
    await assertSucceeds(unauthed.firestore().doc('communityChallenges/ch1/comments/cmt1').get());
  });
  await test('authenticated user can create their own comment', async () => {
    await assertSucceeds(user1.firestore().doc('communityChallenges/ch1/comments/cmt2').set({
      userId: 'user1', text: 'Great!',
    }));
  });
  await test('user cannot create comment with wrong userId', async () => {
    await assertFails(user2.firestore().doc('communityChallenges/ch1/comments/cmt3').set({
      userId: 'user1', text: 'Fake',
    }));
  });

  // ── Challenge likes (owner write) ───────────────────────────────────────────
  console.log('\nChallenge likes:');
  await test('anyone can read likes', async () => {
    await assertSucceeds(unauthed.firestore().doc('communityChallenges/ch1/likes/user1').get());
  });
  await test('user can toggle their own like', async () => {
    await assertSucceeds(user1.firestore().doc('communityChallenges/ch1/likes/user1').set({ liked: false }));
  });
  await test('user cannot write another user\'s like', async () => {
    await assertFails(user2.firestore().doc('communityChallenges/ch1/likes/user1').set({ liked: false }));
  });

  // ── Events (public) ─────────────────────────────────────────────────────────
  console.log('\nEvents:');
  await test('unauthenticated can read events', async () => {
    await assertSucceeds(unauthed.firestore().doc('events/ev1').get());
  });
  await test('nobody can write events', async () => {
    await assertFails(user1.firestore().doc('events/ev2').set({ title: 'Fake' }));
  });

  // ── Event ratings (owner write) ─────────────────────────────────────────────
  console.log('\nEvent ratings:');
  await test('anyone can read event ratings', async () => {
    await assertSucceeds(unauthed.firestore().doc('events/ev1/ratings/user1').get());
  });
  await test('user can write their own rating', async () => {
    await assertSucceeds(user1.firestore().doc('events/ev1/ratings/user1').set({ rating: 4 }));
  });
  await test('user cannot write another\'s rating', async () => {
    await assertFails(user2.firestore().doc('events/ev1/ratings/user1').set({ rating: 1 }));
  });

  // ── Pool shares (owner + participant-scoped) ────────────────────────────────
  console.log('\nPool shares:');
  await test('pool owner can read pool share', async () => {
    await assertSucceeds(user1.firestore().doc('poolShares/pool1').get());
  });
  await test('pool participant can read pool share', async () => {
    await assertSucceeds(user2.firestore().doc('poolShares/pool1').get());
  });
  await test('non-participant cannot read pool share', async () => {
    await assertFails(user3.firestore().doc('poolShares/pool1').get());
  });
  await test('nobody can write pool share', async () => {
    await assertFails(user1.firestore().doc('poolShares/pool2').set({ title: 'Evil Pool' }));
  });

  // ── Pool share participants subcollection ────────────────────────────────────
  console.log('\nPool share participants:');
  await test('participant can read their own entry', async () => {
    await assertSucceeds(user1.firestore().doc('poolShares/pool1/participants/user1').get());
  });
  await test('non-participant cannot read another user\'s participant entry', async () => {
    await assertFails(user3.firestore().doc('poolShares/pool1/participants/user1').get());
  });
  await test('admin can read participants', async () => {
    await assertSucceeds(admin.firestore().doc('poolShares/pool1/participants/user1').get());
  });

  // ── User notifications (owner-only) ────────────────────────────────────────
  console.log('\nUser notifications:');
  await test('user can read their own notifications', async () => {
    await assertSucceeds(user1.firestore().doc('userNotifications/user1/notifications/notif1').get());
  });
  await test('user cannot read another user\'s notifications', async () => {
    await assertFails(user2.firestore().doc('userNotifications/user1/notifications/notif1').get());
  });
  await test('user can mark notification as read', async () => {
    await assertSucceeds(user1.firestore().doc('userNotifications/user1/notifications/notif1').update({ isRead: true }));
  });
  await test('user cannot update notification fields other than isRead', async () => {
    await assertFails(user1.firestore().doc('userNotifications/user1/notifications/notif1').update({ message: 'Tampered!' }));
  });

  // ── Catch-all: deny unknown paths ───────────────────────────────────────────
  console.log('\nCatch-all deny:');
  await test('unauthenticated cannot read unknown collections', async () => {
    await assertFails(unauthed.firestore().doc('unknownCollection/doc1').get());
  });
  await test('authenticated cannot read unknown collections', async () => {
    await assertFails(user1.firestore().doc('unknownCollection/doc1').get());
  });
  await test('admin cannot write unknown collections', async () => {
    await assertFails(admin.firestore().doc('unknownCollection/doc1').set({ data: true }));
  });

  await teardown();

  console.log(`\n${'─'.repeat(50)}`);
  console.log(`  ${passed} passed  ${failed} failed`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('\nTest suite error:', err);
  process.exit(1);
});
