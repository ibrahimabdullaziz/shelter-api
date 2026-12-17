import express from "express";
import { authGuard } from "../../common/middleware/authGuard";
import { roleGuard } from "../../common/middleware/roleGuard";
import {
  cancelBooking,
  completeBooking,
  confirmBooking,
  createBooking,
  rejectBooking,
  updateBooking,
  getGuestBookings,
  getHostBookings,
} from "./bookings.controller";

const bookingRoutes = express.Router();

// Hosts can travel too, so guest actions accept both roles.
const guestOrHost = roleGuard("GUEST", "HOST");

//POST /api/bookings
bookingRoutes.post("/", authGuard, guestOrHost, createBooking);

//GET /api/bookings/mine
bookingRoutes.get("/mine", authGuard, guestOrHost, getGuestBookings);

//GET /api/bookings/host
bookingRoutes.get("/host", authGuard, roleGuard("HOST"), getHostBookings);

//PATCH /api/bookings/:id
bookingRoutes.patch("/:id", authGuard, guestOrHost, updateBooking);

//DELETE /api/bookings/:id
bookingRoutes.delete("/:id", authGuard, guestOrHost, cancelBooking);

// PATCH /api/bookings/:id/confirm
bookingRoutes.patch("/:id/confirm", authGuard, roleGuard("HOST"), confirmBooking);

// PATCH /api/bookings/:id/reject
bookingRoutes.patch("/:id/reject", authGuard, roleGuard("HOST"), rejectBooking);

// PATCH /api/bookings/:id/complete
bookingRoutes.patch("/:id/complete", authGuard, roleGuard("HOST"), completeBooking);

export default bookingRoutes;
