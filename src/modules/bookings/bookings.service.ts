import ApiError from "../../common/utils/ApiError";
import { BookingStatus, Prisma } from "@prisma/client";
import { bookingServiceDependencies } from "./dependencies/bookings.dependencies";
import type { BookingTransaction } from "./types/bookings.types";

export { bookingServiceDependencies } from "./dependencies/bookings.dependencies";

const prisma = bookingServiceDependencies.prisma;

function validateDates(checkIn: Date, checkOut: Date) {
  if (
    Number.isNaN(checkIn.getTime()) ||
    Number.isNaN(checkOut.getTime()) ||
    checkOut <= checkIn
  ) {
    throw new ApiError(400, "Invalid booking dates");
  }
}

async function isUnitAvailable(
  tx: BookingTransaction,
  unitId: string,
  checkIn: Date,
  checkOut: Date,
  excludeBookingId?: string,
) {
  const bookedUnit = await tx.booking.findFirst({
    where: {
      ...(excludeBookingId && { id: { not: excludeBookingId } }),
      unitId: unitId,
      status: { in: ["PENDING", "CONFIRMED"] },
      checkIn: { lt: checkOut },
      checkOut: { gt: checkIn },
    },
  });

  return !bookedUnit;
}

function validateGuests(guests: number) {
  if (!Number.isInteger(guests) || guests < 1) {
    throw new ApiError(400, "guests must be a positive whole number");
  }
}

async function calculatePrice(
  unitId: string,
  checkIn: Date,
  checkOut: Date,
  guests: number,
  guestId: string,
) {
  validateDates(checkIn, checkOut);
  validateGuests(guests);
  const unit = await prisma.unit.findUnique({ where: { id: unitId } });

  if (!unit) {
    throw new ApiError(404, "Unit is not found!");
  }

  if (unit.deletedAt || !unit.isActive) {
    throw new ApiError(404, "Unit is not available");
  }

  if (unit.ownerId !== undefined && unit.ownerId === guestId) {
    throw new ApiError(400, "You can't book your own unit");
  }

  if (unit.maxGuests !== undefined && guests > unit.maxGuests) {
    throw new ApiError(
      400,
      `This unit allows at most ${unit.maxGuests} guests`,
    );
  }

  const numberOfNights: number =
    (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24);

  return numberOfNights * Number(unit.pricePerNight);
}

// Statuses a host may move a booking from, for each target status.
const allowedHostTransitions: Partial<Record<BookingStatus, BookingStatus[]>> =
  {
    CONFIRMED: ["PENDING"],
    REJECTED: ["PENDING"],
    COMPLETED: ["CONFIRMED"],
  };

async function checkHost(
  bookingId: string,
  hostId: string,
  status: BookingStatus,
) {
  const booking = await prisma.booking.findFirst({
    where: { id: bookingId },
    include: {
      unit: {
        select: {
          ownerId: true,
        },
      },
    },
  });

  if (!booking) {
    throw new ApiError(404, "Booking not found");
  }

  if (booking.unit.ownerId !== hostId) {
    throw new ApiError(403, "You are not authorized to access this unit!");
  }

  const allowedFrom = allowedHostTransitions[status] ?? [];
  if (!allowedFrom.includes(booking.status)) {
    throw new ApiError(
      409,
      `A ${String(booking.status).toLowerCase()} booking can't be marked ${status.toLowerCase()}`,
    );
  }

  if (status === "COMPLETED" && new Date(booking.checkOut) > new Date()) {
    throw new ApiError(409, "A booking can only be completed after check-out");
  }

  const updatedBooking = await prisma.booking.update({
    where: { id: bookingId },
    data: { status: status },
  });

  return updatedBooking;
}

export async function createBookingService(
  guestId: string,
  unitId: string,
  checkIn: Date,
  checkOut: Date,
  guests = 1,
) {
  validateDates(checkIn, checkOut);
  const totalPrice = await calculatePrice(
    unitId,
    checkIn,
    checkOut,
    guests,
    guestId,
  );
  if (isNaN(totalPrice) || totalPrice <= 0) {
    throw new ApiError(400, "Invalid pricing for the selected dates");
  }

  return await prisma.$transaction(async (tx) => {
    const units = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM "Unit" WHERE id = ${unitId} FOR UPDATE`;

    if (!units.length) {
      throw new ApiError(404, "Unit not found");
    }

    const isAvailable = await isUnitAvailable(tx, unitId, checkIn, checkOut);
    if (!isAvailable) {
      throw new ApiError(409, "Unit not available for these dates");
    }

    const booking = await tx.booking.create({
      data: {
        unitId,
        guestId,
        checkIn,
        checkOut,
        guests,
        totalPrice,
        status: "PENDING",
      },
    });

    return booking;
  });
}

export async function updateBookingService(
  bookingId: string,
  guestId: string,
  newDates: Date[],
  guests?: number,
) {
  const checkIn = newDates[0];
  const checkOut = newDates[1];
  if (!checkIn || !checkOut) {
    throw new ApiError(400, "Invalid booking dates");
  }
  validateDates(checkIn, checkOut);
  const existingBooking = await prisma.booking.findFirst({
    where: { id: bookingId, guestId: guestId },
  });

  if (!existingBooking) {
    throw new ApiError(404, "Booking not found");
  }

  if (existingBooking.status !== "PENDING") {
    throw new ApiError(400, "sorry, your booking can`t be undo..");
  }

  const { unitId } = existingBooking;
  const nextGuests = guests ?? existingBooking.guests ?? 1;

  const totalPrice = await calculatePrice(
    unitId,
    checkIn,
    checkOut,
    nextGuests,
    guestId,
  );
  if (isNaN(totalPrice) || totalPrice <= 0) {
    throw new ApiError(400, "Invalid pricing for the selected dates");
  }

  return await prisma.$transaction(async (tx) => {
    const units = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM "Unit" WHERE id = ${unitId} FOR UPDATE`;

    if (!units.length) {
      throw new ApiError(404, "Unit not found");
    }

    const isAvailable = await isUnitAvailable(
      tx,
      unitId,
      checkIn,
      checkOut,
      bookingId,
    );
    if (!isAvailable) {
      throw new ApiError(409, "Unit not available for these dates");
    }

    const updatedBooking = await tx.booking.update({
      where: { id: bookingId },
      data: { checkIn, checkOut, guests: nextGuests, totalPrice },
    });

    return updatedBooking;
  });
}

export async function cancelBookingService(bookingId: string, guestId: string) {
  const booking = await prisma.booking.findFirst({ where: { id: bookingId } });

  if (!booking) {
    throw new ApiError(404, "Booking for this unit is not found!");
  }

  if (booking.guestId !== guestId) {
    throw new ApiError(
      403,
      "you are not authorized to access this unit bookings!",
    );
  }

  if (booking.status !== "PENDING") {
    throw new ApiError(400, "Only pending bookings can be canceled");
  }

  const canceledBooking = await prisma.booking.update({
    where: { id: bookingId },
    data: { status: "CANCELLED" },
  });

  return canceledBooking;
}

export async function confirmBookingService(bookingId: string, hostId: string) {
  return checkHost(bookingId, hostId, "CONFIRMED");
}

export async function rejectBookingService(bookingId: string, hostId: string) {
  return checkHost(bookingId, hostId, "REJECTED");
}

export async function completeBookingService(
  bookingId: string,
  hostId: string,
) {
  return checkHost(bookingId, hostId, "COMPLETED");
}

/**
 * Marks confirmed bookings whose check-out has passed as COMPLETED.
 * Runs before bookings are listed, so stays finish on their own without a
 * scheduled job; hosts can also complete one early via completeBookingService.
 */
export async function completeFinishedBookings(
  where: Prisma.BookingWhereInput = {},
) {
  const result = await prisma.booking.updateMany({
    where: { ...where, status: "CONFIRMED", checkOut: { lte: new Date() } },
    data: { status: "COMPLETED" },
  });
  return result.count;
}

export async function getGuestBookingsService(guestId: string) {
  await completeFinishedBookings({ guestId });
  return await prisma.booking.findMany({
    where: { guestId },
    include: {
      unit: {
        select: {
          id: true,
          title: true,
          description: true,
          pricePerNight: true,
          maxGuests: true,
          isActive: true,
          deletedAt: true,
          cityId: true,
          currencyId: true,
          categoryId: true,
          photos: true,
        },
      },
    },
  });
}

export async function getHostBookingsService(hostId: string) {
  await completeFinishedBookings({ unit: { ownerId: hostId } });
  return await prisma.booking.findMany({
    where: { unit: { ownerId: hostId } },
    include: {
      guest: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
        },
      },
      unit: {
        select: {
          id: true,
          title: true,
          description: true,
          pricePerNight: true,
          maxGuests: true,
          isActive: true,
          deletedAt: true,
          cityId: true,
          currencyId: true,
          categoryId: true,
          photos: true,
        },
      },
    },
  });
}

export const bookingServices = {
  createBookingService,
  updateBookingService,
  cancelBookingService,
  confirmBookingService,
  rejectBookingService,
  completeBookingService,
  completeFinishedBookings,
  getGuestBookingsService,
  getHostBookingsService,
};
