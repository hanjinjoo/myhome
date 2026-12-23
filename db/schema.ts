import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const familyMoods=sqliteTable('family_moods',{member:text('member').primaryKey(),day:text('day').notNull(),mood:text('mood').notNull(),updated:integer('updated').notNull()});
export const posts = sqliteTable('posts', { id: text('id').primaryKey(), author: text('author').notNull(), owner: text('owner').notNull(), body: text('body').notNull(), category: text('category').notNull(), photo: text('photo'), created: integer('created').notNull() });
export const comments = sqliteTable('comments', { id: text('id').primaryKey(), post: text('post').notNull(), author: text('author').notNull(), body: text('body').notNull(), created: integer('created').notNull() });
export const hearts = sqliteTable('hearts', { id: text('id').primaryKey(), post: text('post').notNull(), owner: text('owner').notNull() });
export const events = sqliteTable('events', {
 id: text('id').primaryKey(), owner: text('owner').notNull(), title: text('title').notNull(),
 date: text('date').notNull(), endDate: text('end_date').notNull(), time: text('time').notNull(),
 endTime: text('end_time').notNull(), allDay: integer('all_day').notNull(), category: text('category').notNull(),
 location: text('location').notNull(), note: text('note').notNull(), author: text('author').notNull(),
 participants: text('participants').notNull().default('[]'), repeat: text('repeat').notNull().default('none'), created: integer('created').notNull(), updated: integer('updated').notNull(), deleted: integer('deleted').notNull().default(0),
});


export const habitGoals = sqliteTable('habit_goals', {
 id:text('id').primaryKey(), goal:text('goal').notNull(), guide:text('guide').notNull(), owner:text('owner').notNull()
});
export const habitProofs = sqliteTable('habit_proofs', {
 status:text('status').notNull().default('legacy'), digest:text('digest').notNull().default(''), reviewer:text('reviewer').notNull().default(''),
 id:text('id').primaryKey(), goal:text('goal').notNull(), photo:text('photo').notNull(),
 memo:text('memo').notNull(), owner:text('owner').notNull(), created:integer('created').notNull(), revision:text('revision').notNull()
});
export const prizes=sqliteTable('habit_prizes',{
 month:text('month').primaryKey(), title:text('title').notNull(), sponsor:text('sponsor').notNull(),
 photo:text('photo').notNull(), owner:text('owner').notNull(), revision:text('revision').notNull()
});
export const scores=sqliteTable('habit_scores',{
 id:text('id').primaryKey(), points:integer('points').notNull()
});
