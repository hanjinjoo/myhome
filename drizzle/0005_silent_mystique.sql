CREATE TABLE `habit_goals` (
	`id` text PRIMARY KEY NOT NULL,
	`goal` text NOT NULL,
	`guide` text NOT NULL,
	`owner` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `habit_proofs` (
	`id` text PRIMARY KEY NOT NULL,
	`goal` text NOT NULL,
	`photo` text NOT NULL,
	`memo` text NOT NULL,
	`owner` text NOT NULL,
	`created` integer NOT NULL,
	`revision` text NOT NULL
);
