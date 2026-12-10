import assert from "node:assert/strict";
import test from "node:test";
import { affectedRows } from "./dbResult";

test("affectedRows reads PostgreSQL rowCount", () => {
  assert.equal(affectedRows({ rowCount: 1 }), 1);
});

test("affectedRows reads a direct MySQL affectedRows result", () => {
  assert.equal(affectedRows({ affectedRows: 1 }), 1);
});

test("affectedRows reads a mysql2 result tuple", () => {
  assert.equal(affectedRows([{ affectedRows: 2 }, []]), 2);
});

test("affectedRows preserves a zero-row result", () => {
  assert.equal(affectedRows([{ affectedRows: 0 }, []]), 0);
});

test("affectedRows returns zero for unknown result shapes", () => {
  assert.equal(affectedRows(null), 0);
  assert.equal(affectedRows({}), 0);
});
