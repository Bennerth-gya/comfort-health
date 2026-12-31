// Moves base64 images out of the database into Supabase Storage.
// Dry run:  node scripts/migrate-base64-images.mjs
// Apply:    node scripts/migrate-base64-images.mjs --apply
// Needs DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local or .env.
import { createHash } from "node:crypto";
import { appendFileSync } from "node:fs";
import { config } from "dotenv";
import pg from "pg";
import { createClient } from "@supabase/supabase-js";

config({ path: [".env.local", ".env"] });
const apply = process.argv.includes("--apply");
const BUCKET = "product-images";
const COLUMNS = [
  ["product", "imageUrl"],
  ["order_item", "imageUrl"],
  ["HeroSlide", "imageUrl"],
  ["bundle", "imageUrl"],
  ["health_article", "coverImage"],
  ["support_message", "productImage"],
];

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const storage = apply
  ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY).storage
  : null;
if (apply) await storage.createBucket(BUCKET, { public: true }); // no-op if it exists

for (const [table, column] of COLUMNS) {
  const { rows } = await db.query(
    `SELECT id FROM "${table}" WHERE "${column}" LIKE 'data:image/%'`,
  );
  console.log(`${table}.${column}: ${rows.length} base64 image(s)`);
  if (!apply) continue;

  for (const { id } of rows) {
    const found = await db.query(`SELECT "${column}" AS v FROM "${table}" WHERE id = $1`, [id]);
    const value = found.rows[0].v;
    const match = /^data:image\/(png|jpe?g|webp|gif);base64,(.+)$/is.exec(value);
    if (!match) continue;

    const type = match[1].toLowerCase().replace("jpg", "jpeg");
    const buffer = Buffer.from(match[2], "base64");
    const path = `migrated/${createHash("sha256").update(buffer).digest("hex")}.${type}`;
    const { error } = await storage.from(BUCKET).upload(path, buffer, {
      contentType: `image/${type}`,
      cacheControl: "31536000",
      upsert: true,
    });
    if (error) throw error;

    // Keep the original so the change can be undone.
    appendFileSync("base64-backup.jsonl", JSON.stringify({ table, column, id, value }) + "\n");
    const { data } = storage.from(BUCKET).getPublicUrl(path);
    await db.query(`UPDATE "${table}" SET "${column}" = $1 WHERE id = $2`, [data.publicUrl, id]);
  }
}
await db.end();
