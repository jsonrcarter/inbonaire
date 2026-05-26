-- Add edit history tables and isEdited/lastEditedAt flags for reviews, challenge comments, and vybs photos
-- Applied via drizzle-kit push; this file serves as a deployment reference

-- review_edit_history: snapshots of review text before each edit
CREATE TABLE IF NOT EXISTS review_edit_history (
  id serial PRIMARY KEY,
  review_id integer NOT NULL,
  previous_text text,
  edited_at timestamp DEFAULT now()
);

-- comment_edit_history: snapshots of challenge comment or vybs caption text before each edit
-- source distinguishes 'challenge' vs 'vybs' captions
CREATE TABLE IF NOT EXISTS comment_edit_history (
  id serial PRIMARY KEY,
  comment_id integer NOT NULL,
  source text NOT NULL DEFAULT 'challenge',
  previous_text text,
  edited_at timestamp DEFAULT now()
);

-- Add isEdited / lastEditedAt to reviews
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS is_edited boolean DEFAULT false;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS last_edited_at timestamp;

-- Add isEdited / lastEditedAt to challenge_comments
ALTER TABLE challenge_comments ADD COLUMN IF NOT EXISTS is_edited boolean DEFAULT false;
ALTER TABLE challenge_comments ADD COLUMN IF NOT EXISTS last_edited_at timestamp;

-- Add isEdited / lastEditedAt to event_photos (vybs captions)
ALTER TABLE event_photos ADD COLUMN IF NOT EXISTS is_edited boolean DEFAULT false;
ALTER TABLE event_photos ADD COLUMN IF NOT EXISTS last_edited_at timestamp;
