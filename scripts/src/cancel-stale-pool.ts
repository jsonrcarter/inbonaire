import pg from "pg";

const { Client } = pg;

const POOL_ID = 2;
const POOL_CODE = "POOL-MNH27H7L-PKVN";

async function run() {
  const connectionString = process.env["DATABASE_URL"];
  if (!connectionString) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }

  const client = new Client({ connectionString });
  await client.connect();

  try {
    const before = await client.query<{ id: number; pool_code: string; status: string }>(
      "SELECT id, pool_code, status FROM pool_shares WHERE id = $1",
      [POOL_ID],
    );

    if (before.rowCount === 0) {
      console.log(`Pool id=${POOL_ID} not found — nothing to do.`);
      return;
    }

    const row = before.rows[0];
    console.log(`Before: id=${row.id} pool_code=${row.pool_code} status=${row.status}`);

    if (row.pool_code !== POOL_CODE) {
      console.error(
        `Safety check failed: expected pool_code=${POOL_CODE} but found ${row.pool_code}. Aborting.`,
      );
      process.exit(1);
    }

    if (row.status === "CANCELLED") {
      console.log("Pool is already CANCELLED — nothing to do.");
      return;
    }

    const result = await client.query(
      "UPDATE pool_shares SET status = $1 WHERE id = $2 AND pool_code = $3 AND status != $1",
      ["CANCELLED", POOL_ID, POOL_CODE],
    );

    console.log(`Updated ${result.rowCount} row(s).`);

    const after = await client.query<{ id: number; pool_code: string; status: string }>(
      "SELECT id, pool_code, status FROM pool_shares WHERE id = $1",
      [POOL_ID],
    );

    const updated = after.rows[0];
    console.log(`After:  id=${updated.id} pool_code=${updated.pool_code} status=${updated.status}`);

    if (updated.status !== "CANCELLED") {
      console.error("ERROR: Status is not CANCELLED after update. Manual investigation required.");
      process.exit(1);
    }

    console.log("Done. Pool POOL-MNH27H7L-PKVN is now CANCELLED.");
  } finally {
    await client.end();
  }
}

run().catch((err) => {
  console.error("Script failed:", err);
  process.exit(1);
});
