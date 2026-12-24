import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import calculationsRouter from "./routes/calculations";
import protocolsRouter from "./routes/protocols";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "*",
  })
);
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "uncertainty-verification-api", time: new Date().toISOString() });
});

app.use("/api/calc", calculationsRouter);
app.use("/api/protocols", protocolsRouter);

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
