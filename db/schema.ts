import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const properties = sqliteTable('properties', {
  id: text('id').primaryKey(), data: text('data').notNull(), priceCents: integer('price_cents'),
  priceVisibility: text('price_visibility').notNull().default('on_request'),
  status: text('status').notNull().default('draft'), version: integer('version').notNull().default(1),
  updatedAt: text('updated_at').notNull(),
});
export const settings = sqliteTable('settings', { key: text('key').primaryKey(), value: text('value').notNull() });
export const admins = sqliteTable('admins', { userId: text('user_id').primaryKey(), email: text('email').notNull(), createdAt: text('created_at').notNull() });
export const leads = sqliteTable('leads', {
  id: text('id').primaryKey(), brand: text('brand').notNull(), propertyId: text('property_id'),
  payload: text('payload').notNull(), status: text('status').notNull().default('pending'),
  attempts: integer('attempts').notNull().default(0), error: text('error'),
  createdAt: text('created_at').notNull(), sentAt: text('sent_at'),
});

export * from "./auth-schema";
