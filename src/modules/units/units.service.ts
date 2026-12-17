import { Prisma } from "@prisma/client";
import ApiError from "../../common/utils/ApiError";
import {
  availabilityQueryDto,
  listUnitsQueryDto,
  updateUnitsDto,
  unitsDto,
} from "./units.validation";
import { unitServiceDependencies } from "./dependencies/units.dependencies";

export { unitServiceDependencies } from "./dependencies/units.dependencies";

const verifyUnit = async (unitId: string, ownerId: string) => {
  const unit = await unitServiceDependencies.prisma.unit.findUnique({
    where: { id: unitId },
  });

  if (!unit) {
    throw new ApiError(404, "This unit is not found");
  }

  if (unit.deletedAt) {
    throw new ApiError(404, "This unit is not found");
  }

  if (unit.ownerId !== ownerId) {
    throw new ApiError(403, "Not your unit");
  }
};

export async function createUnitService(ownerId: string, data: unitsDto) {
  const unit = await unitServiceDependencies.prisma.unit.create({
    data: { ...data, ownerId },
  });

  return unit;
}

export async function updateUnitService(
  unitId: string,
  ownerId: string,
  data: updateUnitsDto,
) {
  const unit = await unitServiceDependencies.prisma.unit.findUnique({
    where: { id: unitId },
  });

  if (!unit) {
    throw new ApiError(404, "this unit is not found");
  }

  if (unit.deletedAt) {
    throw new ApiError(404, "this unit is not found");
  }

  if (unit.ownerId !== ownerId) {
    throw new ApiError(403, "Not your unit");
  }

  const updatedUnit = await unitServiceDependencies.prisma.unit.update({
    where: { id: unitId },
    data: { ...data },
  });

  return updatedUnit;
}

export async function listUnitsService(filters: listUnitsQueryDto) {
  const { cityId, categoryId, minPrice, maxPrice, page, limit } = filters;

  const where: Prisma.UnitWhereInput = {
    isActive: true,
    deletedAt: null,
  };

  if (cityId) where.cityId = cityId;
  if (categoryId) where.categoryId = categoryId;

  const priceFilter: Prisma.IntFilter = {};
  if (minPrice !== undefined) priceFilter.gte = minPrice;
  if (maxPrice !== undefined) priceFilter.lte = maxPrice;
  if (Object.keys(priceFilter).length > 0) {
    where.pricePerNight = priceFilter;
  }

  const [listedUnits, total] = await Promise.all([
    unitServiceDependencies.prisma.unit.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      include: { photos: true },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    }),
    unitServiceDependencies.prisma.unit.count({ where }),
  ]);

  return {
    units: listedUnits,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_AVAILABILITY_DAYS = 366;

/**
 * Date ranges in [from, to) that are taken by pending or confirmed bookings.
 * Every night outside these ranges is free. Ranges are half-open: a range's
 * checkOut day is free to check in on.
 */
export async function getUnitAvailabilityService(
  unitId: string,
  query: availabilityQueryDto,
) {
  const unit = await unitServiceDependencies.prisma.unit.findFirst({
    where: { id: unitId, deletedAt: null, isActive: true },
  });

  if (!unit) {
    throw new ApiError(404, "this unit is not found");
  }

  const from = query.from ?? new Date(new Date().toISOString().slice(0, 10));
  const to = query.to ?? new Date(from.getTime() + 365 * DAY_MS);

  if (to <= from) {
    throw new ApiError(400, "to must be after from");
  }

  if (to.getTime() - from.getTime() > MAX_AVAILABILITY_DAYS * DAY_MS) {
    throw new ApiError(
      400,
      `The date range can be at most ${MAX_AVAILABILITY_DAYS} days`,
    );
  }

  const bookings = await unitServiceDependencies.prisma.booking.findMany({
    where: {
      unitId,
      status: { in: ["PENDING", "CONFIRMED"] },
      checkIn: { lt: to },
      checkOut: { gt: from },
    },
    select: { checkIn: true, checkOut: true },
    orderBy: { checkIn: "asc" },
  });

  return {
    unitId,
    from,
    to,
    bookedRanges: bookings.map((b) => ({
      checkIn: b.checkIn,
      checkOut: b.checkOut,
    })),
  };
}

export async function getUnitByIdService(id: string) {
  const unit = await unitServiceDependencies.prisma.unit.findFirst({
    where: { id, deletedAt: null, isActive: true },
    include: {
      photos: true,
      city: true,
      currency: true,
      category: true,
      owner: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
    },
  });

  if (!unit) {
    throw new ApiError(404, "this unit is not found");
  }

  return unit;
}

export async function listMyUnitsService(ownerId: string) {
  const units = await unitServiceDependencies.prisma.unit.findMany({
    where: { ownerId, deletedAt: null },
    include: { photos: true },
  });

  return units;
}

export async function deactivateUnitService(unitId: string, ownerId: string) {
  await verifyUnit(unitId, ownerId);
  const unit = await unitServiceDependencies.prisma.unit.update({
    where: { id: unitId },
    data: { isActive: false },
  });

  if (!unit) {
    throw new ApiError(500, "server error!");
  }
  return unit;
}

export async function activateUnitService(unitId: string, ownerId: string) {
  await verifyUnit(unitId, ownerId);
  const unit = await unitServiceDependencies.prisma.unit.update({
    where: { id: unitId },
    data: { isActive: true },
  });

  if (!unit) {
    throw new ApiError(500, "server error!");
  }
  return unit;
}

export async function softDeleteUnitService(unitId: string, ownerId: string) {
  await verifyUnit(unitId, ownerId);
  const unit = await unitServiceDependencies.prisma.unit.update({
    where: { id: unitId },
    data: { deletedAt: new Date() },
  });

  if (!unit) {
    throw new ApiError(500, "server error!");
  }
  return unit;
}

export const unitServices = {
  createUnitService,
  updateUnitService,
  listUnitsService,
  getUnitByIdService,
  getUnitAvailabilityService,
  listMyUnitsService,
  activateUnitService,
  softDeleteUnitService,
  deactivateUnitService,
};
