CREATE TABLE `app_settings` (
	`id` integer PRIMARY KEY,
	`theme` text DEFAULT 'system' NOT NULL,
	CONSTRAINT "app_settings_singleton_check" CHECK("id" = 1),
	CONSTRAINT "app_settings_theme_check" CHECK("theme" IN ('system', 'light', 'dark'))
);
