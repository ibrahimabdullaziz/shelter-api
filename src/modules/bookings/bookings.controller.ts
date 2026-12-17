import { Request, Response, NextFunction } from "express";
import asyncHandler from "../../common/utils/asyncHandler";
import ApiError from "../../common/utils/ApiError";
import {
  bookingsCancelledTotal,
  bookingsCreatedTotal,
} from "../../config/metrics";
import { bookingServices } from "./bookings.service";

const extractUserId = (req: Request) => {
  if (!req.user?.id) throw new ApiError(401, "User ID is required");
  return req.user.id;
};

const parseGuests = (value: unknown) => {
  if (value === undefined || value === null) return undefined;
  const guests = Number(value);
  if (!Number.isInteger(guests) || guests < 1) {
    throw new ApiError(400, "guests must be a positive whole number");
  }
  return guests;
};

const extractBookingId = (req: Request) => {
  const id = req.params.id;
  if (!id || typeof id !== "string")
    throw new ApiError(400, "Booking ID is required");
  return id;
};

export const createBooking = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const guestId = extractUserId(req);
    const { unitId, checkIn, checkOut } = req.body;

    if (!unitId || !checkIn || !checkOut) {
      throw new ApiError(400, "unitId, checkIn, and checkOut are required");
    }

    const booking = await bookingServices.createBookingService(
      guestId,
      unitId,
      new Date(checkIn),
      new Date(checkOut),
      parseGuests(req.body.guests),
    );

    req.log?.info(
      { userId: guestId, unitId, bookingId: booking.id },
      "Booking created",
    );
    bookingsCreatedTotal.inc();

    res.status(201).json({
      status: 201,
      message: "booking created successfully",
      data: booking,
    });
  },
);

export const updateBooking = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const guestId = extractUserId(req);
    const bookingId = extractBookingId(req);
    const { checkIn, checkOut } = req.body;

    if (!checkIn || !checkOut) {
      throw new ApiError(400, "checkIn and checkOut are required");
    }

    const booking = await bookingServices.updateBookingService(
      bookingId,
      guestId,
      [new Date(checkIn), new Date(checkOut)],
      parseGuests(req.body.guests),
    );

    req.log?.info(
      { userId: guestId, unitId: booking.unitId, bookingId: booking.id },
      "Booking updated",
    );

    res.status(200).json({
      status: 200,
      message: "booking updated successfully",
      data: booking,
    });
  },
);

export const cancelBooking = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const guestId = extractUserId(req);
    const bookingId = extractBookingId(req);

    const booking = await bookingServices.cancelBookingService(
      bookingId,
      guestId,
    );

    req.log?.info(
      { userId: guestId, unitId: booking.unitId, bookingId: booking.id },
      "Booking canceled",
    );
    bookingsCancelledTotal.inc();

    res.status(200).json({
      status: 200,
      message: "booking canceled successfully",
      data: booking,
    });
  },
);

export const confirmBooking = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const hostId = extractUserId(req);
    const bookingId = extractBookingId(req);

    const booking = await bookingServices.confirmBookingService(
      bookingId,
      hostId,
    );

    req.log?.info(
      { userId: hostId, unitId: booking.unitId, bookingId: booking.id },
      "Booking confirmed",
    );

    res.status(200).json({
      status: 200,
      message: "booking confirmed successfully",
      data: booking,
    });
  },
);

export const rejectBooking = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const hostId = extractUserId(req);
    const bookingId = extractBookingId(req);

    const booking = await bookingServices.rejectBookingService(
      bookingId,
      hostId,
    );

    req.log?.info(
      { userId: hostId, unitId: booking.unitId, bookingId: booking.id },
      "Booking rejected",
    );

    res.status(200).json({
      status: 200,
      message: "booking rejected successfully",
      data: booking,
    });
  },
);

export const completeBooking = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const hostId = extractUserId(req);
    const bookingId = extractBookingId(req);

    const booking = await bookingServices.completeBookingService(
      bookingId,
      hostId,
    );

    req.log?.info(
      { userId: hostId, unitId: booking.unitId, bookingId: booking.id },
      "Booking completed",
    );

    res.status(200).json({
      status: 200,
      message: "booking completed successfully",
      data: booking,
    });
  },
);

export const getGuestBookings = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const guestId = extractUserId(req);
    const bookings = await bookingServices.getGuestBookingsService(guestId);

    res.status(200).json({
      status: 200,
      message: "guest bookings retrieved successfully",
      data: bookings,
    });
  },
);

export const getHostBookings = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const hostId = extractUserId(req);
    const bookings = await bookingServices.getHostBookingsService(hostId);

    res.status(200).json({
      status: 200,
      message: "host bookings retrieved successfully",
      data: bookings,
    });
  },
);
