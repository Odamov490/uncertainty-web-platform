import "dotenv/config";
import cors from "cors";
import express from "express";
import authRouter from "./routes/auth";
import calculationsRouter from "./routes/calculations";
import dashboardRouter from "./routes/dashboard";
import equipmentRouter from "./routes/equipment";
import laboratoryRouter from "./routes/laboratory";
import platformRouter from "./routes/platform";
import proficiencyRouter from "./routes/proficiency";
import protocolsRouter from "./routes/protocols";
import publicVerifyRouter from "./routes/publicVerify";
import templatesRouter from "./routes/templates";
import verificationsRouter from "./routes/verifications";

const app = express();
app.set("trust proxy", 1);

const PORT = Number(process.env.PORT || 4000);
const allowedOrigins = (
  process.env.CORS_ORIGIN ||
  "https://uncertainty.s-lab.uz,http://localhost:4173,http://localhost:5173"
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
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
app.use("/api/laboratory", laboratoryRouter);
app.use("/api/platform", platformRouter);
app.use("/api/proficiency", proficiencyRouter);
app.use("/api/verify", publicVerifyRouter);
app.use("/api", verificationsRouter);
app.use("/api", dashboardRouter);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Backend running on http://localhost:${PORT}`);
  });
}

export default app;
