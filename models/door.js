const mongoose = require("mongoose");

const doorSchema = new mongoose.Schema({
  number: {
    type: Number,
    required: true,
    unique: true,
    min: 1,
    max: 24,
  },
  title: { type: String, required: true },
  openDate: { type: Date, required: true },
  content: { type: String, default: "" },
  question: { type: String, default: "" },
  imageUrl: { type: String, default: "" },
  videoUrl: { type: String, default: "" },
  winnerName: { type: String, default: "" },
});

module.exports = mongoose.model("Door", doorSchema);
