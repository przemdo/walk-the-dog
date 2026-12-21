CREATE TABLE "chore" (
	"id" text PRIMARY KEY NOT NULL,
	"family_id" text NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chore_family_kind_unique" UNIQUE("family_id","kind")
);
--> statement-breakpoint
CREATE TABLE "chore_assignment" (
	"chore_id" text NOT NULL,
	"weekday" smallint NOT NULL,
	"time_of_day" text NOT NULL,
	"member_id" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chore_assignment_pk" PRIMARY KEY("chore_id","weekday","time_of_day"),
	CONSTRAINT "chore_assignment_weekday_check" CHECK ("chore_assignment"."weekday" between 1 and 7),
	CONSTRAINT "chore_assignment_time_of_day_check" CHECK ("chore_assignment"."time_of_day" in ('morning', 'afternoon', 'evening'))
);
--> statement-breakpoint
ALTER TABLE "chore" ADD CONSTRAINT "chore_family_id_family_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."family"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chore_assignment" ADD CONSTRAINT "chore_assignment_chore_id_chore_id_fk" FOREIGN KEY ("chore_id") REFERENCES "public"."chore"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chore_assignment" ADD CONSTRAINT "chore_assignment_member_id_family_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."family_member"("id") ON DELETE cascade ON UPDATE no action;