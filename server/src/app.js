import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import routes from "./routes/index.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";

const app = express();

// Saat di-deploy di belakang proxy (Render, Railway, dll), IP asli klien dibaca dari header proxy.
if (env.nodeEnv === "production") app.set("trust proxy", 1);

app.use(helmet());
app.use(cors({ origin: env.corsOrigins }));
app.use(express.json({ limit: "20kb" }));

app.get("/", (req, res) => res.json({ app: "Monsakun API", status: "ok" }));
app.use("/api", routes);

app.use(notFound);
app.use(errorHandler);

export default app;
