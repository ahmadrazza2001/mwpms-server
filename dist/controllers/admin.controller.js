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
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateCounsellorStatus = exports.getCounsellors = exports.rejectProgram = exports.approveProgram = exports.getAllPrograms = void 0;
const db_1 = require("../database/db");
const mail_service_1 = require("../services/mail.service");
const getAllPrograms = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const [rows] = yield db_1.db.execute(`SELECT programs.*, users.name AS counsellor_name 
     FROM programs 
     JOIN users ON programs.counsellor_id = users.id
     ORDER BY programs.session_date ASC`);
    res.json(rows);
});
exports.getAllPrograms = getAllPrograms;
const approveProgram = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { id } = req.params;
    const [rows] = yield db_1.db.execute(`SELECT programs.id, programs.title, programs.session_date, programs.meet_link, users.email
         FROM programs JOIN users ON users.id = programs.counsellor_id
         WHERE programs.id = ?`, [id]);
    const program = rows[0];
    if (!program) {
        return res.status(404).json({ message: "Program not found" });
    }
    yield db_1.db.execute("UPDATE programs SET approval_status='approved' WHERE id=?", [id]);
    yield (0, mail_service_1.sendMail)(program.email, "Program approved", `<p>Your session request has been approved.</p>
         <p><strong>Title:</strong> ${program.title}</p>
         <p><strong>Date:</strong> ${new Date(program.session_date).toLocaleString()}</p>
         <p><strong>Meet Link:</strong> <a href="${program.meet_link}">${program.meet_link}</a></p>`);
    res.json({ message: "Program approved" });
});
exports.approveProgram = approveProgram;
const rejectProgram = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { id } = req.params;
    const [rows] = yield db_1.db.execute(`SELECT programs.id, programs.title, programs.session_date, users.email
         FROM programs JOIN users ON users.id = programs.counsellor_id
         WHERE programs.id = ?`, [id]);
    const program = rows[0];
    if (!program) {
        return res.status(404).json({ message: "Program not found" });
    }
    yield db_1.db.execute("UPDATE programs SET approval_status='rejected' WHERE id=?", [id]);
    yield (0, mail_service_1.sendMail)(program.email, "Program rejected", `<p>Your session request has been rejected.</p>
         <p><strong>Title:</strong> ${program.title}</p>
         <p><strong>Date:</strong> ${new Date(program.session_date).toLocaleString()}</p>`);
    res.json({ message: "Program rejected" });
});
exports.rejectProgram = rejectProgram;
const getCounsellors = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const [rows] = yield db_1.db.execute("SELECT id, name, email, account_status FROM users WHERE role='counsellor'");
    res.json(rows);
});
exports.getCounsellors = getCounsellors;
const updateCounsellorStatus = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { id } = req.params;
    const { status } = req.body;
    if (!["active", "inactive"].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
    }
    yield db_1.db.execute("UPDATE users SET account_status=? WHERE id=?", [status, id]);
    res.json({ message: "Status updated" });
});
exports.updateCounsellorStatus = updateCounsellorStatus;
