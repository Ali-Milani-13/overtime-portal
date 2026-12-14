// Executable client/date tests and clearly labeled backend source-contract regressions.
// Run from frontend: node --test checks/*.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const front = path.resolve(__dirname, "..");
const back = path.resolve(process.env.OVERTIME_BACKEND_ROOT || path.join(front, "../backend"), "overtime");
const read = (root, file) => fs.readFileSync(path.join(root, file), "utf8");
function load(file, requireMock = () => { throw new Error("Unexpected import"); }) {
  const module = { exports: {} };
  const result = ts.transpileModule(read(front, file), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
    reportDiagnostics: true,
  });
  assert.equal((result.diagnostics || []).filter(x => x.category === ts.DiagnosticCategory.Error).length, 0);
  vm.runInNewContext(result.outputText, { exports: module.exports, require: requireMock, Date, Intl, Object, Event });
  return module.exports;
}
const utils = load("libs/utils/overtime-notices.ts");
function client() {
  const calls = [];
  const api = load("libs/api/overtime-notices.ts", name => {
    assert.equal(name, "./http");
    return {
      apiRequest: async (url, options) => { calls.push({ url, options }); },
      buildQuery: () => "",
    };
  }).overtimeNoticesApi;
  return { api, calls };
}
test("HR updates an original window using PUT and an explicit UTC deadline", async () => {
  const { api, calls } = client(); await api.updateWindow("window/1", "2026-10-12T20:29:00Z");
  assert.equal(calls[0].url, "/overtime-notices/windows/window%2F1");
  assert.equal(calls[0].options.method, "PUT");
  assert.deepEqual(JSON.parse(calls[0].options.body), { deadlineUtc: "2026-10-12T20:29:00Z" });
});
test("HR deletes an original window by ID", async () => {
  const { api, calls } = client(); await api.deleteWindow("window/1");
  assert.equal(calls[0].url, "/overtime-notices/windows/window%2F1"); assert.equal(calls[0].options.method, "DELETE");
});
test("HR edits the reporting month, exact deadline, message, and audit reason", async () => {
  const { api, calls } = client();
  await api.update("notice/1", "2026-11-01", "2026-11-03T09:00:00Z", "corrected", "wrong date");
  assert.equal(calls[0].url, "/overtime-notices/notice%2F1"); assert.equal(calls[0].options.method, "PUT");
  assert.deepEqual(JSON.parse(calls[0].options.body), {
    overtimeDate: "2026-11-01", deadlineUtc: "2026-11-03T09:00:00Z", message: "corrected", reason: "wrong date",
  });
});
test("HR deletes an individual notice with DELETE", async () => {
  const { api, calls } = client(); await api.remove("notice/1");
  assert.equal(calls[0].url, "/overtime-notices/notice%2F1"); assert.equal(calls[0].options.method, "DELETE");
});
const end = Date.parse("2026-10-12T20:29:00Z");
const access = { canSubmit: true, reason: null, deadlineUtc: new Date(end).toISOString(),
  monthStart: "2026-09-23", noticeId: null, status: "open", globalBlocked: false };
test("manager open window turns overdue at the exact cutoff without another API response", () => {
  assert.equal(utils.accessStatus(access, end - 1), "open");
  assert.equal(utils.accessStatus(access, end), "overdue");
});
test("manager grace notice turns expired at the exact cutoff", () => {
  assert.equal(utils.accessStatus({ ...access, noticeId: "n1", status: "active" }, end), "expired");
});
test("an account-wide expired notice stays expired", () => {
  assert.equal(utils.accessStatus({ ...access, globalBlocked: true }, end - 1), "expired");
});
test("completed notices do not turn into false overdue alerts", () => {
  assert.equal(utils.accessStatus({ ...access, status: "submitted" }, end + 1), "submitted");
});
test("unconfigured period is not falsely described as open", () => {
  assert.equal(utils.accessStatus({ ...access, deadlineUtc: null, status: "unconfigured" }, end), "unconfigured");
});
test("a replaced expired notice displays as superseded, not expired", () => {
  assert.equal(utils.noticeStatus(null, new Date(end - 1).toISOString(), end, new Date(end).toISOString()), "superseded");
});
test("date/time input consistently encodes Tehran time", () => {
  const date = new Date(2026, 9, 12, 12);
  assert.equal(utils.tehranDeadline(date, "23:59").toISOString(), "2026-10-12T20:29:00.000Z");
  assert.equal(utils.tehranDeadline(date, "00:00").toISOString(), "2026-10-11T20:30:00.000Z");
});
test("invalid hours and minutes are rejected instead of rolling into another day", () => {
  for (const time of ["24:00", "23:60", "9:15", "", "99:99"])
    assert.equal(utils.tehranDeadline(new Date(2026, 9, 12), time), null);
  assert.equal(utils.tehranDeadline(null, "12:00"), null);
});
test("a UTC deadline round-trips through the Tehran editor", () => {
  const input = utils.tehranInput("2026-10-12T20:29:00Z");
  assert.equal(input.time, "23:59");
  assert.equal(input.date.getDate(), 12);
  assert.equal(utils.tehranDeadline(input.date, input.time).toISOString(), "2026-10-12T20:29:00.000Z");
});
test("midnight Tehran editor does not emit unsupported 24:00", () => {
  const input = utils.tehranInput("2026-10-11T20:30:00Z");
  assert.equal(input.time, "00:00"); assert.equal(input.date.getDate(), 12);
});
test("civil month dates never shift to the previous day in a UTC-negative browser", () => {
  const date = utils.civilDate("2026-09-23T00:00:00");
  assert.equal(date.getFullYear(), 2026); assert.equal(date.getMonth(), 8); assert.equal(date.getDate(), 23);
});
test("all four management endpoints are HR-only (backend source contract)", () => {
  const source = read(back, "Controllers/OvertimeNoticesController.cs");
  for (const route of ['HttpPut("windows/{id:guid}")', 'HttpDelete("windows/{id:guid}")',
    'HttpPut("{id:guid}")', 'HttpDelete("{id:guid}")']) {
    const start = source.indexOf(`[${route}]`); assert.ok(start >= 0);
    assert.match(source.slice(start, source.indexOf("public async", start)),
      /Authorize\(Roles = "HrManager,HrAdmin,SuperManager"\)/);
  }
});
test("reissue supersedes same manager/unit/month rather than rejecting history (backend source contract)", () => {
  const source = read(back, "services/OvertimeNotices/OvertimeNoticeService.cs");
  const body = source.slice(source.indexOf("IssueAsync("), source.indexOf("UpdateAsync("));
  assert.ok(body.includes("SupersedeAsync(manager.Id, manager.ThirdDepartmentId.Value, month, now)"));
  assert.ok(!body.includes("اخطار ثبت شده است؛ از تمدید"));
  assert.ok(body.indexOf("SupersedeAsync") < body.indexOf("db.OvertimeNotices.Add(notice)"));
});
test("deleted/replaced history is excluded from access guards and request completion (backend source contract)", () => {
  const source = read(back, "services/OvertimeNotices/OvertimeNoticeService.cs");
  assert.ok(source.includes("db.OvertimeNotices.Where(x => !x.IsDeleted && x.SupersededAtUtc == null)"));
  const body = source.slice(source.indexOf("AccessAsync("), source.indexOf("EnsureCanSubmitAsync("));
  assert.match(body, /var expired = await CurrentNotices\(\)/);
  assert.ok(!body.slice(body.indexOf("var expired ="), body.indexOf("if (expired != null)")).includes("MonthStart"));
  assert.match(source.slice(source.indexOf("CompleteAsync(")), /var notice = await CurrentNotices\(\)/);
});
test("dashboard access now supplies a period/deadline even without a date parameter (backend source contract)", () => {
  const source = read(back, "services/OvertimeNotices/OvertimeNoticeService.cs");
  assert.ok(!source.includes("if (date == null) return new(true, null, null)"));
  assert.ok(source.includes("date = currentWindow?.MonthStart ?? currentMonth"));
});
test("schema change is additive and protects exactly one current notice (backend source contract)", () => {
  const source = read(back, "Migrations/20261011120000_OvertimeNoticeManagement.cs");
  assert.ok(source.includes('name: "IsDeleted"')); assert.ok(source.includes('name: "SupersededAtUtc"'));
  assert.ok(source.includes('filter: "[IsDeleted] = 0 AND [SupersededAtUtc] IS NULL"'));
  assert.ok(!source.includes("DropTable")); assert.ok(!source.includes("DELETE FROM"));
  assert.ok(read(back, "Migrations/OverTimeDbContextModelSnapshot.cs").includes("OvertimeNoticeManagement20261011Model.Apply"));
});
test("dashboard warning lives in both manager-capable layouts and honors reduced motion (UI source contract)", () => {
  for (const file of ["app/(panel)/layout.tsx", "components/auth/protected-layout.tsx"])
    assert.ok(read(front, file).includes("<ManagerDeadlineAlert"));
  const source = read(front, "components/overtime/deadline-alert.tsx");
  assert.ok(source.includes("motion-safe:animate-ping")); assert.ok(source.includes('role={expired ? "alert" : "status"}'));
  assert.ok(source.includes('"visibilitychange"')); assert.ok(source.includes("15000"));
});
test("HR register exposes all operations and confirms destructive actions (UI source contract)", () => {
  const source = read(front, "components/overtime/notice-ledger.tsx");
  for (const text of ["ویرایش", "حذف", "افزودن اخطار", "تمدید"]) assert.ok(source.includes(text));
  assert.ok(source.includes("<ConfirmDialog")); assert.ok(source.includes('label="روز پایان مهلت"'));
  assert.ok(read(front, "components/data-table.tsx").includes("عملیات"));
});
