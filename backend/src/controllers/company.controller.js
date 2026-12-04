import { successResponse } from "../utils/response.js";
import { processMonthlyPayments } from "../jobs/monthlyPayments.job.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { parsePagination } from "../validators/common.validators.js";
import { sendReportResponse } from "../utils/report.js";
import {
  assignMonthlyBalance,
  assignGroupMonthlyBalance,
  approveMonthlyAllocationRequest,
  activateMonthlyPaymentSchedule,
  createMonthlyAllocationApprovalRequest,
  createMonthlyPaymentSchedule,
  getAutomaticMonthlyAllocationStatus,
  getMonthlyAllowancePreview,
  createDepartment,
  createCafe,
  createCompanyManager,
  createEmployee,
  changeCompanyManagerPassword,
  deleteDepartment,
  removeCafe,
  generateFinancialReport,
  generateDepartmentUsageReport,
  generateMonthlyReport,
  listEmployees,
  listDepartments,
  listFeedback,
  listCafes,
  removeEmployee,
  removeAllEmployees,
  resetEmployeePassword,
  setEmployeeActive,
  updateDepartment,
  updateEmployee,
  updateMonthlyAllocation,
  updateAutomaticMonthlyAllocationSetting,
  issuePrintableEmployeeQr,
  issueAllPrintableEmployeeQrs,
  previewExpiredBalancesForDepartment,
  restoreExpiredBalancesForDepartment,
} from "../services/company.service.js";
import {
  validateAllocationCreate,
  validateGroupAllocation,
  validateScheduleActivation,
  validateAllocationUpdate,
  validateAutomaticAllocationSetting,
  validateMonthlyAllocationApproval,
  validateMonthlyPaymentSchedule,
  validateCompanyReportQuery,
  validateDepartmentUsageReportQuery,
  validateCafeCreate,
  validateCafeManagerCreate,
  validateCompanyManagerCreate,
  validateDepartmentCreate,
  validateDepartmentUpdate,
  validateEmployeeCreate,
  validateEmployeeQuery,
  validateEmployeeUpdate,
  validateFeedbackQuery,
  validateId,
  validatePasswordReset,
  validateManagerPasswordChange,
  validateExpiredBalancePreviewQuery,
  validateExpiredBalanceRestoration,
  validateEmployeeQrDepartmentFilter,
} from "../validators/company.validators.js";

export const addCafe = asyncHandler(async (req, res) => {
  const cafe = await createCafe(req.user, validateCafeCreate(req.body), req.ip);
  return successResponse(res, cafe, "Cafe created successfully", 201);
});

export const getCafes = asyncHandler(async (req, res) => {
  const cafes = await listCafes(req.user);
  return successResponse(res, cafes, "Cafes fetched successfully");
});

export const deleteCafe = asyncHandler(async (req, res) => {
  const cafe = await removeCafe(req.user, validateId(req.params, "cafe id"), req.ip);
  return successResponse(res, cafe, "Cafe deleted successfully");
});

export const addCafeManager = asyncHandler(async (req, res) => {
  const payload = validateCafeManagerCreate(req.body);
  const manager = await createEmployee(req.user, {
    ...payload,
    department_id: null,
    roles: ["cafe_manager"],
  }, req.ip);
  return successResponse(res, manager, "Cafe manager created successfully", 201);
});

export const addEmployee = asyncHandler(async (req, res) => {
  const employee = await createEmployee(req.user, validateEmployeeCreate(req.body), req.ip);
  return successResponse(res, employee, "Employee created successfully", 201);
});

export const addCompanyManager = asyncHandler(async (req, res) => {
  const manager = await createCompanyManager(req.user, validateCompanyManagerCreate(req.body), req.ip);
  return successResponse(res, manager, "Company manager created successfully", 201);
});

export const changeOwnPassword = asyncHandler(async (req, res) => {
  const result = await changeCompanyManagerPassword(req.user, validateManagerPasswordChange(req.body), req.ip);
  return successResponse(res, result, "Password updated successfully");
});

export const getEmployees = asyncHandler(async (req, res) => {
  const data = await listEmployees(req.user, validateEmployeeQuery(req.query), parsePagination(req.query, 5000), req.ip);
  return successResponse(res, data, "Employees fetched successfully");
});

export const editEmployee = asyncHandler(async (req, res) => {
  const employee = await updateEmployee(
    req.user,
    validateId(req.params, "employee id"),
    validateEmployeeUpdate(req.body),
    req.ip,
  );
  return successResponse(res, employee, "Employee updated successfully");
});

export const deleteEmployee = asyncHandler(async (req, res) => {
  const employee = await removeEmployee(req.user, validateId(req.params, "employee id"), req.ip);
  return successResponse(res, employee, "Employee removed successfully");
});

export const deleteAllEmployees = asyncHandler(async (req, res) => {
  const result = await removeAllEmployees(req.user, req.ip);
  return successResponse(res, result, `${result.deleted} employee account(s) removed successfully`);
});

export const activateEmployee = asyncHandler(async (req, res) => {
  const employee = await setEmployeeActive(req.user, validateId(req.params, "employee id"), true, req.ip);
  return successResponse(res, employee, "Employee activated successfully");
});

export const deactivateEmployee = asyncHandler(async (req, res) => {
  const employee = await setEmployeeActive(req.user, validateId(req.params, "employee id"), false, req.ip);
  return successResponse(res, employee, "Employee deactivated successfully");
});

export const addDepartment = asyncHandler(async (req, res) => {
  const department = await createDepartment(req.user, validateDepartmentCreate(req.body), req.ip);
  return successResponse(res, department, "Department created successfully", 201);
});

export const editDepartment = asyncHandler(async (req, res) => {
  const department = await updateDepartment(
    req.user,
    validateId(req.params, "department id"),
    validateDepartmentUpdate(req.body),
    req.ip,
  );
  return successResponse(res, department, "Department updated successfully");
});

export const removeDepartment = asyncHandler(async (req, res) => {
  const department = await deleteDepartment(req.user, validateId(req.params, "department id"), req.ip);
  return successResponse(res, department, "Department deleted successfully");
});

export const getDepartments = asyncHandler(async (req, res) => {
  const departments = await listDepartments(req.user, req.ip);
  return successResponse(res, departments, "Departments fetched successfully");
});

export const allocateBalance = asyncHandler(async (req, res) => {
  const allocation = await assignMonthlyBalance(req.user, validateAllocationCreate(req.body), req.ip);
  return successResponse(res, allocation, "Monthly balance allocated successfully", 201);
});

export const allocateGroupBalance = asyncHandler(async (req, res) => {
  const result = await assignGroupMonthlyBalance(req.user, validateGroupAllocation(req.body), req.ip);
  return successResponse(res, result, "Group balance allocated successfully", 201);
});

export const restoreExpiredBalances = asyncHandler(async (req, res) => {
  const result = await restoreExpiredBalancesForDepartment(req.user, validateExpiredBalanceRestoration(req.body), req.ip);
  return successResponse(res, result, `Restored expired balances for ${result.restored_count} employee(s)`);
});

export const previewExpiredBalances = asyncHandler(async (req, res) => {
  const result = await previewExpiredBalancesForDepartment(req.user, validateExpiredBalancePreviewQuery(req.query), req.ip);
  return successResponse(res, result, "Eligible expired balances previewed successfully");
});

export const monthlyAllowancePreview = asyncHandler(async (req, res) => {
  const month = req.query.month ? validateMonthlyAllocationApproval(req.query).month : undefined;
  const preview = await getMonthlyAllowancePreview(month, req.user.headOfficeId);
  return successResponse(res, preview, "Monthly allowance calculated successfully");
});

export const automaticMonthlyAllocationStatus = asyncHandler(async (req, res) => {
  const status = await getAutomaticMonthlyAllocationStatus(req.user);
  return successResponse(res, status, "Automatic monthly allocation status fetched successfully");
});

export const setAutomaticMonthlyAllocation = asyncHandler(async (req, res) => {
  const status = await updateAutomaticMonthlyAllocationSetting(
    req.user,
    validateAutomaticAllocationSetting(req.body),
    req.ip,
  );
  return successResponse(res, status, "Automatic monthly allocation setting updated");
});

export const requestMonthlyAllocationApproval = asyncHandler(async (req, res) => {
  const { month } = validateMonthlyAllocationApproval(req.body);
  const approval = await createMonthlyAllocationApprovalRequest(req.user, month, req.ip);
  return successResponse(res, approval, "Monthly allocation prepared for manager approval", 201);
});

export const approveMonthlyAllocation = asyncHandler(async (req, res) => {
  const approval = await approveMonthlyAllocationRequest(
    req.user,
    validateId(req.params, "approval id"),
    req.ip,
  );
  return successResponse(res, approval, "Monthly allocation approved and processed");
});

export const scheduleMonthlyPayment = asyncHandler(async (req, res) => {
  const schedule = await createMonthlyPaymentSchedule(req.user, validateMonthlyPaymentSchedule(req.body), req.ip);
  // A schedule is tied to the exact date selected by the manager.  Comparing
  // only the day number would also pay a schedule set for (for example) the
  // 3rd of a future month when it is created on the 3rd today.
  const today = new Date().toISOString().slice(0, 10);
  const paymentDate = schedule.payment_date?.toISOString().slice(0, 10);
  if (paymentDate === today) {
    await processMonthlyPayments();
  }
  return successResponse(res, schedule, "Monthly payment schedule created successfully", 201);
});

export const activatePaymentSchedule = asyncHandler(async (req, res) => {
  const schedule = await activateMonthlyPaymentSchedule(
    req.user,
    validateId(req.params, "schedule id"),
    validateScheduleActivation(req.body),
    req.ip,
  );
  return successResponse(res, schedule, "Scheduled payment activated successfully");
});

export const editAllocation = asyncHandler(async (req, res) => {
  const allocation = await updateMonthlyAllocation(
    req.user,
    validateId(req.params, "allocation id"),
    validateAllocationUpdate(req.body),
    req.ip,
  );
  return successResponse(res, allocation, "Monthly allocation updated successfully");
});

export const monthlyReport = asyncHandler(async (req, res) => {
  const report = await generateMonthlyReport(req.user, validateCompanyReportQuery(req.query), req.ip);

  if (report.format === "json") {
    return successResponse(res, report.data, "Monthly report generated successfully");
  }

  return sendReportResponse(res, report);
});

export const financialReport = asyncHandler(async (req, res) => {
  const report = await generateFinancialReport(req.user, validateCompanyReportQuery(req.query), req.ip);

  if (report.format === "json") {
    return successResponse(res, report.data, "Financial report generated successfully");
  }

  return sendReportResponse(res, report);
});

export const departmentUsageReport = asyncHandler(async (req, res) => {
  const report = await generateDepartmentUsageReport(req.user, validateDepartmentUsageReportQuery(req.query), req.ip);
  if (report.format === "json") return successResponse(res, report.data, "Department usage report generated successfully");
  return sendReportResponse(res, report);
});

export const feedback = asyncHandler(async (req, res) => {
  const data = await listFeedback(req.user, validateFeedbackQuery(req.query), parsePagination(req.query), req.ip);
  return successResponse(res, data, "Feedback fetched successfully");
});

export const resetPassword = asyncHandler(async (req, res) => {
  const result = await resetEmployeePassword(req.user, validatePasswordReset(req.body), req.ip);
  return successResponse(res, result, "Password reset successfully");
});

export const generateEmployeeQr = asyncHandler(async (req, res) => {
  const qr = await issuePrintableEmployeeQr(req.user, validateId(req.params, "employee id"), req.ip);
  return successResponse(res, qr, "Printable employee QR code generated successfully");
});

export const generateAllEmployeeQrs = asyncHandler(async (req, res) => {
  const { department_id } = validateEmployeeQrDepartmentFilter(req.body);
  const qrCodes = await issueAllPrintableEmployeeQrs(req.user, req.ip, department_id);
  return successResponse(res, qrCodes, "Printable employee QR codes generated successfully");
});
