// Demo feature for the second repo: "Add customer accounts with secure password storage".
import bcrypt from "bcrypt";
import { pool } from "./pool";

const BCRYPT_COST = 12;
const SORTABLE = new Set(["created_at", "email", "plan"]);

export async function createAccount(email: string, password: string, plan: "free" | "pro") {
  const hash = await bcrypt.hash(password, BCRYPT_COST);
  const { rows } = await pool.query(
    "INSERT INTO accounts (email, password_hash, plan) VALUES ($1, $2, $3) RETURNING id",
    [email.toLowerCase(), hash, plan],
  );
  return rows[0].id as string;
}

export async function verifyLogin(email: string, password: string): Promise<boolean> {
  const { rows } = await pool.query("SELECT password_hash FROM accounts WHERE email = $1", [email.toLowerCase()]);
  // Compare against a dummy hash when the account is missing, so response time doesn't reveal which emails exist.
  const hash = rows[0]?.password_hash ?? "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv";
  return bcrypt.compare(password, hash);
}

export async function listAccounts(sort: string, limit: number) {
  const column = SORTABLE.has(sort) ? sort : "created_at"; // identifiers can't be bound parameters: allowlist them
  const { rows } = await pool.query(`SELECT id, email, plan FROM accounts ORDER BY ${column} DESC LIMIT $1`, [Math.min(limit, 100)]);
  return rows;
}
