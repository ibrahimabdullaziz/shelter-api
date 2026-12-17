import ApiError from "../../common/utils/ApiError";
import { reviewServiceDependencies } from "./dependencies/reviews.dependencies";
export { reviewServiceDependencies } from "./dependencies/reviews.dependencies";

export async function createReviewService(
  guestId: string,
  unitId: string,
  rating: number,
  comment: string,
) {
  const booking = await reviewServiceDependencies.prisma.booking.findFirst({
    where: {
      guestId: guestId,
      unitId: unitId,
      OR: [
        { status: "COMPLETED" },
        // A confirmed stay counts once check-out has passed, even if no
        // listing has swept it to COMPLETED yet.
        { status: "CONFIRMED", checkOut: { lte: new Date() } },
      ],
    },
  });

  if (!booking) {
    throw new ApiError(403, "You can only review a unit after a completed stay");
  }

  const review = await reviewServiceDependencies.prisma.unitReview.create({
    data: {
      unitId,
      guestId,
      rating,
      comment,
    },
  });

  if (!review) {
    throw new ApiError(500, "Server Error while creation process");
  }

  return review;
}

export async function getUnitReviewsService(unitId: string) {
  const reviews = await reviewServiceDependencies.prisma.unitReview.findMany({
    where: { unitId: unitId },
    include: {
      guest: { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const avgRating = await reviewServiceDependencies.prisma.unitReview.aggregate(
    {
      _avg: { rating: true },
      where: { unitId: unitId },
    },
  );

  return { reviews, avgRating };
}

export const reviewServices = {
  createReviewService,
  getUnitReviewsService,
};
