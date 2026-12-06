// Shared toJSON transform used by every schema.
// It exposes the document's _id as a string "id" and hides _id and __v,
// so the client never sees MongoDB's internal field names.
// It ALSO removes passwordHash: even if a route loaded the hash by mistake
// (for example with .select('+passwordHash')), it can never reach a response.
export function toJSONTransform(doc, ret) {
  if (ret._id !== undefined) {
    ret.id = ret._id.toString();
  }
  delete ret._id;
  delete ret.__v;
  delete ret.passwordHash;
  return ret;
}
