import mongoose from "mongoose";

const taskSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 2000, default: "" },
  assignee: { type: String, trim: true, maxlength: 80, default: "" },
  priority: { type: String, enum: ["Low", "Medium", "High"], default: "Medium" },
  dueDate: { type: Date, required: true },
  status: { type: String, enum: ["Pending", "In Progress", "Completed"], default: "Pending" },
  image: {
    url: { type: String, default: "" },
    publicId: { type: String, default: "" },
  },
}, { timestamps: true });

export const Task = mongoose.model("Task", taskSchema);
