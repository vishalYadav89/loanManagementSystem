import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

function normalize(err) {
  if (err.isOperational) return err;
  if (err.code === 11000) {
    return new AppError("A record with this value already exists", 409);
  }
  if (err.name === "ValidationError" && err.errors) {
    const message = Object.values(err.errors).map((e) => e.message).join(", ");
    return new AppError(message, 400);
  }
  if (err.name === "CastError") {
    return new AppError("Invalid ID or value", 400);
  }
  return err;
}

export const errorHandler = (rawError, req, res, next) => {
  const err = normalize(rawError);
  const statusCode = err.statusCode || 500;

  if (!err.isOperational) console.error(err);

  res.status(statusCode).json({
    success: false,
    message: err.isOperational ? err.message : "Internal server error",
    ...(env.NODE_ENV === "development" && { stack: err.stack }),
  });
};