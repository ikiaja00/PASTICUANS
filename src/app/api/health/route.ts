export const dynamic = "force-dynamic";

export async function GET() {
  let info = {};
  try {
    const u = new URL(process.env.DATABASE_URL ?? "");
    info = { user: u.username, host: u.hostname, port: u.port };
    const { pool } = await import("@/db");
    await pool.query("select 1");
    return Response.json({ ok: true, ...info });
  } catch (e) {
    const err = e as { code?: string; message?: string };
    return Response.json(
      { ok: false, ...info, code: err.code, message: err.message },
      { status: 500 }
    );
  }
}
