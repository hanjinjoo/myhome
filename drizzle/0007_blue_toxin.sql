ALTER TABLE `habit_proofs` ADD `status` text DEFAULT 'legacy' NOT NULL;--> statement-breakpoint
ALTER TABLE `habit_proofs` ADD `digest` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `habit_proofs` ADD `reviewer` text DEFAULT '' NOT NULL;