import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

/**
 * Goal → Project → Session, plus Weekly Plans, Daily Plans, and one-off
 * completed tasks. Calendar dates are stored as `date` values interpreted in
 * Asia/Ho_Chi_Minh; timestamps are stored with time zone.
 */

export const goals = pgTable(
  "goals",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    dueDate: date("due_date"),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
);

export const projects = pgTable(
  "projects",
  {
    id: serial("id").primaryKey(),
    goalId: integer("goal_id")
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    /** Optional external link; when set, the Project title opens it in a new tab. */
    url: text("url"),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("projects_goal_id_idx").on(table.goalId)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /**
     * Optional parent Session; any depth. A Subtask is an ordinary Session, so
     * it counts in Weekly Plans and statistics exactly like any other.
     */
    parentSessionId: integer("parent_session_id").references((): AnyPgColumn => sessions.id, {
      onDelete: "cascade",
    }),
    title: text("title").notNull(),
    notes: text("notes"),
    /** Optional external link; when set, the title opens it in a new tab. */
    url: text("url"),
    /** Single shared completion state for the Session. */
    status: varchar("status", { length: 16 }).notNull().default("open"),
    /** How heavy the Session is; Plan Tomorrow puts hard work first. */
    difficulty: varchar("difficulty", { length: 8 }).notNull().default("easy"),
    dueDate: date("due_date"),
    /** Actual completion time; cleared when the Session is reopened. */
    completedAt: timestamp("completed_at", { withTimezone: true }),
    /** Original user list order, used as the final ranking tie-breaker. */
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("sessions_project_id_idx").on(table.projectId),
    index("sessions_parent_session_id_idx").on(table.parentSessionId),
    check("sessions_status_check", sql`${table.status} in ('open', 'completed')`),
    check("sessions_difficulty_check", sql`${table.difficulty} in ('easy', 'medium', 'hard')`),
    check("sessions_no_self_parent_check", sql`${table.parentSessionId} is distinct from ${table.id}`),
  ],
);

export const weeklyPlans = pgTable(
  "weekly_plans",
  {
    id: serial("id").primaryKey(),
    /** Monday of the Monday–Sunday week, local calendar date. */
    weekStart: date("week_start").notNull(),
    status: varchar("status", { length: 16 }).notNull().default("open"),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("weekly_plans_week_start_key").on(table.weekStart),
    check("weekly_plans_status_check", sql`${table.status} in ('open', 'closed')`),
    check("weekly_plans_monday_check", sql`extract(isodow from ${table.weekStart}) = 1`),
  ],
);

export const weeklyPlanItems = pgTable(
  "weekly_plan_items",
  {
    id: serial("id").primaryKey(),
    weeklyPlanId: integer("weekly_plan_id")
      .notNull()
      .references(() => weeklyPlans.id, { onDelete: "cascade" }),
    sessionId: integer("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    /** Current confirmed weekday assignment. */
    plannedDate: date("planned_date").notNull(),
    position: integer("position").notNull().default(0),
    /** Explicit show-and-confirm acknowledgement of the current assignment. */
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    /** Membership removed before close; excluded from that plan's denominator. */
    removedAt: timestamp("removed_at", { withTimezone: true }),
    /** Frozen at close. */
    finalPlannedDate: date("final_planned_date"),
    finalCompletedAt: timestamp("final_completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("weekly_plan_items_plan_session_key").on(table.weeklyPlanId, table.sessionId),
    index("weekly_plan_items_plan_idx").on(table.weeklyPlanId),
    index("weekly_plan_items_session_idx").on(table.sessionId),
  ],
);

/** Confirmed planned-date changes, retained for history. */
export const weeklyPlanItemDateChanges = pgTable(
  "weekly_plan_item_date_changes",
  {
    id: serial("id").primaryKey(),
    weeklyPlanItemId: integer("weekly_plan_item_id")
      .notNull()
      .references(() => weeklyPlanItems.id, { onDelete: "cascade" }),
    fromDate: date("from_date"),
    toDate: date("to_date").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("weekly_plan_item_date_changes_item_idx").on(table.weeklyPlanItemId)],
);

export const dailyPlans = pgTable(
  "daily_plans",
  {
    id: serial("id").primaryKey(),
    planDate: date("plan_date").notNull(),
    status: varchar("status", { length: 16 }).notNull().default("draft"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("daily_plans_plan_date_key").on(table.planDate),
    check("daily_plans_status_check", sql`${table.status} in ('draft', 'confirmed')`),
  ],
);
export const dailyPlanItems = pgTable(
  "daily_plan_items",
  {
    id: serial("id").primaryKey(),
    dailyPlanId: integer("daily_plan_id")
      .notNull()
      .references(() => dailyPlans.id, { onDelete: "cascade" }),
    sessionId: integer("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    /** "primary" or "backup". */
    role: varchar("role", { length: 16 }).notNull(),
    position: integer("position").notNull().default(0),
    /** Concise, application-generated selection reason. */
    reason: text("reason").notNull(),
    /** Planned date at draft time, before any confirmed assignment. */
    plannedDateBefore: date("planned_date_before"),
    /** Set once the user confirms this item's move to the plan date. */
    assignedAt: timestamp("assigned_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("daily_plan_items_plan_session_key").on(table.dailyPlanId, table.sessionId),
    index("daily_plan_items_plan_idx").on(table.dailyPlanId),
    check("daily_plan_items_role_check", sql`${table.role} in ('primary', 'backup')`),
  ],
);

/** Completed task recorded outside GOAL and Weekly Plans. */
export const dailyExtraTasks = pgTable(
  "daily_extra_tasks",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    completedDate: date("completed_date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("daily_extra_tasks_completed_date_idx").on(table.completedDate)],
);

/** Single-row application settings marker; reserved for future local flags. */
export const appSettings = pgTable(
  "app_settings",
  {
    id: integer("id").primaryKey().default(1),
    timezone: text("timezone").notNull().default("Asia/Ho_Chi_Minh"),
    /** Guards the idempotent close of elapsed weeks. */
    lastWeekCloseCheck: timestamp("last_week_close_check", { withTimezone: true }),
    isInitialized: boolean("is_initialized").notNull().default(true),
  },
  (table) => [check("app_settings_single_row_check", sql`${table.id} = 1`)],
);
