import app from "./app";
import dotenv from "dotenv";
import { ensureDatabaseArtifacts } from "./database/db";

dotenv.config();
const port = Number(process.env.PORT || 8000);
if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is missing in .env");

let server: ReturnType<typeof app.listen>;

const startServer = async () => {
    await ensureDatabaseArtifacts();
    server = app.listen(port, () => {
        console.log(`Server is listening at port ${port}`);
    });

    server.on("error", (err: Error) => {
        console.error("Server error:", err.message);
    });

    server.on("clientError", (err: Error) => {
        console.error("Client error:", err.message);
    });
};

startServer().catch((error) => {
    console.error("Startup failed:", error);
    process.exit(1);
});

process.on("uncaughtException", (err: Error) => {
    console.error("Uncaught exception:", err.message);
    console.log("Gracefully shutting down server...");
    if (server) {
        server.close(() => {
            console.log("Server closed");
            process.exit(1);
        });
    } else {
        process.exit(1);
    }
});

process.on("unhandledRejection", (reason: any, promise: Promise<any>) => {
    console.error("Unhandled Rejection at:", promise, "reason:", reason);
    console.log("Gracefully shutting down server...");
    if (server) {
        server.close(() => {
            console.log("Server closed");
            process.exit(1);
        });
    } else {
        process.exit(1);
    }
});
