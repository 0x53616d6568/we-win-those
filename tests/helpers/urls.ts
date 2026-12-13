/** Where the working database lives (development default, or CI's DATABASE_URL). */
export function baseDatabaseUrl(): string {
  return process.env.ATHAR_BASE_DATABASE_URL ?? process.env.DATABASE_URL ?? "postgres://athar:athar@localhost:5439/athar";
}

/** The throwaway database the tests use: TEST_DATABASE_URL, or "<working database>_test". */
export function testDatabaseUrl(): string {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  const u = new URL(baseDatabaseUrl());
  const name = u.pathname.replace(/^\//, "") || "athar";
  u.pathname = `/${name.endsWith("_test") ? name : `${name}_test`}`;
  return u.toString();
}
