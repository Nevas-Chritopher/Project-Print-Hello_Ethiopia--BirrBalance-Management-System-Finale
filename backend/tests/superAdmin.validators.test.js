import assert from "node:assert/strict";
import { test } from "node:test";

import { validateCafeReportQuery } from "../src/validators/cafe.validators.js";
import {
  validateOfficeUpdate,
  validateSharedCafeCreate,
  validateSharedCafeUpdate,
  validateSuperAdminProfileUpdate,
} from "../src/validators/superAdmin.validators.js";

test("shared cafe validation deduplicates selected office assignments", () => {
  const result = validateSharedCafeCreate({
    name: "Central Cafe",
    office_ids: [1, "2", 1],
    manager: {
      employee_external_id: "cafe-admin-1",
      fullname: "Cafe Admin",
      email: "admin@example.com",
      phone_number: "",
      password: "StrongPass1",
    },
  });

  assert.deepEqual(result.office_ids, [1, 2]);
  assert.equal(result.manager.phone_number, null);
});

test("shared cafe validation requires at least one valid office", () => {
  assert.throws(() => validateSharedCafeCreate({
    name: "Central Cafe",
    office_ids: [],
    manager: {},
  }), { statusCode: 400 });
  assert.throws(() => validateSharedCafeCreate({
    name: "Central Cafe",
    office_ids: [0],
    manager: {},
  }), { statusCode: 400 });
});

test("shared cafe updates deduplicate office assignments and allow clearing location", () => {
  assert.deepEqual(validateSharedCafeUpdate({
    name: "Central Cafe",
    location: "",
    office_ids: [1, "2", 1],
  }), {
    name: "Central Cafe",
    location: null,
    office_ids: [1, 2],
  });
  assert.throws(() => validateSharedCafeUpdate({ office_ids: [] }), { statusCode: 400 });
});

test("super admin office updates preserve explicit false and location clearing", () => {
  assert.deepEqual(validateOfficeUpdate({ isActive: false, location: "" }), {
    location: null,
    is_active: false,
  });
  assert.throws(() => validateOfficeUpdate({ isActive: "false-ish" }), { statusCode: 400 });
});

test("super admin profile validation rejects malformed email addresses", () => {
  assert.throws(() => validateSuperAdminProfileUpdate({ email: "not-an-email" }), { statusCode: 400 });
});

test("cafe report office filters accept positive integer identifiers only", () => {
  assert.equal(validateCafeReportQuery({ office_id: "12" }).office_id, 12);
  assert.throws(() => validateCafeReportQuery({ office_id: "0" }), { statusCode: 400 });
});
