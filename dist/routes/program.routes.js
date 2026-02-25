"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const program_controller_1 = require("../controllers/program.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const role_middleware_1 = require("../middlewares/role.middleware");
const programRouter = express_1.default.Router();
programRouter.post("/create-program", auth_middleware_1.verifyToken, (0, role_middleware_1.authorizeRole)("counsellor"), program_controller_1.createProgram);
programRouter.get("/my-programs", auth_middleware_1.verifyToken, (0, role_middleware_1.authorizeRole)("counsellor"), program_controller_1.getMyPrograms);
programRouter.get("/:id", auth_middleware_1.verifyToken, (0, role_middleware_1.authorizeRole)("counsellor"), program_controller_1.getProgramById);
programRouter.put("/update-program/:id", auth_middleware_1.verifyToken, (0, role_middleware_1.authorizeRole)("counsellor"), program_controller_1.updateProgram);
programRouter.delete("/delete-program/:id", auth_middleware_1.verifyToken, (0, role_middleware_1.authorizeRole)("counsellor"), program_controller_1.deleteProgram);
exports.default = programRouter;
