-- The one thing a supporter chose to show on their shared Wrapped page, such as
-- 'skin:12ab' or 'drink:34cd'. Null, as it starts, shows none.

ALTER TABLE wrapped_shares ADD COLUMN item text COLLATE "C" CHECK (length(item) <= 200);
