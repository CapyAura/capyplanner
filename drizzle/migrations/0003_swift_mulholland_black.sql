ALTER TABLE "goals" DROP CONSTRAINT "goals_priority_check";--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "difficulty" varchar(8) DEFAULT 'medium' NOT NULL;--> statement-breakpoint
ALTER TABLE "goals" DROP COLUMN "priority";--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_difficulty_check" CHECK ("sessions"."difficulty" in ('easy', 'medium', 'hard'));