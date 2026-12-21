import cors from "cors";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import authRoutes from "./src/routes/authRoutes.js";
import parcelRoutes from "./src/routes/parcelRoutes.js";
import webhookRoutes from "./src/routes/webhookRoutes.js";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(cors());
app.use(webhookRoutes);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => {
    res.send("Welcome to the Courier System API");
});
app.use(express.static(path.join(__dirname, "public")));
app.use("/auth", authRoutes);
app.use(parcelRoutes);

app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ message: err.message || "Internal server error" });
});

export default app;
