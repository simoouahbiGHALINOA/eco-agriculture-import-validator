import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../dist/server.js";
import { parseCsv, validateFieldImport } from "../dist/domain.js";

const header = "fieldId,crop,plantedOn,areaHectares,latitude,longitude";

async function withServer(run) {
  const server = createApp();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test("CSV parser supports escaped quotes, quoted commas and CRLF", () => {
  assert.deepEqual(parseCsv('a,b\r\n"north, west","crop ""A"""\r\n'), [["a", "b"], ["north, west", 'crop "A"']]);
  assert.throws(() => parseCsv('a,b\n"unfinished'), /unterminated quoted field/);
});

test("field import normalizes valid rows and reports duplicates and bad coordinates", () => {
  const report = validateFieldImport([
    header,
    "field-1,Maize,2025-03-01,12.5,35.1,-1.2",
    "field-1,Wheat,2025-03-01,9,35.1,-1.2",
    "field-3,Beans,2025-02-31,0,95,190",
  ].join("\n"));
  assert.equal(report.totalRows, 3);
  assert.equal(report.accepted.length, 1);
  assert.equal(report.accepted[0].areaHectares, 12.5);
  assert.match(report.rejected[0].errors.join(" "), /duplicated/);
  assert.equal(report.rejected[1].errors.length, 4);
});

test("validator rejects missing schema columns and returns row-level API results", async () => {
  assert.throws(() => validateFieldImport("fieldId,crop\nf1,maize"), /missing required columns/);
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/imports/validate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ csv: `${header}\nf1,Maize,2025-03-01,12,35,-1` }),
    });
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.accepted[0].fieldId, "f1");
    assert.equal(result.rejected.length, 0);
  });
});
