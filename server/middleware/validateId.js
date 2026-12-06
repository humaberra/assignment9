import mongoose from 'mongoose';

// Replaces the inline id checks of every route with an ":id" parameter.
// isObjectIdOrHexString accepts only an ObjectId or a 24-character hex string,
// which is exactly what our ids look like. A malformed id is the client's
// mistake -> 400 (and the route handler never runs).
export function validateId(req, res, next) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res
      .status(400)
      .json({ error: `Invalid id "${id}": it must be a 24-character hex ObjectId` });
  }
  next();
}
