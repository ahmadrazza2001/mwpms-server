import express from "express";
import {
    createProgram,
    getMyPrograms,
    getProgramById,
    updateProgram,
    deleteProgram,
} from "../controllers/program.controller";

import { verifyToken } from "../middlewares/auth.middleware";
import { authorizeRole } from "../middlewares/role.middleware";

const programRouter = express.Router();

programRouter.post("/create-program", verifyToken, authorizeRole("counsellor"), createProgram);
programRouter.get("/my-programs", verifyToken, authorizeRole("counsellor"), getMyPrograms);
programRouter.get("/:id", verifyToken, authorizeRole("counsellor"), getProgramById);
programRouter.put("/update-program/:id", verifyToken, authorizeRole("counsellor"), updateProgram);
programRouter.delete("/delete-program/:id", verifyToken, authorizeRole("counsellor"), deleteProgram);

export default programRouter;
