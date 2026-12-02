import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import { authRouter } from "./routes/auth.js";
import { taskRouter } from "./routes/tasks.js";

const app = express();
const port = Number(process.env.PORT) || 4000;
const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

if (!process.env.MONGODB_URI) {
  throw new Error("MONGODB_URI is required. Set it in the server .env file.");
}
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be set to a random value of at least 32 characters.");
}

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: clientOrigin, credentials: true }));
app.use(express.json({ limit: "20kb" }));
app.use(cookieParser());

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRouter);
app.use("/api/tasks", taskRouter);
app.use("/api", (_req, res) => res.status(404).json({ message: "API route not found." }));

app.use((error, _req, res, _next) => {
  if (error?.name === "MulterError") {
    return res.status(400).json({ message: error.code === "LIMIT_FILE_SIZE" ? "Image must be 5 MB or smaller." : "Invalid image upload." });
  }
  if (error?.name === "ValidationError") {
    return res.status(400).json({ message: "Please check the submitted task details." });
  }
  if (error?.code === 11000) {
    return res.status(409).json({ message: "An account with this email already exists." });
  }
  console.error(error);
  return res.status(error.status || 500).json({ message: error.status ? error.message : "The server could not complete this request." });
});

await mongoose.connect(process.env.MONGODB_URI);
app.listen(port, () => console.log(`PulseWorks API listening on http://localhost:${port}`));
