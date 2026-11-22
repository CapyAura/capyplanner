CREATE TABLE "app_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"timezone" text DEFAULT 'Asia/Ho_Chi_Minh' NOT NULL,
	"last_week_close_check" timestamp with time zone,
	"is_initialized" boolean DEFAULT true NOT NULL,
	CONSTRAINT "app_settings_single_row_check" CHECK ("app_settings"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "daily_extra_tasks" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"completed_date" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_plan_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"daily_plan_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"role" varchar(16) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"reason" text NOT NULL,
	"planned_date_before" date,
	"assigned_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_plan_items_role_check" CHECK ("daily_plan_items"."role" in ('primary', 'backup'))
);
--> statement-breakpoint
CREATE TABLE "daily_plans" (
	"id" serial PRIMARY KEY NOT NULL,
	"plan_date" date NOT NULL,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_plans_status_check" CHECK ("daily_plans"."status" in ('draft', 'confirmed'))
);
--> statement-breakpoint
CREATE TABLE "goals" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"priority" integer DEFAULT 2 NOT NULL,
	"due_date" date,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goals_priority_check" CHECK ("goals"."priority" between 1 and 3)
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" serial PRIMARY KEY NOT NULL,
	"goal_id" integer NOT NULL,
	"title" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"title" text NOT NULL,
	"notes" text,
	"status" varchar(16) DEFAULT 'open' NOT NULL,
	"due_date" date,
	"completed_at" timestamp with time zone,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sessions_status_check" CHECK ("sessions"."status" in ('open', 'completed'))
);
--> statement-breakpoint
CREATE TABLE "weekly_plan_item_date_changes" (
	"id" serial PRIMARY KEY NOT NULL,
	"weekly_plan_item_id" integer NOT NULL,
	"from_date" date,
	"to_date" date NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "weekly_plan_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"weekly_plan_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"planned_date" date NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"confirmed_at" timestamp with time zone,
	"removed_at" timestamp with time zone,
	"final_planned_date" date,
	"final_completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "weekly_plans" (
	"id" serial PRIMARY KEY NOT NULL,
	"week_start" date NOT NULL,
	"status" varchar(16) DEFAULT 'open' NOT NULL,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "weekly_plans_status_check" CHECK ("weekly_plans"."status" in ('open', 'closed')),
	CONSTRAINT "weekly_plans_monday_check" CHECK (extract(isodow from "weekly_plans"."week_start") = 1)
);
--> statement-breakpoint
ALTER TABLE "daily_plan_items" ADD CONSTRAINT "daily_plan_items_daily_plan_id_daily_plans_id_fk" FOREIGN KEY ("daily_plan_id") REFERENCES "public"."daily_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_plan_items" ADD CONSTRAINT "daily_plan_items_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_plan_item_date_changes" ADD CONSTRAINT "weekly_plan_item_date_changes_weekly_plan_item_id_weekly_plan_items_id_fk" FOREIGN KEY ("weekly_plan_item_id") REFERENCES "public"."weekly_plan_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_plan_items" ADD CONSTRAINT "weekly_plan_items_weekly_plan_id_weekly_plans_id_fk" FOREIGN KEY ("weekly_plan_id") REFERENCES "public"."weekly_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_plan_items" ADD CONSTRAINT "weekly_plan_items_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "daily_extra_tasks_completed_date_idx" ON "daily_extra_tasks" USING btree ("completed_date");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_plan_items_plan_session_key" ON "daily_plan_items" USING btree ("daily_plan_id","session_id");--> statement-breakpoint
CREATE INDEX "daily_plan_items_plan_idx" ON "daily_plan_items" USING btree ("daily_plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_plans_plan_date_key" ON "daily_plans" USING btree ("plan_date");--> statement-breakpoint
CREATE INDEX "projects_goal_id_idx" ON "projects" USING btree ("goal_id");--> statement-breakpoint
CREATE INDEX "sessions_project_id_idx" ON "sessions" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "weekly_plan_item_date_changes_item_idx" ON "weekly_plan_item_date_changes" USING btree ("weekly_plan_item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "weekly_plan_items_plan_session_key" ON "weekly_plan_items" USING btree ("weekly_plan_id","session_id");--> statement-breakpoint
CREATE INDEX "weekly_plan_items_plan_idx" ON "weekly_plan_items" USING btree ("weekly_plan_id");--> statement-breakpoint
CREATE INDEX "weekly_plan_items_session_idx" ON "weekly_plan_items" USING btree ("session_id");--> statement-breakpoint
CREATE UNIQUE INDEX "weekly_plans_week_start_key" ON "weekly_plans" USING btree ("week_start");
--> statement-breakpoint
INSERT INTO "app_settings" ("id") VALUES (1) ON CONFLICT ("id") DO NOTHING;
