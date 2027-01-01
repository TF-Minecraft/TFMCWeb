-- The feedback box (src/feedback). Dates only, never a time: an exact time next to the
-- visitor log could tell who wrote an anonymous message. Database Studio's login gets no
-- access to feedback_* (studio_role.py) and previews never copy it (preview.py).

CREATE TABLE feedback_messages (
    id text COLLATE "C" PRIMARY KEY,
    kind text COLLATE "C" NOT NULL CHECK (kind IN ('bug', 'idea', 'question', 'complaint')),
    audience text COLLATE "C" NOT NULL CHECK (audience IN ('all', 'picked')),
    -- anonymous: nothing about the sender. typed: a name nobody checked. linked: the linked player's name.
    sender_kind text COLLATE "C" NOT NULL CHECK (sender_kind IN ('anonymous', 'typed', 'linked')),
    sender_name text COLLATE "C",
    -- Bug reports only: where it happened and how to make it happen again.
    place text COLLATE "C",
    steps text COLLATE "C",
    -- SHA-256 of the reply code; the code itself is shown once and never stored.
    code_hash text COLLATE "C" NOT NULL UNIQUE,
    sent_on date NOT NULL,
    last_activity_on date NOT NULL,
    closed_on date,
    closed_by bigint REFERENCES users(id) ON DELETE SET NULL,
    spam boolean NOT NULL DEFAULT false,
    -- The newest entry by the sender that staff could see when they last replied or closed.
    handled_seq integer NOT NULL DEFAULT 0,
    CHECK ((sender_kind = 'anonymous') = (sender_name IS NULL))
);

-- The text, then every reply and answer in order.
CREATE TABLE feedback_entries (
    message_id text COLLATE "C" NOT NULL REFERENCES feedback_messages(id) ON DELETE CASCADE,
    seq integer NOT NULL,
    author text COLLATE "C" NOT NULL CHECK (author IN ('sender', 'staff')),
    staff_user_id bigint REFERENCES users(id) ON DELETE SET NULL,
    sent_on date NOT NULL,
    body text COLLATE "C" NOT NULL,
    PRIMARY KEY (message_id, seq),
    CHECK (author = 'staff' OR staff_user_id IS NULL)
);

-- Who may read a message, fixed when it is sent.
CREATE TABLE feedback_readers (
    message_id text COLLATE "C" NOT NULL REFERENCES feedback_messages(id) ON DELETE CASCADE,
    user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (message_id, user_id)
);

CREATE INDEX feedback_readers_user_idx ON feedback_readers (user_id);

-- The last day the Discord bot told each target ('channel' or a Discord id) about new messages.
CREATE TABLE feedback_notices (
    target text COLLATE "C" PRIMARY KEY,
    last_on date NOT NULL
);

REVOKE ALL ON feedback_messages, feedback_entries, feedback_readers, feedback_notices FROM PUBLIC;
