import { boolean, pgEnum, pgTable, real, text, timestamp } from "drizzle-orm/pg-core";

export const decorationType = pgEnum("decoration_type", ["ORNAMENT", "GIFT"]);

/** One wish on the tree: a hanging ball (ORNAMENT) or a gift box under it (GIFT). */
export const decorations = pgTable("decorations", {
  id: text("id").primaryKey(),
  senderName: text("sender_name").notNull(),
  message: text("message").notNull(),
  type: decorationType("type").notNull(),
  primaryColor: text("primary_color").notNull(),
  secondaryColor: text("secondary_color").notNull(),
  pattern: text("pattern").notNull(), // SOLID | STRIPED | POLKA | STAR
  // Client-downsampled 48x48 WebP/PNG data URL (<=25KB decoded), stored inline: zero extra services.
  stickerData: text("sticker_data"),
  hideName: boolean("hide_name").notNull().default(false),
  posX: real("pos_x").notNull(),
  posY: real("pos_y").notNull(),
  posZ: real("pos_z").notNull(),
  rotationY: real("rotation_y").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type DecorationRow = typeof decorations.$inferSelect;
export type NewDecorationRow = typeof decorations.$inferInsert;
