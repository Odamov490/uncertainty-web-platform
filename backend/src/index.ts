import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import authRouter from "./routes/auth";
import calculationsRouter from "./routes/calculations";
import equipmentRouter from "./routes/equipment";
import protocolsRouter from "./routes/protocols";
import templatesRouter from "./routes/templates";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",") : "*",
  })
);
app.use(express.json({ limit: "4mb" }));

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    ok: true,
    service: "uncertainty-verification-api",
    time: new Date().toISOString(),
  });
});

app.use("/api/auth", authRouter);
app.use("/api/calc", calculationsRouter);
app.use("/api/equipment", equipmentRouter);
app.use("/api/templates", templatesRouter);
app.use("/api/protocols", protocolsRouter);

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
