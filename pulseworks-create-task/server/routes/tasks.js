import { Router } from "express";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { Task } from "../models/Task.js";
import { requireAuth } from "../middleware/auth.js";

export const taskRouter = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.mimetype)) {
      return callback(Object.assign(new Error("Choose a PNG, JPEG, WebP, or GIF image."), { status: 400 }));
    }
    return callback(null, true);
  },
});

taskRouter.use(requireAuth);

function validateTask(body) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const assignee = typeof body.assignee === "string" ? body.assignee.trim() : "";
  const dateValue = typeof body.dueDate === "string" ? body.dueDate : "";
  const date = new Date(`${dateValue}T00:00:00.000Z`);

  if (title.length < 3 || title.length > 120) return "Task title must be between 3 and 120 characters.";
  if (description.length > 2000) return "Description must be 2000 characters or fewer.";
  if (assignee.length > 80) return "Assignee must be 80 characters or fewer.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateValue) {
    return "Choose a valid due date.";
  }
  if (!["Low", "Medium", "High"].includes(body.priority)) return "Choose a valid priority.";
  if (!["Pending", "In Progress", "Completed"].includes(body.status)) return "Choose a valid status.";
  return null;
}

function cloudinaryReady() {
  return Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
}

function uploadImage(file) {
  if (!cloudinaryReady()) {
    throw Object.assign(new Error("Image uploads need Cloudinary credentials in server/.env."), { status: 503 });
  }
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
      folder: "pulseworks/tasks",
      resource_type: "image",
      allowed_formats: ["jpg", "jpeg", "png", "webp", "gif"],
    }, (error, result) => {
      if (error) return reject(Object.assign(new Error("Cloudinary could not upload this image."), { status: 502, cause: error }));
      return resolve({ url: result.secure_url, publicId: result.public_id });
    });
    stream.end(file.buffer);
  });
}

async function removeCloudinaryImage(publicId) {
  if (!publicId || !cloudinaryReady()) return;
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
}

function taskResponse(task) {
  return task.toObject();
}

taskRouter.get("/", async (req, res, next) => {
  try {
    const tasks = await Task.find({ owner: req.user._id }).sort({ createdAt: -1 }).limit(200);
    return res.json({ tasks });
  } catch (error) {
    return next(error);
  }
});

taskRouter.post("/", upload.single("image"), async (req, res, next) => {
  let uploadedImage;
  try {
    const validationError = validateTask(req.body);
    if (validationError) return res.status(400).json({ message: validationError });

    if (req.file) uploadedImage = await uploadImage(req.file);
    const task = await Task.create({
      ...req.body,
      title: req.body.title.trim(),
      description: req.body.description?.trim() || "",
      assignee: req.body.assignee?.trim() || "",
      dueDate: new Date(`${req.body.dueDate}T00:00:00.000Z`),
      owner: req.user._id,
      image: uploadedImage || undefined,
    });
    return res.status(201).json({ task: taskResponse(task) });
  } catch (error) {
    if (uploadedImage) await removeCloudinaryImage(uploadedImage.publicId).catch((cleanupError) => console.error("Cloudinary cleanup failed:", cleanupError));
    return next(error);
  }
});

taskRouter.put("/:id", upload.single("image"), async (req, res, next) => {
  let uploadedImage;
  try {
    const validationError = validateTask(req.body);
    if (validationError) return res.status(400).json({ message: validationError });

    const task = await Task.findOne({ _id: req.params.id, owner: req.user._id });
    if (!task) return res.status(404).json({ message: "Task not found." });

    const previousImageId = task.image?.publicId;
    if (req.file) uploadedImage = await uploadImage(req.file);
    task.title = req.body.title.trim();
    task.description = req.body.description?.trim() || "";
    task.assignee = req.body.assignee?.trim() || "";
    task.priority = req.body.priority;
    task.status = req.body.status;
    task.dueDate = new Date(`${req.body.dueDate}T00:00:00.000Z`);
    if (uploadedImage) task.image = uploadedImage;
    else if (req.body.removeImage === "true") task.image = { url: "", publicId: "" };
    await task.save();

    if ((uploadedImage || req.body.removeImage === "true") && previousImageId) {
      await removeCloudinaryImage(previousImageId).catch((cleanupError) => console.error("Cloudinary cleanup failed:", cleanupError));
    }
    return res.json({ task: taskResponse(task) });
  } catch (error) {
    if (uploadedImage) await removeCloudinaryImage(uploadedImage.publicId).catch((cleanupError) => console.error("Cloudinary cleanup failed:", cleanupError));
    return next(error);
  }
});

taskRouter.delete("/:id", async (req, res, next) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!task) return res.status(404).json({ message: "Task not found." });
    if (task.image?.publicId) {
      await removeCloudinaryImage(task.image.publicId).catch((error) => console.error("Cloudinary cleanup failed:", error));
    }
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});
