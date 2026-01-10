import { scrypt, randomBytes } from "crypto";
import { promisify } from "util";
import { db } from "../server/db";
import { users } from "../shared/schema";
import { eq } from "drizzle-orm";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function fixPasswords() {
  const hashedPassword = await hashPassword("Demo123!");
  console.log("Generated hash for Demo123!");
  
  await db.update(users).set({ password: hashedPassword }).where(eq(users.username, "ShopDemo"));
  console.log("Updated ShopDemo password");
  
  await db.update(users).set({ password: hashedPassword }).where(eq(users.username, "ServiceDemo"));
  console.log("Updated ServiceDemo password");
  
  console.log("Done!");
  process.exit(0);
}

fixPasswords().catch(console.error);
