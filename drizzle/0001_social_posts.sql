CREATE TABLE "social_posts" (
	"id" serial PRIMARY KEY NOT NULL,
	"vehicle_id" integer NOT NULL,
	"channel" text NOT NULL,
	"status" text NOT NULL,
	"caption" text NOT NULL,
	"permalink" text,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "social_vehicle_idx" ON "social_posts" USING btree ("vehicle_id","channel");--> statement-breakpoint
CREATE UNIQUE INDEX "social_em_andamento_idx" ON "social_posts" USING btree ("vehicle_id","channel") WHERE status = 'publicando';