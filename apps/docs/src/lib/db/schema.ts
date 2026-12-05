import { pgTable, text, varchar, timestamp, integer } from 'drizzle-orm/pg-core';

// Home page "love it / hate it" feedback. The only table the site still uses: accounts,
// licenses and the hosted TTS queue were removed when cursor.js became open source
// (see drizzle/0005_remove_commerce_and_accounts.sql).
export const feedbacks = pgTable('feedbacks', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  type: varchar('type', { length: 20 }).notNull(), // 'love', 'hate'
  message: text('message').notNull(),
  ipAddress: varchar('ip_address', { length: 45 }), // IPv4 / IPv6
  createdAt: timestamp('created_at').defaultNow(),
});
