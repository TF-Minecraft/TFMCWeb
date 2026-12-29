-- Players' edits to their live drinks. The live drink_submissions row stays as it is
-- until staff approve an edit. Rows are the usage history, so they have no foreign key
-- and outlive the drink; a deleted drink's id can be used again by a new one.

CREATE TABLE drink_edits (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    drink_id text COLLATE "C" NOT NULL,
    player_uuid text COLLATE "C" NOT NULL,
    discord_user_id text COLLATE "C",
    recipe_before jsonb NOT NULL,
    recipe_after jsonb NOT NULL,
    -- closed: the drink was revoked while the edit waited.
    status text COLLATE "C" NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'denied', 'closed')),
    deny_reason text COLLATE "C",
    created_at timestamptz NOT NULL,
    reviewed_at timestamptz,
    CHECK ((status = 'pending') = (reviewed_at IS NULL))
);

CREATE UNIQUE INDEX drink_edits_one_waiting_idx ON drink_edits (drink_id) WHERE status = 'pending';
CREATE INDEX drink_edits_drink_idx ON drink_edits (drink_id, created_at);
CREATE INDEX drink_edits_player_idx ON drink_edits (LOWER(player_uuid), created_at);
