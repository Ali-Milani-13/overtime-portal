// Static regression checks for the exact merge conflicts found in the latest exports.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const frontend = path.resolve(__dirname, "..");
const backend = path.join(process.env.OVERTIME_BACKEND_ROOT
  ? path.resolve(process.env.OVERTIME_BACKEND_ROOT) : path.resolve(frontend, "../backend"), "overtime");
const readFront = file => fs.readFileSync(path.join(frontend, file), "utf8");
const readBack = file => fs.readFileSync(path.join(backend, file), "utf8");

test("legacy notice client and DTOs are absent", () => {
  assert.ok(!readFront("libs/api/services.ts").includes("overtimeNotices: {"));
  const types = readFront("libs/api/types.ts");
  assert.ok(!types.includes("interface OvertimeNoticeManager"));
  assert.ok(!types.includes("interface OvertimeNotice {"));
});
test("notice pages consistently use the dedicated canonical API client", () => {
  for (const file of [
    "app/(panel)/hr/overtime-notices/page.tsx",
    "app/(panel)/manager/overtime/page.tsx",
    "components/overtime/notice-ledger.tsx",
  ]) {
    const source = readFront(file);
    assert.ok(source.includes("@/libs/api/overtime-notices"));
    assert.ok(!source.includes("api.overtimeNotices."));
  }
});
test("both main and compatibility navigation expose the notice routes", () => {
  for (const file of ["components/layout/sidebar.tsx", "libs/sidebar-config.ts"]) {
    const source = readFront(file);
    assert.ok(source.includes('"/hr/overtime-notices"'));
    assert.ok(source.includes('"/manager/notices"'));
  }
});
test("legacy entity and migration pair were removed from the reconciled backend", () => {
  for (const file of [
    "DomainModels/OvertimeNoticeModel.cs",
    "Migrations/20261010083254_overtime-notice.cs",
    "Migrations/20261010083254_overtime-notice.Designer.cs",
  ]) assert.ok(!fs.existsSync(path.join(backend, file)), `${file} must be removed, not merely overwritten`);
});
test("exactly one migration creates the physical notice table", () => {
  const matches = fs.readdirSync(path.join(backend, "Migrations")).filter(name => {
    if (!name.endsWith(".cs") || name.endsWith(".Designer.cs")) return false;
    return /CreateTable\(\s*(?:name:\s*)?"OvertimeNotices"/.test(readBack(`Migrations/${name}`));
  });
  assert.deepEqual(matches, ["20261011090000_OvertimeNotices.cs"]);
});
test("manager foreign key references established AspNetUsers, not nonexistent Users", () => {
  const source = readBack("Migrations/20261011090000_OvertimeNotices.cs");
  assert.match(source, /x\s*=>\s*x\.ManagerId,\s*"AspNetUsers",\s*"Id"/);
  assert.ok(!/x\s*=>\s*x\.ManagerId,\s*"Users"/.test(source));
  assert.ok(readBack("Data/OverTimeDbContext.cs").includes('builder.Entity<UserModel>().ToTable("AspNetUsers")'));
  assert.ok(readBack("DomainModels/UserModel.cs").includes('[Table("AspNetUsers")]'));
});
test("canonical migration owns its designer, with no nested migration helper", () => {
  const source = readBack("Migrations/20261011090000_OvertimeNotices.cs");
  assert.ok(!source.includes("PreviousTarget"));
  const designer = readBack("Migrations/20261011090000_OvertimeNotices.Designer.cs");
  assert.ok(designer.includes('[Migration("20261011090000_OvertimeNotices")]'));
  assert.ok(designer.includes("partial class OvertimeNotices"));
  assert.ok(designer.includes("OvertimeNotices20261011Model.Add(modelBuilder)"));
  assert.ok(readBack("Migrations/OverTimeDbContextModelSnapshot.cs").includes("OvertimeNotices20261011Model.Add(modelBuilder)"));
});
