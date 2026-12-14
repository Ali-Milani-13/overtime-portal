
// Run from frontend: node --test checks/overtime-notices.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const backendRoot = process.env.OVERTIME_BACKEND_ROOT
  ? path.resolve(process.env.OVERTIME_BACKEND_ROOT)
  : path.resolve(__dirname, "../../backend");
function load(file, dependency, globals = {}) {
  const module = { exports: {} };
  const source = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: {
    target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS,
  } }).outputText;
  vm.runInNewContext(output, {
    exports: module.exports, require: dependency, URLSearchParams, Date, Headers, FormData,
    AbortController, setTimeout, clearTimeout, process: { env: {} },
    ...globals,
  });
  return module.exports;
}
function apiClient() {
  const calls = [];
  const client = load("libs/api/overtime-notices.ts", name => {
    assert.equal(name, "./http");
    return {
      apiRequest: async (url, options) => { calls.push({ url, options }); return { canSubmit: true }; },
      buildQuery: object => {
        const query = new URLSearchParams();
        for (const [key, value] of Object.entries(object))
          if (value != null && value !== "") query.set(key, String(value));
        return query.size ? `?${query}` : "";
      },
    };
  });
  return { api: client.overtimeNoticesApi, calls };
}
test("directory query preserves a civil reporting date", async () => {
  const { api, calls } = apiClient(); await api.managers("2026-09-23");
  assert.equal(calls[0].url, "/overtime-notices/managers?overtimeDate=2026-09-23");
});
test("manager access defaults to global check", async () => {
  const { api, calls } = apiClient(); await api.access();
  assert.equal(calls[0].url, "/overtime-notices/mine/access");
});
test("manager selected-month check is explicit", async () => {
  const { api, calls } = apiClient(); await api.access("2026-10-11");
  assert.equal(calls[0].url, "/overtime-notices/mine/access?overtimeDate=2026-10-11");
});
test("notice ledger pagination reaches later pages", async () => {
  const { api, calls } = apiClient(); await api.list(4, 50);
  assert.equal(calls[0].url, "/overtime-notices?pageNumber=4&pageSize=50");
});
test("original cutoff is posted as an explicit UTC instant", async () => {
  const { api, calls } = apiClient(); await api.createWindow("2026-10-11", "2026-10-15T20:29:00.000Z");
  assert.equal(calls[0].url, "/overtime-notices/windows"); assert.equal(calls[0].options.method, "POST");
  assert.deepEqual(JSON.parse(calls[0].options.body), { overtimeDate: "2026-10-11", deadlineUtc: "2026-10-15T20:29:00.000Z" });
});
test("issue includes configurable days, manager, period, and message", async () => {
  const { api, calls } = apiClient(); await api.issue("manager-1", "2026-10-11", 7, "send list");
  assert.equal(calls[0].url, "/overtime-notices");
  assert.deepEqual(JSON.parse(calls[0].options.body), { managerId: "manager-1", overtimeDate: "2026-10-11", days: 7, message: "send list" });
});
test("extension posts reason and adjustable days", async () => {
  const { api, calls } = apiClient(); await api.extend("notice/1", 2, "approved leave");
  assert.equal(calls[0].url, "/overtime-notices/notice%2F1/extend");
  assert.deepEqual(JSON.parse(calls[0].options.body), { days: 2, reason: "approved leave" });
});
const utils = load("libs/utils/overtime-notices.ts", () => { throw new Error("Unexpected dependency"); });
const now = Date.parse("2026-10-11T04:01:00Z");
test("one millisecond before deadline is active", () => assert.equal(utils.noticeStatus(null, new Date(now + 1).toISOString(), now), "active"));
test("deadline is exclusive at the exact instant", () => assert.equal(utils.noticeStatus(null, new Date(now).toISOString(), now), "expired"));
test("submitted notice stays submitted after expiration", () => assert.equal(utils.noticeStatus("2026-10-10T00:00:00Z", new Date(now - 1).toISOString(), now), "submitted"));
test("offset dates compare as instants", () => assert.equal(utils.noticeStatus(null, "2026-10-11T07:31:00+03:30", now), "expired"));
test("expired countdown never becomes negative", () => assert.equal(utils.remainingLabel(new Date(now - 1).toISOString(), now), "مهلت تمام شده"));
test("invalid deadline has a safe display", () => assert.equal(utils.remainingLabel("invalid", now), "-"));
test("live countdown distinguishes days, hours, minutes, seconds", () => {
  for (const [seconds, word] of [[90000, "روز"], [3601, "ساعت"], [61, "دقیقه"], [1, "ثانیه"]])
    assert.ok(utils.remainingLabel(new Date(now + seconds * 1000).toISOString(), now).includes(word));
});
test("days require a whole number within 1 to 365", () => {
  for (const value of ["1", "3", "365"]) assert.equal(utils.validDays(value), true);
  for (const value of ["", "0", "-1", "1.5", "366", "NaN", "3x"]) assert.equal(utils.validDays(value), false);
});
test("backend wires guards to both create and update, before persistence (source contract only)", () => {
  const source = fs.readFileSync(path.join(backendRoot, "overtime/services/OvertimeRequest/OvertimeRequestService.cs"), "utf8");
  for (const method of ["CreateAsync", "UpdateAsync"]) {
    const slice = source.slice(source.indexOf(`> ${method}(`));
    const end = slice.indexOf("return response;");
    assert.ok(end > 0); const body = slice.slice(0, end);
    assert.ok(body.indexOf("EnsureCanSubmitAsync") < body.indexOf("SaveChangesAsync"));
    assert.ok(body.includes("CompleteAsync")); assert.ok(body.includes("IsolationLevel.Serializable"));
  }
});
test("server expiration is account-wide and not scoped only to supplied reporting date (source contract only)", () => {
  const source = fs.readFileSync(path.join(backendRoot, "overtime/services/OvertimeNotices/OvertimeNoticeService.cs"), "utf8");
  const start = source.indexOf("var expired =");
  const end = source.indexOf("if (expired != null)", start);
  assert.ok(source.slice(start, end).includes("x.ManagerId == managerId"));
  assert.ok(source.slice(start, end).includes("x.CompletedAtUtc == null && x.DeadlineUtc <= now"));
  assert.ok(!source.slice(start, end).includes("MonthStart"));
});
function forbiddenTransport(body, type = "application/json") {
  return load("libs/api/http.ts", name => {
    if (name === "@/libs/auth/session") return { getAccessToken: () => "test-token", clearSession: () => {} };
    if (name === "@/libs/utils/download") return { triggerBlobDownload: () => {} };
    throw new Error(`Unexpected import ${name}`);
  }, { fetch: async () => new Response(body, { status: 403, headers: { "Content-Type": type } }) });
}
test("deadline-specific 403 message reaches the manager, without signing them out", async () => {
  const transport = forbiddenTransport(JSON.stringify({ code: "OVERTIME_WINDOW_EXPIRED", message: "Deadline expired; ask HR to extend." }));
  await assert.rejects(() => transport.apiRequest("/overtimerequests", { method: "POST", body: "{}" }),
    error => error.status === 403 && error.message === "Deadline expired; ask HR to extend.");
});
test("empty forbidden response still has a useful generic message", async () => {
  const transport = forbiddenTransport("");
  await assert.rejects(() => transport.apiRequest("/overtime-notices/windows"),
    error => error.status === 403 && error.message === "مجوز انجام این عملیات را ندارید.");
});

