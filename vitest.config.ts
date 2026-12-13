import { randomBytes } from "node:crypto";
import path from "node:path";
import { tmpdir } from "node:os";
import { defineConfig } from "vitest/config";
import { testDatabaseUrl } from "./tests/helpers/urls";

/**
 * Tests never touch the working database: they run against a sibling database "<name>_test"
 * that tests/global-setup.ts creates, migrates and fills with a small fictional fixture.
 * When PostgreSQL is unreachable, the database-backed suites skip themselves.
 */
process.env.CONTACT_ENCRYPTION_KEY = randomBytes(32).toString("hex");

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      // "server-only" throws outside a React Server environment: replace it with an empty module
      "server-only": path.resolve(__dirname, "tests/stubs/empty.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
    fileParallelism: false, // suites share one database
    testTimeout: 20_000,
    hookTimeout: 30_000,
    env: {
      CONTACT_ENCRYPTION_KEY: process.env.CONTACT_ENCRYPTION_KEY,
      DATABASE_URL: testDatabaseUrl(),
      APP_SECRET: "test-secret-not-used-anywhere-else",
      UPLOAD_DIR: path.join(tmpdir(), "athar-test-uploads"),
      NODE_ENV: "test",
    },
  },
});
