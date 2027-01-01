-- Run once, after schema.sql: numbers for everyone who already had a ride of 1 km or more, in the order of their first one.
INSERT INTO early (user, at, seal) SELECT user, MIN(id), lower(hex(randomblob(16))) FROM rides WHERE json_extract(info, '$.m') >= 1000 AND NOT EXISTS (SELECT 1 FROM early) GROUP BY user ORDER BY MIN(id) LIMIT 100;
