import {
  forgetPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  refreshTokenSchema,
  resendVerificationSchema,
  verifyEmailSchema,
} from "./auth.validation";
import express from "express";
import { validate } from "../../common/middleware/validate";
import {
  becomeHost,
  forgotPassword,
  getMe,
  login,
  logout,
  refresh,
  register,
  resendVerification,
  resetPassword,
  verifyEmail,
} from "./auth.controller";
import { authGuard } from "../../common/middleware/authGuard";

const authRoutes = express.Router();

authRoutes.post("/register", validate(registerSchema), register);
authRoutes.post("/login", validate(loginSchema), login);
authRoutes.post("/refresh", validate(refreshTokenSchema), refresh);
authRoutes.post("/logout", validate(refreshTokenSchema), logout);
authRoutes.get("/me", authGuard, getMe);

authRoutes.post("/verify-email", validate(verifyEmailSchema), verifyEmail);
authRoutes.post(
  "/resend-verification",
  validate(resendVerificationSchema),
  resendVerification,
);
authRoutes.post("/become-host", authGuard, becomeHost);

authRoutes.post(
  "/forgot-password",
  validate(forgetPasswordSchema),
  forgotPassword,
);

authRoutes.post(
  "/reset-password",
  validate(resetPasswordSchema),
  resetPassword,
);

export default authRoutes;
