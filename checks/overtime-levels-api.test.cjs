// Run: node --test checks/overtime-levels-api.test.cjs
// Contract tests exercise the actual API client with the HTTP transport mocked.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

function client() {
  const calls = [];
  const transport = {
    apiRequest: async (url, options) => { calls.push({ url, options }); return undefined; },
    buildQuery: object => {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(object))
        if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
      return params.size ? `?${params}` : "";
    },
  };
  const source = fs.readFileSync(path.join(__dirname, "../libs/api/overtime-levels.ts"), "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(output, {
    exports: module.exports,
    require: name => {
      assert.equal(name, "./http");
      return transport;
    },
  });
  return { api: module.exports.overtimeLevelsApi, calls, transport };
}

test("catalog period is optional and keeps a civil date", async () => {
  const { api, calls } = client();
  await api.catalog();
  await api.catalog("2026-09-23");
  assert.equal(calls[0].url, "/overtime-levels");
  assert.equal(calls[1].url, "/overtime-levels?period=2026-09-23");
});
test("monthly policy query contains selected period and department", async () => {
  const { api, calls } = client();
  await api.policies("2026-08-23", "unit-1");
  assert.equal(calls[0].url, "/employees/overtime-policies?period=2026-08-23&thirdDepartmentId=unit-1");
});
test("history query scopes employee assignments separately from level hours", async () => {
  const { api, calls } = client();
  await api.history();
  await api.history("person-1");
  assert.equal(calls[0].url, "/overtime-levels/history");
  assert.equal(calls[1].url, "/overtime-levels/history?employeeId=person-1");
});
test("hours update includes effective month and optimistic revision", async () => {
  const { api, calls } = client();
  await api.changeHours(1, 100, "2026-09-23T00:00:00", 1);
  assert.equal(calls[0].url, "/overtime-levels/1/hours");
  assert.equal(calls[0].options.method, "PUT");
  assert.deepEqual(JSON.parse(calls[0].options.body), { hours: 100, effectiveFrom: "2026-09-23T00:00:00", expectedRevision: 1 });
});
test("zero-hour level is not dropped or converted to unlimited", async () => {
  const { api, calls } = client();
  await api.changeHours(6, 0, "2026-10-23", 6);
  assert.equal(JSON.parse(calls[0].options.body).hours, 0);
});
test("assignment changes only level, not position or account role", async () => {
  const { api, calls } = client();
  await api.assign("person-1", 5, "2026-09-23", 0);
  assert.equal(calls[0].url, "/overtime-levels/employees/person-1");
  assert.deepEqual(JSON.parse(calls[0].options.body), { levelId: 5, effectiveFrom: "2026-09-23", expectedRevision: 0 });
});
test("HTTP conflicts reach the caller instead of becoming a false success", async () => {
  const { api, transport } = client();
  transport.apiRequest = async () => { throw new Error("Conflict"); };
  await assert.rejects(() => api.changeHours(1, 100, "2026-09-23", 1), /Conflict/);
});
