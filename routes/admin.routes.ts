import express from "express";
import {
    getAllPrograms,
    approveProgram,
    rejectProgram,
    getCounsellors,
    updateCounsellorStatus,
} from "../controllers/admin.controller";

import { verifyToken } from "../middlewares/auth.middleware";
import { authorizeRole } from "../middlewares/role.middleware";

const adminRouter = express.Router();

adminRouter.get("/all-programs", verifyToken, authorizeRole("admin"), getAllPrograms);
adminRouter.put("/approve-program/:id", verifyToken, authorizeRole("admin"), approveProgram);
adminRouter.put("/reject-program/:id", verifyToken, authorizeRole("admin"), rejectProgram);

adminRouter.get("/all-counsellors", verifyToken, authorizeRole("admin"), getCounsellors);
adminRouter.put("/update-counsellor-status/:id", verifyToken, authorizeRole("admin"), updateCounsellorStatus);

export default adminRouter;