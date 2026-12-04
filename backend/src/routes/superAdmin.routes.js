import express from "express";
import { authenticate, requireRole } from "../middleware/auth.middleware.js";
import { ROLES } from "../config/constants.js";
import {
  addHeadOffice,
  addSharedCafe,
  editSharedCafe,
  editCafeManager,
  addOfficeManager,
  editHeadOffice,
  editOfficeManager,
  getHeadOffices,
  getSuperAdminCafes,
  getOfficeManagers,
  getOwnProfile,
  editOwnProfile,
  changeOwnPassword,
  removeHeadOffice,
  removeSharedCafe,
  removeCafeManager,
  removeOfficeManager,
} from "../controllers/superAdmin.controller.js";

const router = express.Router();
router.use(authenticate, requireRole(ROLES.SUPER_ADMIN));

router.get("/offices", getHeadOffices);
router.post("/offices", addHeadOffice);
router.patch("/offices/:id", editHeadOffice);
router.delete("/offices/:id", removeHeadOffice);
router.get("/offices/:id/managers", getOfficeManagers);
router.post("/offices/:id/managers", addOfficeManager);
router.patch("/offices/:id/managers/:managerId", editOfficeManager);
router.delete("/offices/:id/managers/:managerId", removeOfficeManager);
router.post("/cafes", addSharedCafe);
router.get("/cafes", getSuperAdminCafes);
router.patch("/cafes/:cafeId", editSharedCafe);
router.delete("/cafes/:cafeId", removeSharedCafe);
router.patch("/cafes/:cafeId/managers/:managerId", editCafeManager);
router.delete("/cafes/:cafeId/managers/:managerId", removeCafeManager);
router.get("/profile", getOwnProfile);
router.patch("/profile", editOwnProfile);
router.patch("/profile/password", changeOwnPassword);

export default router;
