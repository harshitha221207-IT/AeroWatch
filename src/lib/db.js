
import { Pool } from "pg";

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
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
