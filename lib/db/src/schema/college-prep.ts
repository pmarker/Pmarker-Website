import { createInsertSchema } from "drizzle-zod";
import { integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const collegePrepUsers = pgTable("college_prep_users", {
  clerkUserId: text("clerk_user_id").primaryKey(),
  stripeCustomerId: text("stripe_customer_id").unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const collegePrepWorkspaces = pgTable("college_prep_workspaces", {
  userId: text("user_id")
    .primaryKey()
    .references(() => collegePrepUsers.clerkUserId, { onDelete: "cascade" }),
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const collegePrepTestAccessGrants = pgTable("college_prep_test_access_grants", {
  userId: text("user_id")
    .primaryKey()
    .references(() => collegePrepUsers.clerkUserId, { onDelete: "cascade" }),
  codeFingerprint: text("code_fingerprint").notNull(),
  grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
});

export const collegePrepCodeAttempts = pgTable("college_prep_code_attempts", {
  userId: text("user_id")
    .primaryKey()
    .references(() => collegePrepUsers.clerkUserId, { onDelete: "cascade" }),
  attemptCount: integer("attempt_count").notNull().default(0),
  windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCollegePrepUserSchema = createInsertSchema(collegePrepUsers).omit({
  createdAt: true,
  updatedAt: true,
});
export const insertCollegePrepWorkspaceSchema = createInsertSchema(collegePrepWorkspaces).omit({
  updatedAt: true,
});

export type CollegePrepUser = typeof collegePrepUsers.$inferSelect;
export type CollegePrepWorkspace = typeof collegePrepWorkspaces.$inferSelect;
