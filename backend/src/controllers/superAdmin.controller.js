import { asyncHandler } from "../utils/asyncHandler.js";
import { successResponse } from "../utils/response.js";
import { validateId } from "../validators/company.validators.js";
import {
  createHeadOffice,
  createSharedCafe,
  createOfficeManager,
  deleteCafeManager,
  deleteSharedCafe,
  changeSuperAdminPassword,
  deleteHeadOffice,
  deleteOfficeManager,
  getSuperAdminProfile,
  listHeadOffices,
  listSuperAdminCafes,
  listOfficeManagers,
  updateHeadOffice,
  updateSharedCafe,
  updateCafeManager,
  updateOfficeManager,
  updateSuperAdminProfile,
} from "../services/superAdmin.service.js";
import {
  validateOfficeManagerCreate,
  validateOfficeManagerUpdate,
  validateOfficeUpdate,
  validateSharedCafeCreate,
  validateSharedCafeUpdate,
  validateSuperAdminPasswordChange,
  validateSuperAdminProfileUpdate,
} from "../validators/superAdmin.validators.js";

export const getHeadOffices = asyncHandler(async (_req, res) => {
  return successResponse(res, await listHeadOffices(), "Head offices fetched successfully");
});

export const addHeadOffice = asyncHandler(async (req, res) => {
  const office = await createHeadOffice(req.user, req.body);
  return successResponse(res, office, "Head office created successfully", 201);
});

export const editHeadOffice = asyncHandler(async (req, res) => {
  const officeId = validateId(req.params, "office id");
  const office = await updateHeadOffice(req.user, officeId, validateOfficeUpdate(req.body));
  return successResponse(res, office, "Head office updated successfully");
});

export const removeHeadOffice = asyncHandler(async (req, res) => {
  const officeId = validateId(req.params, "office id");
  const result = await deleteHeadOffice(req.user, officeId);
  return successResponse(res, result, "Head office and its accounts deleted successfully");
});

export const getOfficeManagers = asyncHandler(async (req, res) => {
  const officeId = validateId(req.params, "office id");
  const managers = await listOfficeManagers(officeId);
  return successResponse(res, managers, "Office managers fetched successfully");
});

export const addOfficeManager = asyncHandler(async (req, res) => {
  const officeId = validateId(req.params, "office id");
  const manager = await createOfficeManager(officeId, { ...validateOfficeManagerCreate(req.body), actorId: req.user.id });
  return successResponse(res, manager, "Office manager created successfully", 201);
});

export const editOfficeManager = asyncHandler(async (req, res) => {
  const officeId = validateId(req.params, "office id");
  const managerId = validateId({ id: req.params.managerId }, "manager id");
  const manager = await updateOfficeManager(req.user.id, officeId, managerId, validateOfficeManagerUpdate(req.body));
  return successResponse(res, manager, "Office manager updated successfully");
});

export const removeOfficeManager = asyncHandler(async (req, res) => {
  const officeId = validateId(req.params, "office id");
  const managerId = validateId({ id: req.params.managerId }, "manager id");
  const result = await deleteOfficeManager(req.user.id, officeId, managerId);
  return successResponse(res, result, "Office manager deleted successfully");
});

export const addSharedCafe = asyncHandler(async (req, res) => {
  const cafe = await createSharedCafe(req.user, validateSharedCafeCreate(req.body));
  return successResponse(res, cafe, "Cafe and manager created successfully", 201);
});

export const getSuperAdminCafes = asyncHandler(async (_req, res) => {
  return successResponse(res, await listSuperAdminCafes(), "Cafes and assigned managers fetched successfully");
});

export const editSharedCafe = asyncHandler(async (req, res) => {
  const cafeId = validateId({ id: req.params.cafeId }, "cafe id");
  const cafe = await updateSharedCafe(req.user, cafeId, validateSharedCafeUpdate(req.body));
  return successResponse(res, cafe, "Cafe updated successfully");
});

export const removeSharedCafe = asyncHandler(async (req, res) => {
  const cafeId = validateId({ id: req.params.cafeId }, "cafe id");
  const result = await deleteSharedCafe(req.user, cafeId);
  return successResponse(res, result, "Cafe deleted successfully");
});

export const editCafeManager = asyncHandler(async (req, res) => {
  const cafeId = validateId({ id: req.params.cafeId }, "cafe id");
  const managerId = validateId({ id: req.params.managerId }, "manager id");
  const manager = await updateCafeManager(req.user.id, cafeId, managerId, validateOfficeManagerUpdate(req.body));
  return successResponse(res, manager, "Cafe manager updated successfully");
});

export const removeCafeManager = asyncHandler(async (req, res) => {
  const cafeId = validateId({ id: req.params.cafeId }, "cafe id");
  const managerId = validateId({ id: req.params.managerId }, "manager id");
  const result = await deleteCafeManager(req.user.id, cafeId, managerId);
  return successResponse(res, result, "Cafe manager deleted successfully");
});

export const getOwnProfile = asyncHandler(async (req, res) => {
  return successResponse(res, await getSuperAdminProfile(req.user.id), "Profile fetched successfully");
});

export const editOwnProfile = asyncHandler(async (req, res) => {
  const profile = await updateSuperAdminProfile(req.user.id, validateSuperAdminProfileUpdate(req.body));
  return successResponse(res, profile, "Profile updated successfully");
});

export const changeOwnPassword = asyncHandler(async (req, res) => {
  const result = await changeSuperAdminPassword(req.user.id, validateSuperAdminPasswordChange(req.body));
  return successResponse(res, result, "Password updated successfully");
});
