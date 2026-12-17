import express from "express";
import { authGuard } from "../../common/middleware/authGuard";
import { roleGuard } from "../../common/middleware/roleGuard";
import { createReview, getUnitReviews } from "./unit-reviews.controller";

const unitReviewsRoutes = express.Router({ mergeParams: true });

unitReviewsRoutes.get("/", getUnitReviews);
unitReviewsRoutes.post("/", authGuard, roleGuard("GUEST", "HOST"), createReview);

export default unitReviewsRoutes;
