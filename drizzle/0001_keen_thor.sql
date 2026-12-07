ALTER TABLE "master_cv" ADD COLUMN "template_id" text DEFAULT 'classic-clean' NOT NULL;--> statement-breakpoint
ALTER TABLE "master_cv" ADD COLUMN "style_config" jsonb;