"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const auth_routes_1 = __importDefault(require("./routes/auth.routes"));
const program_routes_1 = __importDefault(require("./routes/program.routes"));
const admin_routes_1 = __importDefault(require("./routes/admin.routes"));
const db_1 = require("./database/db");
const app = (0, express_1.default)();
const allowedOrigins = (process.env.CORS_ORIGINS ||
    "http://localhost:3000,http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
const corsOptions = {
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
};
app.use((0, cors_1.default)(corsOptions));
app.options(/.*/, (0, cors_1.default)(corsOptions));
app.use(express_1.default.json());
app.use("/api/v1/auth", auth_routes_1.default);
app.use("/api/v1/programs", program_routes_1.default);
app.use("/api/v1/admin", admin_routes_1.default);
app.get("/", (req, res) => {
    res.send("MWPMS Server");
});
app.get("/api/v1/health/db", (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        yield db_1.db.query("SELECT 1");
        res.json({ ok: true, message: "Database connection healthy" });
    }
    catch (error) {
        res.status(500).json({
            ok: false,
            message: (error === null || error === void 0 ? void 0 : error.message) || "Database connection failed",
            code: (error === null || error === void 0 ? void 0 : error.code) || "UNKNOWN",
        });
    }
}));
exports.default = app;
