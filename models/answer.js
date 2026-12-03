const mongoose = require("mongoose");

const answerSchema = new mongoose.Schema({
  doorNumber: { type: Number, required: true, min: 1, max: 24 },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true },
  text: { type: String, required: true, trim: true },
  isCorrect: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Answer", answerSchema);
