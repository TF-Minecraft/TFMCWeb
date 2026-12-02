-- The shared skin and drink cooldown starts when a code is submitted, not when it is made.
-- Denied submissions are deleted, so only submissions still on record start a clock.
ALTER TABLE login_codes ADD COLUMN submitted_at timestamptz;

UPDATE login_codes c
SET submitted_at = s.created_at
FROM skin_submissions s
WHERE s.code_id = c.id
  AND LOWER(c.scope) = 'skin';

UPDATE login_codes c
SET submitted_at = d.created_at
FROM drink_submissions d
WHERE d.code_id = c.id
  AND LOWER(c.scope) = 'drink';

CREATE INDEX login_codes_cooldown_idx
    ON login_codes (LOWER(player_uuid), submitted_at)
    WHERE submitted_at IS NOT NULL;
