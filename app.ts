import express from "express";
import cors, { CorsOptions } from "cors";
import authRouter from "./routes/auth.routes";
import programRouter from "./routes/program.routes";
import adminRouter from "./routes/admin.routes";
import { db } from "./database/db";

const app = express();

const allowedOrigins = (process.env.CORS_ORIGINS ||
    "http://localhost:3000,http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const corsOptions: CorsOptions = {
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));
app.use(express.json());

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/programs", programRouter);
app.use("/api/v1/admin", adminRouter);

app.get("/", (req, res) => {
    res.send("MWPMS Server");
});

app.get("/api/v1/health/db", async (req, res) => {
    try {
        await db.query("SELECT 1");
        res.json({ ok: true, message: "Database connection healthy" });
    } catch (error: any) {
        res.status(500).json({
            ok: false,
            message: error?.message || "Database connection failed",
            code: error?.code || "UNKNOWN",
        });
    }
});

export default app
