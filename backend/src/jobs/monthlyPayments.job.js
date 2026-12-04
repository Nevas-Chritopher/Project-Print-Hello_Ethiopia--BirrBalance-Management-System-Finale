import cron from "node-cron";
import prisma from "../config/db.js";
import {
  assignMonthlyBalance,
  processAutomaticMonthlyAllocations,
} from "../services/company.service.js";
import { getCurrentMonthRange, getAddisAbabaDateParts } from "../utils/date.js";

export const processMonthlyPayments = async () => {
  const now = new Date();
  const { month } = getCurrentMonthRange();
  const todayParts = getAddisAbabaDateParts(now);
  const today = new Date(Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day));
  const day = today.getUTCDate();
  const schedules = await prisma.monthly_payment_schedules.findMany({
    where: {
      is_active: true,
      head_office_id: { not: null },
      last_processed_month: { not: month },
      // payout_day keeps schedules created before payment_date was introduced working.
      OR: [{ payment_date: today }, { payment_date: null, payout_day: day }],
    },
  });

  for (const schedule of schedules) {
    let actorId = schedule.created_by;
    if (!actorId) {
      const manager = await prisma.users.findFirst({
        where: {
          head_office_id: schedule.head_office_id,
          user_roles: { some: { roles: { name: "company_manager" } } },
        },
        select: { id: true },
      });
      actorId = manager?.id;
    }
    if (!actorId) {
      console.error(`Monthly payment schedule ${schedule.id} has no company manager in its office.`);
      continue;
    }

    const employees = await prisma.users.findMany({
      where: {
        is_active: true,
        head_office_id: schedule.head_office_id,
        ...(schedule.applies_to_all ? {} : { department_id: schedule.department_id }),
        user_roles: { some: { roles: { name: "employee" } } },
      },
      select: { id: true },
    });

    for (const employee of employees) {
      try {
        await assignMonthlyBalance({ id: actorId, headOfficeId: schedule.head_office_id }, {
          user_id: employee.id,
          amount: Number(schedule.amount),
          month,
        }, null);
      } catch (error) {
        if (error?.statusCode !== 409) console.error("Monthly payment allocation failed:", error);
      }
    }

    await prisma.monthly_payment_schedules.update({
      where: { id: schedule.id },
      data: { last_processed_month: month, updated_at: new Date() },
    });
  }

  try {
    await processAutomaticMonthlyAllocations();
  } catch (error) {
    const missingAllocationSettingsTable = error?.code === "P2021"
      && [error?.meta?.table, error?.meta?.modelName, error?.message]
        .some((value) => String(value ?? "").includes("monthly_allocation_settings"));
    if (!missingAllocationSettingsTable) {
      throw error;
    }
    console.error(
      "Automatic monthly allocation was skipped because its database table is missing. Run `npm run prisma:migrate` and restart the backend.",
      error,
    );
  }
};

export const startMonthlyPaymentsJob = () => {
  cron.schedule("5 0 * * *", () => {
    processMonthlyPayments().catch((error) => console.error("Monthly payment job failed:", error));
  });
  // Catch up a payment due today when the server starts after midnight.
  processMonthlyPayments().catch((error) => console.error("Initial monthly payment processing failed:", error));
  console.log("Monthly payment cron job scheduled.");
};
