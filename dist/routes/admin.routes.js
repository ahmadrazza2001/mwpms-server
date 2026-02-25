"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const admin_controller_1 = require("../controllers/admin.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const role_middleware_1 = require("../middlewares/role.middleware");
const adminRouter = express_1.default.Router();
adminRouter.get("/all-programs", auth_middleware_1.verifyToken, (0, role_middleware_1.authorizeRole)("admin"), admin_controller_1.getAllPrograms);
adminRouter.put("/approve-program/:id", auth_middleware_1.verifyToken, (0, role_middleware_1.authorizeRole)("admin"), admin_controller_1.approveProgram);
adminRouter.put("/reject-program/:id", auth_middleware_1.verifyToken, (0, role_middleware_1.authorizeRole)("admin"), admin_controller_1.rejectProgram);
adminRouter.get("/all-counsellors", auth_middleware_1.verifyToken, (0, role_middleware_1.authorizeRole)("admin"), admin_controller_1.getCounsellors);
adminRouter.put("/update-counsellor-status/:id", auth_middleware_1.verifyToken, (0, role_middleware_1.authorizeRole)("admin"), admin_controller_1.updateCounsellorStatus);
exports.default = adminRouter;
