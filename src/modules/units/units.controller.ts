import { Request, Response, NextFunction } from "express";
import asyncHandler from "../../common/utils/asyncHandler";
import ApiError from "../../common/utils/ApiError";
import { unitServices } from "./units.service";
import {
  availabilityQuerySchema,
  listUnitsQuerySchema,
} from "./units.validation";

const typesChecking = (req: Request) => {
  const userId = req.user?.id;
  const unitId = req.params?.id;

  if (!userId) {
    throw new ApiError(401, "User ID is required");
  }

  if (!unitId || Array.isArray(unitId)) {
    throw new ApiError(400, "unit is missing");
  }

  return { userId, unitId };
};

export const createUnit = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user?.id) {
      throw new ApiError(401, "User ID is required");
    }

    const unit = await unitServices.createUnitService(req.user.id, req.body);

    req.log?.info(
      { userId: req.user.id, unitId: unit.id },
      "Unit created",
    );

    return res.status(201).json({
      status: 201,
      message: "unit created successfully",
      data: unit,
    });
  },
);

export const updateUnit = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const unitId = req.params?.id;

    if (!unitId || Array.isArray(unitId)) {
      throw new ApiError(400, "Unit ID is required");
    }

    if (!req.user?.id) {
      throw new ApiError(401, "User ID is required");
    }

    const unit = await unitServices.updateUnitService(
      unitId,
      req.user.id,
      req.body,
    );

    req.log?.info(
      { userId: req.user.id, unitId },
      "Unit updated",
    );

    return res.status(200).json({
      status: 200,
      message: "unit updated successfully",
      data: unit,
    });
  },
);

export const listUnits = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const result = listUnitsQuerySchema.safeParse(req.query);
    if (!result.success) {
      const errorMessage =
        result.error.issues[0]?.message || "Invalid query parameters";
      throw new ApiError(400, errorMessage);
    }

    const filters = result.data;

    const { units, meta } = await unitServices.listUnitsService(filters);

    return res.status(200).json({
      status: 200,
      message: "units listed successfully",
      data: units,
      meta,
    });
  },
);

export const getUnitById = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const id = req.params?.id;
    if (!id || Array.isArray(id)) {
      throw new ApiError(400, "unit ID is required");
    }

    const unit = await unitServices.getUnitByIdService(id);

    return res.status(200).json({
      status: 200,
      message: "units fetched successfully",
      data: unit,
    });
  },
);

export const getUnitAvailability = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const id = req.params?.id;
    if (!id || Array.isArray(id)) {
      throw new ApiError(400, "unit ID is required");
    }

    const result = availabilityQuerySchema.safeParse(req.query);
    if (!result.success) {
      throw new ApiError(
        400,
        result.error.issues[0]?.message || "Invalid query parameters",
      );
    }

    const availability = await unitServices.getUnitAvailabilityService(
      id,
      result.data,
    );

    return res.status(200).json({
      status: 200,
      message: "unit availability fetched successfully",
      data: availability,
    });
  },
);

export const listMyUnits = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user?.id) {
      throw new ApiError(401, "User ID is required");
    }

    const listedUnits = await unitServices.listMyUnitsService(req.user.id);

    return res.status(200).json({
      status: 200,
      message: "units listed successfully",
      data: listedUnits,
    });
  },
);

export const activateUnit = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const { unitId, userId } = typesChecking(req);

    const unit = await unitServices.activateUnitService(unitId, userId);

    req.log?.info({ userId, unitId }, "Unit activated");

    return res.status(200).json({
      status: 200,
      message: "unit updated successfully",
      data: unit,
    });
  },
);

export const softDeleteUnit = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const { unitId, userId } = typesChecking(req);

    const unit = await unitServices.softDeleteUnitService(unitId, userId);

    req.log?.info({ userId, unitId }, "Unit deleted");

    return res.status(200).json({
      status: 200,
      message: "unit updated successfully",
      data: unit,
    });
  },
);

export const deactivateUnit = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    const { unitId, userId } = typesChecking(req);

    const unit = await unitServices.deactivateUnitService(unitId, userId);

    req.log?.info({ userId, unitId }, "Unit deactivated");

    return res.status(200).json({
      status: 200,
      message: "unit updated successfully",
      data: unit,
    });
  },
);
