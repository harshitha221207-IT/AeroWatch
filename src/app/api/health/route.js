
import pool from "@/lib/db";

export async function GET() {
  try {
    await pool.query(`
      SELECT
        current_database() AS database,
        version() AS version,
        current_setting('port') AS port
    `);

    return Response.json({
      success: true,
      message: "AeroWatch database connected successfully!",
      database_connected: true,
    });
  } catch (error) {
    console.error("Database connection failed:", error);

    return Response.json(
      {
        success: false,
        message: "Database connection failed",
      },
      { status: 500 }
    );
  }
}
