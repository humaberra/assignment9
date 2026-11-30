import mongoose from 'mongoose';
import { toJSONTransform } from './toJSON.js';

export const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];

const MIN_YEAR = 1000;
const MAX_TAGS = 5;

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      minLength: [1, 'title must be 1 to 100 characters after trimming'],
      maxLength: [100, 'title must be 1 to 100 characters after trimming'],
    },
    // Referencing: the book stores only the author's ObjectId
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Author',
      required: [true, 'author is required'],
    },
    year: {
      type: Number,
      required: [true, 'year is required'],
      min: [MIN_YEAR, `year must be an integer between ${MIN_YEAR} and the current year`],
      validate: {
        validator: (value) => Number.isInteger(value) && value <= new Date().getFullYear(),
        message: `year must be an integer between ${MIN_YEAR} and the current year`,
      },
    },
    genre: {
      type: String,
      enum: {
        values: GENRES,
        message: `genre must be one of: ${GENRES.join(', ')}`,
      },
      default: 'other',
    },
    read: {
      type: Boolean,
      default: false,
    },
    rating: {
      type: Number,
      default: null,
      min: [1, 'rating must be an integer from 1 to 5, or null'],
      max: [5, 'rating must be an integer from 1 to 5, or null'],
      validate: [
        {
          validator: (value) => value === null || Number.isInteger(value),
          message: 'rating must be an integer from 1 to 5, or null',
        },
        {
          // A normal function (not an arrow) so that "this" is the document.
          // Because the whole document is validated on save(), this rule also
          // works when a PATCH sends only "read" or only "rating".
          validator: function (value) {
            return value === null || this.read === true;
          },
          message: 'rating is only allowed when read is true',
        },
      ],
    },
    // Embedding: the tags live inside the book document
    tags: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
          minLength: [1, 'each tag must be 1 to 20 characters'],
          maxLength: [20, 'each tag must be 1 to 20 characters'],
        },
      ],
      validate: {
        validator: (tags) => tags.length <= MAX_TAGS,
        message: `a book can have at most ${MAX_TAGS} tags`,
      },
    },
  },
  {
    timestamps: true,
    strict: true,
    toJSON: { transform: toJSONTransform },
  }
);

// Two books may not have the same title AND author.
// The collation with strength 2 makes the comparison case-insensitive,
// so "Dune" and "dune" by the same author count as duplicates.
bookSchema.index(
  { title: 1, author: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);

// Speeds up "books of this author" (filter and the delete-author check)
bookSchema.index({ author: 1 });

const Book = mongoose.model('Book', bookSchema);

export default Book;