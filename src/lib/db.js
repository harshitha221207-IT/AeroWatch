
import { Pool } from "pg";



const isProduction = process.env.NODE_ENV === "production";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === "production"
    ? { rejectUnauthorized: false }
    : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL error:", err);
});

/**
 * Execute a callback inside a PostgreSQL transaction.
 */
export async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Failed to rollback transaction:", rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Build a parameterized SQL SET clause from an array of [column, value] pairs.
 */
export function buildUpdateSet(entries, startIndex = 1) {
  const clauses = [];
  const values = [];
  for (const [column, value] of entries) {
    values.push(value);
    clauses.push(`${column} = $${startIndex + values.length - 1}`);
  }
  return {
    setClause: clauses.join(", "),
    values,
    nextIndex: startIndex + values.length,
  };
}

export default pool;
