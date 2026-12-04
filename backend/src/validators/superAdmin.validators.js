import { AppError } from "../utils/AppError.js";
import {
  optionalString,
  requireString,
  validateEmail,
  validateOptionalPhone,
  validatePassword,
  toPositiveInt,
} from "./common.validators.js";

export const validateSuperAdminProfileUpdate = (body) => {
  const payload = {};
  if (body.fullname !== undefined) payload.fullname = requireString(body.fullname, "fullname", 150);
  if (body.email !== undefined) payload.email = validateEmail(body.email);
  if (body.phone_number !== undefined) payload.phone_number = validateOptionalPhone(body.phone_number);
  if (Object.keys(payload).length === 0) throw new AppError("At least one profile field is required", 400);
  return payload;
};

export const validateSuperAdminPasswordChange = (body) => ({
  old_password: requireString(body.old_password, "old_password", 100),
  new_password: validatePassword(body.new_password, "new_password"),
});

const parseBoolean = (value, fieldName) => {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  throw new AppError(`${fieldName} must be true or false`, 400);
};

export const validateOfficeUpdate = (body) => {
  const payload = {};
  if (body.name !== undefined) payload.name = requireString(body.name, "name", 150);
  if (body.location !== undefined) {
    payload.location = body.location === "" || body.location === null
      ? null
      : optionalString(body.location, "location", 255);
  }
  const isActive = body.is_active ?? body.isActive;
  if (isActive !== undefined) payload.is_active = parseBoolean(isActive, "is_active");
  if (Object.keys(payload).length === 0) throw new AppError("At least one office field is required", 400);
  return payload;
};

export const validateOfficeManagerCreate = (body) => ({
  employee_external_id: requireString(body.employee_external_id, "employee_external_id", 50),
  fullname: requireString(body.fullname, "fullname", 150),
  email: validateEmail(body.email),
  phone_number: validateOptionalPhone(body.phone_number),
  password: validatePassword(body.password),
});

export const validateOfficeManagerUpdate = (body) => {
  const payload = {};
  if (body.employee_external_id !== undefined) payload.employee_external_id = requireString(body.employee_external_id, "employee_external_id", 50);
  if (body.fullname !== undefined) payload.fullname = requireString(body.fullname, "fullname", 150);
  if (body.email !== undefined) payload.email = validateEmail(body.email);
  if (body.phone_number !== undefined) payload.phone_number = validateOptionalPhone(body.phone_number);
  if (body.password !== undefined && body.password !== "") payload.password = validatePassword(body.password);
  const isActive = body.is_active ?? body.isActive;
  if (isActive !== undefined) payload.is_active = parseBoolean(isActive, "is_active");
  if (Object.keys(payload).length === 0) throw new AppError("At least one manager field is required", 400);
  return payload;
};

export const validateSharedCafeCreate = (body) => {
  if (!Array.isArray(body.office_ids) || body.office_ids.length === 0) {
    throw new AppError("Select at least one office", 400);
  }
  const officeIds = [...new Set(body.office_ids.map((id) => toPositiveInt(id, "office_id")))];
  const manager = body.manager ?? {};
  return {
    name: requireString(body.name, "name", 150),
    location: optionalString(body.location, "location", 255) ?? null,
    office_ids: officeIds,
    manager: {
      employee_external_id: requireString(manager.employee_external_id, "manager employee_external_id", 50),
      fullname: requireString(manager.fullname, "manager fullname", 150),
      email: validateEmail(manager.email),
      phone_number: validateOptionalPhone(manager.phone_number),
      password: validatePassword(manager.password, "manager password"),
    },
  };
};

export const validateSharedCafeUpdate = (body) => {
  const payload = {};
  if (body.name !== undefined) payload.name = requireString(body.name, "name", 150);
  if (body.location !== undefined) {
    payload.location = body.location === "" || body.location === null
      ? null
      : optionalString(body.location, "location", 255);
  }
  if (body.office_ids !== undefined) {
    if (!Array.isArray(body.office_ids) || body.office_ids.length === 0) {
      throw new AppError("Select at least one office", 400);
    }
    payload.office_ids = [...new Set(body.office_ids.map((id) => toPositiveInt(id, "office_id")))];
  }
  if (Object.keys(payload).length === 0) throw new AppError("At least one cafe field is required", 400);
  return payload;
};
