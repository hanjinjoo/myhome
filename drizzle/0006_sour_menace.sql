CREATE TABLE `habit_prizes` (
	`month` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`sponsor` text NOT NULL,
	`photo` text NOT NULL,
	`owner` text NOT NULL,
	`revision` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `habit_scores` (
	`id` text PRIMARY KEY NOT NULL,
	`points` integer NOT NULL
);
