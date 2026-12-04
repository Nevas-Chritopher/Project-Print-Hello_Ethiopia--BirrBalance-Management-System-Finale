import bcrypt from "bcrypt";
import prisma from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { removeEmployeesAndRelatedRecords } from "./company.service.js";

const normalizeUserId = (value) => String(value ?? "").trim().toUpperCase();

export const listHeadOffices = async () => {
  const offices = await prisma.head_offices.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { cafes: true, departments: true } },
    },
  });
  const employeeCounts = await prisma.users.groupBy({
    by: ["head_office_id"],
    where: {
      head_office_id: { in: offices.map((office) => office.id) },
      user_roles: { some: { roles: { name: "employee" } } },
    },
    _count: { _all: true },
  });
  const countsByOffice = new Map(employeeCounts.map((entry) => [entry.head_office_id, entry._count._all]));
  return offices.map((office) => ({
    ...office,
    employee_count: countsByOffice.get(office.id) ?? 0,
  }));
};

export const createHeadOffice = async (actor, payload) => {
  const name = String(payload.name ?? "").trim();
  if (!name) throw new AppError("Office name is required", 400);

  const existing = await prisma.head_offices.findUnique({ where: { name } });
  if (existing) throw new AppError("A head office with this name already exists", 409);

  const office = await prisma.head_offices.create({
    data: { name, location: payload.location?.trim() || null },
  });
  await writeAdminAudit(actor.id, "super_admin.office.create", "head_offices", office.id, `Created office ${office.name}`);
  return office;
};

export const updateHeadOffice = async (actor, officeId, payload) => {
  const office = await prisma.head_offices.findUnique({ where: { id: officeId } });
  if (!office) throw new AppError("Head office not found", 404);

  const updated = await prisma.head_offices.update({
    where: { id: officeId },
    data: {
      ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
      ...(payload.location !== undefined ? { location: payload.location?.trim() || null } : {}),
      ...((payload.is_active ?? payload.isActive) !== undefined ? { is_active: payload.is_active ?? payload.isActive } : {}),
      updated_at: new Date(),
    },
  });
  await writeAdminAudit(actor.id, "super_admin.office.update", "head_offices", officeId, `Updated office ${updated.name}`);
  return updated;
};

export const deleteHeadOffice = async (actor, officeId) => {
  return prisma.$transaction(async (tx) => {
    const office = await tx.head_offices.findUnique({
      where: { id: officeId },
      select: { id: true, name: true },
    });
    if (!office) throw new AppError("Head office not found", 404);

    const sharedCafeManagers = await tx.users.findMany({
      where: {
        head_office_id: officeId,
        user_roles: { some: { roles: { name: "cafe_manager" } } },
        cafe_staff: {
          cafes: {
            office_assignments: {
              some: { head_office_id: { not: officeId } },
            },
          },
        },
      },
      select: { id: true, cafe_staff: { select: { cafe_id: true } } },
    });
    const preservedManagerIds = new Set(sharedCafeManagers.map((manager) => manager.id));
    const userIds = (await tx.users.findMany({
      where: {
        head_office_id: officeId,
        NOT: { user_roles: { some: { roles: { name: "super_admin" } } } },
      },
      select: { id: true },
    })).map((user) => user.id).filter((id) => !preservedManagerIds.has(id));
    await tx.monthly_payment_schedules.deleteMany({ where: { head_office_id: officeId } });
    await removeEmployeesAndRelatedRecords(tx, userIds);
    if (userIds.length) {
      await tx.users.deleteMany({ where: { id: { in: userIds } } });
    }

    await tx.cafe_office_assignments.deleteMany({ where: { head_office_id: officeId } });
    for (const manager of sharedCafeManagers) {
      const remainingAssignment = await tx.cafe_office_assignments.findFirst({
        where: { cafe_id: manager.cafe_staff.cafe_id },
        orderBy: { head_office_id: "asc" },
        select: { head_office_id: true },
      });
      if (remainingAssignment) {
        await tx.users.update({
          where: { id: manager.id },
          data: { head_office_id: remainingAssignment.head_office_id },
        });
      }
    }

    const ownedCafes = await tx.cafes.findMany({
      where: { head_office_id: officeId },
      select: { id: true },
    });
    for (const cafe of ownedCafes) {
      const remainingAssignment = await tx.cafe_office_assignments.findFirst({
        where: { cafe_id: cafe.id },
        orderBy: { head_office_id: "asc" },
        select: { head_office_id: true },
      });
      await tx.cafes.update({
        where: { id: cafe.id },
        data: {
          head_office_id: remainingAssignment?.head_office_id ?? null,
          ...(!remainingAssignment ? { is_active: false } : {}),
        },
      });
    }

    await tx.departments.deleteMany({ where: { head_office_id: officeId } });
    await writeAdminAudit(actor.id, "super_admin.office.delete", "head_offices", officeId, `Deleted office ${office.name} and ${userIds.length} associated account(s)`, tx);
    await tx.head_offices.delete({ where: { id: officeId } });
    return { id: officeId, deleted_accounts: userIds.length };
  }, { timeout: 60000 });
};

const writeAdminAudit = (userId, action, entityType, entityId, description, tx = prisma) => tx.audit_logs.create({
  data: { user_id: userId, action, entity_type: entityType, entity_id: entityId, description },
});

export const listOfficeManagers = (officeId) => prisma.users.findMany({
  where: {
    head_office_id: officeId,
    user_roles: { some: { roles: { name: "company_manager" } } },
  },
  orderBy: { fullname: "asc" },
  select: {
    id: true,
    employee_external_id: true,
    fullname: true,
    email: true,
    phone_number: true,
    is_active: true,
    created_at: true,
  },
});

export const createOfficeManager = async (officeId, payload) => {
  const office = await prisma.head_offices.findUnique({ where: { id: officeId } });
  if (!office) throw new AppError("Head office not found", 404);

  const employeeExternalId = normalizeUserId(payload.employee_external_id);
  const fullname = String(payload.fullname ?? "").trim();
  const password = String(payload.password ?? "");
  if (!employeeExternalId || !fullname || !password) {
    throw new AppError("Manager ID, full name, and password are required", 400);
  }

  const existing = await prisma.users.findUnique({ where: { employee_external_id: employeeExternalId } });
  if (existing) throw new AppError("This manager ID is already in use", 409);

  const role = await prisma.roles.upsert({
    where: { name: "company_manager" },
    update: {},
    create: { name: "company_manager" },
  });

  const manager = await prisma.users.create({
    data: {
      employee_external_id: employeeExternalId,
      fullname,
      email: payload.email?.trim() || null,
      phone_number: payload.phone_number?.trim() || null,
      password_hash: await bcrypt.hash(password, 12),
      head_office_id: officeId,
      department_id: null,
      is_active: true,
      user_roles: { create: [{ role_id: role.id }] },
    },
    select: {
      id: true,
      employee_external_id: true,
      fullname: true,
      email: true,
      phone_number: true,
      is_active: true,
      created_at: true,
    },
  });
  await writeAdminAudit(payload.actorId ?? null, "super_admin.office_manager.create", "users", manager.id, `Created company manager ${manager.fullname} for office ${office.name}`);
  return manager;
};

export const updateOfficeManager = async (actorId, officeId, managerId, payload) => {
  const manager = await prisma.users.findFirst({
    where: {
      id: managerId,
      head_office_id: officeId,
      user_roles: { some: { roles: { name: "company_manager" } } },
    },
  });
  if (!manager) throw new AppError("Office manager not found", 404);

  const data = {
    ...(payload.employee_external_id !== undefined ? { employee_external_id: normalizeUserId(payload.employee_external_id) } : {}),
    ...(payload.fullname !== undefined ? { fullname: payload.fullname.trim() } : {}),
    ...(payload.email !== undefined ? { email: payload.email?.trim() || null } : {}),
    ...(payload.phone_number !== undefined ? { phone_number: payload.phone_number?.trim() || null } : {}),
    ...((payload.is_active ?? payload.isActive) !== undefined ? { is_active: payload.is_active ?? payload.isActive } : {}),
    ...(payload.password ? { password_hash: await bcrypt.hash(payload.password, 12) } : {}),
    updated_at: new Date(),
  };

  const updated = await prisma.users.update({
    where: { id: managerId },
    data,
    select: {
      id: true,
      employee_external_id: true,
      fullname: true,
      email: true,
      phone_number: true,
      is_active: true,
      created_at: true,
    },
  });
  await writeAdminAudit(actorId, "super_admin.office_manager.update", "users", managerId, `Updated company manager ${updated.fullname}`);
  return updated;
};

export const deleteOfficeManager = async (actorId, officeId, managerId) => {
  return prisma.$transaction(async (tx) => {
    const manager = await tx.users.findFirst({
      where: {
        id: managerId,
        head_office_id: officeId,
        user_roles: { some: { roles: { name: "company_manager" } } },
      },
      select: { id: true, fullname: true },
    });
    if (!manager) throw new AppError("Office manager not found", 404);

    await tx.monthly_payment_schedules.deleteMany({ where: { created_by: managerId } });
    await removeEmployeesAndRelatedRecords(tx, [managerId]);
    await tx.users.delete({ where: { id: managerId } });
    await writeAdminAudit(actorId, "super_admin.office_manager.delete", "users", managerId, `Deleted company manager ${manager.fullname} from office ${officeId}`, tx);
    return { id: managerId };
  });
};

export const listSuperAdminCafes = async () => {
  const cafes = await prisma.cafes.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      location: true,
      is_active: true,
      office_assignments: {
        orderBy: { head_office_id: "asc" },
        select: { head_offices: { select: { id: true, name: true, is_active: true } } },
      },
      head_office: { select: { id: true, name: true, is_active: true } },
      cafe_staff: {
        where: { users: { user_roles: { some: { roles: { name: "cafe_manager" } } } } },
        orderBy: { user_id: "asc" },
        select: {
          users: {
            select: {
              id: true,
              employee_external_id: true,
              fullname: true,
              email: true,
              phone_number: true,
              is_active: true,
            },
          },
        },
      },
    },
  });

  return cafes.map((cafe) => ({
    id: cafe.id,
    name: cafe.name,
    location: cafe.location,
    is_active: cafe.is_active,
    offices: [
      ...(cafe.head_office ? [cafe.head_office] : []),
      ...cafe.office_assignments.map((assignment) => assignment.head_offices),
    ].filter((office, index, list) => list.findIndex((entry) => entry.id === office.id) === index),
    managers: cafe.cafe_staff.map(({ users }) => users),
  }));
};

export const updateCafeManager = async (actorId, cafeId, managerId, payload) => {
  const manager = await prisma.users.findFirst({
    where: {
      id: managerId,
      cafe_staff: { cafe_id: cafeId },
      user_roles: { some: { roles: { name: "cafe_manager" } } },
    },
    select: { id: true, fullname: true },
  });
  if (!manager) throw new AppError("Cafe manager not found for this cafe", 404);

  const data = {
    ...(payload.employee_external_id !== undefined ? { employee_external_id: normalizeUserId(payload.employee_external_id) } : {}),
    ...(payload.fullname !== undefined ? { fullname: payload.fullname.trim() } : {}),
    ...(payload.email !== undefined ? { email: payload.email?.trim().toLowerCase() || null } : {}),
    ...(payload.phone_number !== undefined ? { phone_number: payload.phone_number?.trim() || null } : {}),
    ...(payload.is_active !== undefined ? { is_active: payload.is_active } : {}),
    ...(payload.password ? { password_hash: await bcrypt.hash(payload.password, 12) } : {}),
    updated_at: new Date(),
  };
  const updated = await prisma.users.update({
    where: { id: managerId },
    data,
    select: {
      id: true,
      employee_external_id: true,
      fullname: true,
      email: true,
      phone_number: true,
      is_active: true,
    },
  });
  await writeAdminAudit(actorId, "super_admin.cafe_manager.update", "users", managerId, `Updated cafe manager ${updated.fullname} for cafe ${cafeId}`);
  return updated;
};

export const deleteCafeManager = async (actorId, cafeId, managerId) => {
  return prisma.$transaction(async (tx) => {
    const manager = await tx.users.findFirst({
      where: {
        id: managerId,
        cafe_staff: { cafe_id: cafeId },
        user_roles: { some: { roles: { name: "cafe_manager" } } },
      },
      select: { id: true, fullname: true },
    });
    if (!manager) throw new AppError("Cafe manager not found for this cafe", 404);

    await removeEmployeesAndRelatedRecords(tx, [managerId]);
    await tx.users.delete({ where: { id: managerId } });
    await writeAdminAudit(actorId, "super_admin.cafe_manager.delete", "users", managerId, `Deleted cafe manager ${manager.fullname} from cafe ${cafeId}`, tx);
    return { id: managerId };
  });
};

export const createSharedCafe = async (actor, payload) => {
  const name = String(payload.name ?? "").trim();
  const location = String(payload.location ?? "").trim() || null;
  const officeIds = [...new Set((payload.office_ids ?? []).map(Number))];
  const manager = payload.manager ?? {};
  const employeeExternalId = normalizeUserId(manager.employee_external_id);
  const fullname = String(manager.fullname ?? "").trim();
  const password = String(manager.password ?? "");

  if (!name || officeIds.length === 0 || !employeeExternalId || !fullname || !password) {
    throw new AppError("Cafe name, at least one office, and manager details are required", 400);
  }

  return prisma.$transaction(async (tx) => {
    const offices = await tx.head_offices.findMany({ where: { id: { in: officeIds }, is_active: true } });
    if (offices.length !== officeIds.length) throw new AppError("One or more selected offices are unavailable", 400);
    if (await tx.users.findUnique({ where: { employee_external_id: employeeExternalId } })) {
      throw new AppError("This manager ID is already in use", 409);
    }

    const role = await tx.roles.upsert({
      where: { name: "cafe_manager" },
      update: {},
      create: { name: "cafe_manager" },
    });
    const cafe = await tx.cafes.create({
      data: {
        name,
        location,
        head_office_id: officeIds.length === 1 ? officeIds[0] : null,
        office_assignments: {
          create: officeIds.map((head_office_id) => ({ head_office_id })),
        },
      },
    });
    const cafeManager = await tx.users.create({
      data: {
        employee_external_id: employeeExternalId,
        fullname,
        email: manager.email?.trim() || null,
        phone_number: manager.phone_number?.trim() || null,
        password_hash: await bcrypt.hash(password, 12),
        head_office_id: null,
        department_id: null,
        is_active: true,
        user_roles: { create: [{ role_id: role.id }] },
        cafe_staff: { create: { cafe_id: cafe.id } },
      },
      select: { id: true, employee_external_id: true, fullname: true },
    });

    await writeAdminAudit(actor.id, "super_admin.cafe.create", "cafes", cafe.id, `Created cafe ${cafe.name} for offices ${officeIds.join(", ")}`, tx);
    await writeAdminAudit(actor.id, "super_admin.cafe_manager.create", "users", cafeManager.id, `Created cafe manager ${cafeManager.fullname} for cafe ${cafe.name}`, tx);
    return { ...cafe, manager: cafeManager, office_ids: officeIds };
  });
};

export const updateSharedCafe = async (actor, cafeId, payload) => {
  return prisma.$transaction(async (tx) => {
    const cafe = await tx.cafes.findUnique({
      where: { id: cafeId },
      select: {
        id: true,
        name: true,
        head_office_id: true,
        office_assignments: { select: { head_office_id: true } },
      },
    });
    if (!cafe) throw new AppError("Cafe not found", 404);

    if (payload.office_ids) {
      const currentOfficeIds = [
        ...(cafe.head_office_id ? [cafe.head_office_id] : []),
        ...cafe.office_assignments.map((assignment) => assignment.head_office_id),
      ];
      const offices = await tx.head_offices.findMany({
        where: {
          id: { in: payload.office_ids },
          OR: [{ is_active: true }, { id: { in: currentOfficeIds } }],
        },
        select: { id: true },
      });
      if (offices.length !== payload.office_ids.length) {
        throw new AppError("One or more selected offices are unavailable", 400);
      }

      await tx.cafe_office_assignments.deleteMany({ where: { cafe_id: cafeId } });
      await tx.cafe_office_assignments.createMany({
        data: payload.office_ids.map((head_office_id) => ({ cafe_id: cafeId, head_office_id })),
      });
    }

    const updated = await tx.cafes.update({
      where: { id: cafeId },
      data: {
        ...(payload.name !== undefined ? { name: payload.name } : {}),
        ...(payload.location !== undefined ? { location: payload.location } : {}),
        ...(payload.office_ids ? { head_office_id: payload.office_ids.length === 1 ? payload.office_ids[0] : null } : {}),
      },
    });
    await writeAdminAudit(actor.id, "super_admin.cafe.update", "cafes", cafeId, `Updated cafe ${updated.name}`, tx);
    return updated;
  });
};

export const deleteSharedCafe = async (actor, cafeId) => {
  return prisma.$transaction(async (tx) => {
    const cafe = await tx.cafes.findUnique({
      where: { id: cafeId },
      select: {
        id: true,
        name: true,
        cafe_staff: { select: { user_id: true } },
      },
    });
    if (!cafe) throw new AppError("Cafe not found", 404);

    const orderCount = await tx.orders.count({ where: { cafe_id: cafeId } });
    if (orderCount > 0) {
      throw new AppError("This cafe has order history and cannot be deleted. Its records must be retained.", 409);
    }

    const staffIds = cafe.cafe_staff.map((staff) => staff.user_id);
    await tx.feedback.updateMany({ where: { cafe_id: cafeId }, data: { cafe_id: null } });
    await removeEmployeesAndRelatedRecords(tx, staffIds);
    await tx.users.deleteMany({ where: { id: { in: staffIds } } });
    await tx.cafes.delete({ where: { id: cafeId } });
    await writeAdminAudit(actor.id, "super_admin.cafe.delete", "cafes", cafeId, `Deleted cafe ${cafe.name}`, tx);

    return { id: cafeId };
  });
};

export const getSuperAdminProfile = (userId) => prisma.users.findUnique({
  where: { id: userId },
  select: { id: true, employee_external_id: true, fullname: true, email: true, phone_number: true },
});

export const updateSuperAdminProfile = async (userId, payload) => {
  const updated = await prisma.users.update({
    where: { id: userId },
    data: {
      ...(payload.fullname !== undefined ? { fullname: payload.fullname.trim() } : {}),
      ...(payload.email !== undefined ? { email: payload.email?.trim().toLowerCase() || null } : {}),
      ...(payload.phone_number !== undefined ? { phone_number: payload.phone_number?.trim() || null } : {}),
      updated_at: new Date(),
    },
    select: { id: true, employee_external_id: true, fullname: true, email: true, phone_number: true },
  });
  await writeAdminAudit(userId, "super_admin.profile.update", "users", userId, "Updated own profile");
  return updated;
};

export const changeSuperAdminPassword = async (userId, payload) => {
  const admin = await prisma.users.findUnique({ where: { id: userId }, select: { password_hash: true } });
  if (!admin || !(await bcrypt.compare(payload.old_password, admin.password_hash))) {
    throw new AppError("Current password is incorrect", 401);
  }
  await prisma.$transaction(async (tx) => {
    await tx.users.update({
      where: { id: userId },
      data: { password_hash: await bcrypt.hash(payload.new_password, 12), updated_at: new Date() },
    });
    await writeAdminAudit(userId, "super_admin.password.change", "users", userId, "Changed own password", tx);
  });
  return { changed: true };
};
