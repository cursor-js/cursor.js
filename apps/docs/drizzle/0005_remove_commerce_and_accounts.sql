-- cursor.js is open source: no accounts, no licenses, no hosted TTS queue.
-- Drops the tables that only those features used. Only "feedbacks" remains.
-- Take a Neon snapshot before applying; this deletes the data in these tables.
DROP TABLE IF EXISTS "tts_requests";--> statement-breakpoint
DROP TABLE IF EXISTS "tts_cache";--> statement-breakpoint
DROP TABLE IF EXISTS "licenses";--> statement-breakpoint
DROP TABLE IF EXISTS "session";--> statement-breakpoint
DROP TABLE IF EXISTS "account";--> statement-breakpoint
DROP TABLE IF EXISTS "verification";--> statement-breakpoint
DROP TABLE IF EXISTS "user";
