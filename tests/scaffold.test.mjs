import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

test("project structure and entry points exist", () => {
  for (const path of [
    "frontend/src/main.tsx",
    "frontend/src/api",
    "frontend/src/pages",
    "frontend/src/components",
    "frontend/src/hooks",
    "frontend/src/contexts",
    "backend/src/index.ts",
    "backend/src/routes",
    "backend/src/middleware",
    "backend/src/services",
    "backend/migrations",
    "backend/seeds",
    "dataset/README.md",
    "documentation/setup.md",
    "AGENTS.md",
    "README.md",
    ...[
      "app",
      "detector",
      "occupancy",
      "slot_mapper",
      "train_model",
      "prediction",
    ].map((name) => "ai_engine/" + name + ".py"),
  ])
    assert.ok(existsSync(path), path);
});

test("frontend example exposes only the API URL", () => {
  assert.match(
    readFileSync("frontend/.env.example", "utf8").trim(),
    /^VITE_API_URL=http:\/\/localhost:8787$/,
  );
});

test("local secrets and generated files are ignored by git", () => {
  const paths = [
    "backend/.dev.vars",
    "frontend/.env.local",
    "ai_engine/.env",
    "ai_engine/.venv/",
    "backend/.wrangler/",
    "frontend/dist/",
    "node_modules/",
  ];
  const ignored = execFileSync(
    "git",
    ["check-ignore", "--no-index", ...paths],
    { encoding: "utf8" },
  );
  assert.deepEqual(ignored.trim().split(/\r?\n/), paths);
});
