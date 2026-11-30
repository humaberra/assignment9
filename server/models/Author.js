import mongoose from 'mongoose';
import { toJSONTransform } from './toJSON.js';

const MIN_YEAR = 1000;

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minLength: [1, 'name must be 1 to 100 characters after trimming'],
      maxLength: [100, 'name must be 1 to 100 characters after trimming'],
      // unique is NOT a validator: it creates a unique index in MongoDB,
      // and a duplicate is rejected by the database with error code 11000.
      unique: true,
    },
    born: {
      type: Number,
      min: [MIN_YEAR, `born must be an integer between ${MIN_YEAR} and the current year`],
      validate: {
        // The current year is read on every validation, so it never gets stale
        validator: (value) =>
          value === null ||
          value === undefined ||
          (Number.isInteger(value) && value <= new Date().getFullYear()),
        message: `born must be an integer between ${MIN_YEAR} and the current year`,
      },
    },
  },
  {
    timestamps: true, // createdAt and updatedAt are maintained by Mongoose
    strict: true, // unknown fields are ignored
    toJSON: { transform: toJSONTransform },
  }
);

const Author = mongoose.model('Author', authorSchema);

export default Author;