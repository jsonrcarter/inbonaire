BEGIN;

DELETE FROM business_employees WHERE user_id IN (107, 108);
DELETE FROM notification_preferences WHERE user_id IN (107, 108);
DELETE FROM business_accounts WHERE user_id IN (107, 108);
DELETE FROM bookings WHERE user_id IN (107, 108);
DELETE FROM user_feedback WHERE user_id IN (107, 108);
DELETE FROM reviews WHERE user_id IN (107, 108);
DELETE FROM messages WHERE sender_id IN (107, 108);
DELETE FROM businesses WHERE owner_id IN (107, 108);
DELETE FROM users WHERE id IN (107, 108);

SET session_replication_role = 'replica';

UPDATE users SET id = 9998 WHERE id = 1;
UPDATE businesses SET owner_id = 9998 WHERE owner_id = 1;
UPDATE notification_preferences SET user_id = 9998 WHERE user_id = 1;
UPDATE messages SET sender_id = 9998 WHERE sender_id = 1;
UPDATE business_accounts SET user_id = 9998 WHERE user_id = 1;
UPDATE reviews SET user_id = 9998 WHERE user_id = 1;
UPDATE business_employees SET user_id = 9998 WHERE user_id = 1;

UPDATE users SET id = 2 WHERE id = 0;
UPDATE businesses SET owner_id = 2 WHERE owner_id = 0;
UPDATE notification_preferences SET user_id = 2 WHERE user_id = 0;
UPDATE messages SET sender_id = 2 WHERE sender_id = 0;
UPDATE business_accounts SET user_id = 2 WHERE user_id = 0;
UPDATE reviews SET user_id = 2 WHERE user_id = 0;
UPDATE business_employees SET user_id = 2 WHERE user_id = 0;

UPDATE users SET id = 0 WHERE id = 9998;
UPDATE businesses SET owner_id = 0 WHERE owner_id = 9998;
UPDATE notification_preferences SET user_id = 0 WHERE user_id = 9998;
UPDATE messages SET sender_id = 0 WHERE sender_id = 9998;
UPDATE business_accounts SET user_id = 0 WHERE user_id = 9998;
UPDATE reviews SET user_id = 0 WHERE user_id = 9998;
UPDATE business_employees SET user_id = 0 WHERE user_id = 9998;

UPDATE users SET id = 1 WHERE id = 109;
UPDATE businesses SET owner_id = 1 WHERE owner_id = 109;
UPDATE notification_preferences SET user_id = 1 WHERE user_id = 109;
UPDATE messages SET sender_id = 1 WHERE sender_id = 109;
UPDATE business_accounts SET user_id = 1 WHERE user_id = 109;
UPDATE reviews SET user_id = 1 WHERE user_id = 109;
UPDATE business_employees SET user_id = 1 WHERE user_id = 109;

SET session_replication_role = 'origin';

SELECT setval('users_id_seq', 3, false);

ALTER TABLE users DROP COLUMN IF EXISTS profile_number;

COMMIT;
