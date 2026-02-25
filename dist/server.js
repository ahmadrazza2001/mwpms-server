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
const app_1 = __importDefault(require("./app"));
const dotenv_1 = __importDefault(require("dotenv"));
const db_1 = require("./database/db");
dotenv_1.default.config();
const port = Number(process.env.PORT || 8000);
if (!process.env.JWT_SECRET)
    throw new Error("JWT_SECRET is missing in .env");
let server;
const startServer = () => __awaiter(void 0, void 0, void 0, function* () {
    yield (0, db_1.ensureDatabaseArtifacts)();
    server = app_1.default.listen(port, () => {
        console.log(`Server is listening at port ${port}`);
    });
    server.on("error", (err) => {
        console.error("Server error:", err.message);
    });
    server.on("clientError", (err) => {
        console.error("Client error:", err.message);
    });
});
startServer().catch((error) => {
    console.error("Startup failed:", error);
    process.exit(1);
});
process.on("uncaughtException", (err) => {
    console.error("Uncaught exception:", err.message);
    console.log("Gracefully shutting down server...");
    if (server) {
        server.close(() => {
            console.log("Server closed");
            process.exit(1);
        });
    }
    else {
        process.exit(1);
    }
});
process.on("unhandledRejection", (reason, promise) => {
    console.error("Unhandled Rejection at:", promise, "reason:", reason);
    console.log("Gracefully shutting down server...");
    if (server) {
        server.close(() => {
            console.log("Server closed");
            process.exit(1);
        });
    }
    else {
        process.exit(1);
    }
});
