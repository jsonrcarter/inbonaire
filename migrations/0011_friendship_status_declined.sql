-- Add DECLINED status to friendship_status enum
-- Required for decline/cancel friend request flows
ALTER TYPE friendship_status ADD VALUE IF NOT EXISTS 'DECLINED';

-- Deduplicate any bidirectional friendship pairs before creating the canonical unique index.
-- Keeps the most recently created record for each canonical (LEAST, GREATEST) pair.
-- This guards against historical data from the A→B / B→A duplicate bug.
DELETE FROM friendships
WHERE id NOT IN (
  SELECT DISTINCT ON (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id))
    id
  FROM friendships
  ORDER BY LEAST(requester_id, addressee_id),
           GREATEST(requester_id, addressee_id),
           id DESC
);

-- Add bidirectional canonical-pair unique index on friendships.
-- Prevents duplicate records when A sends to B and B sends to A simultaneously.
-- LEAST/GREATEST normalizes direction so (A,B) == (B,A) at the DB level.
CREATE UNIQUE INDEX IF NOT EXISTS unique_friendship_pair
  ON friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));
