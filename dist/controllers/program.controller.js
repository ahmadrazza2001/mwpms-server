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
exports.getProgramById = exports.deleteProgram = exports.updateProgram = exports.getMyPrograms = exports.createProgram = void 0;
const db_1 = require("../database/db");
const meet_service_1 = require("../services/meet.service");
const mail_service_1 = require("../services/mail.service");
const createProgram = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const { title, description, session_date } = req.body;
    try {
        if (!((_a = req.user) === null || _a === void 0 ? void 0 : _a.id)) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        if (!title || !session_date) {
            return res.status(400).json({ message: "title and session_date are required" });
        }
        const [userRows] = yield db_1.db.execute("SELECT email FROM users WHERE account_status = 'active'");
        const attendeeEmails = userRows.map((row) => row.email);
        const meetLink = yield (0, meet_service_1.createGoogleMeetLink)(title, session_date, attendeeEmails);
        yield db_1.db.execute(`INSERT INTO programs 
      (counsellor_id, title, description, session_date, meet_link)
      VALUES (?, ?, ?, ?, ?)`, [req.user.id, title, description || null, session_date, meetLink]);
        const adminEmail = process.env.ADMIN_EMAIL;
        if (adminEmail) {
            yield (0, mail_service_1.sendMail)(adminEmail, "New program/session request submitted", `<p>A new session request has been submitted.</p>
                 <p><strong>Title:</strong> ${title}</p>
                 <p><strong>Date:</strong> ${new Date(session_date).toLocaleString()}</p>`);
        }
        // Notify all active DB users via email so they can join using the Meet link.
        yield Promise.allSettled(attendeeEmails.map((email) => (0, mail_service_1.sendMail)(email, `Session Invite: ${title}`, `<p>You are invited to a session.</p>
                     <p><strong>Title:</strong> ${title}</p>
                     <p><strong>Date:</strong> ${new Date(session_date).toLocaleString()}</p>
                     <p><strong>Join Link:</strong> <a href="${meetLink}">${meetLink}</a></p>`)));
        res.status(201).json({ message: "Program created successfully", meet_link: meetLink });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({
            message: process.env.NODE_ENV === "production"
                ? "Failed to create program. Meeting link could not be generated."
                : `Failed to create program: ${(error === null || error === void 0 ? void 0 : error.message) || "Unknown error"}`,
        });
    }
});
exports.createProgram = createProgram;
const getMyPrograms = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    if (!((_a = req.user) === null || _a === void 0 ? void 0 : _a.id)) {
        return res.status(401).json({ message: "Unauthorized" });
    }
    const [rows] = yield db_1.db.execute("SELECT * FROM programs WHERE counsellor_id = ? ORDER BY session_date ASC", [req.user.id]);
    res.json(rows);
});
exports.getMyPrograms = getMyPrograms;
const updateProgram = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const { id } = req.params;
    const { title, description, session_date, session_status } = req.body;
    if (!((_a = req.user) === null || _a === void 0 ? void 0 : _a.id)) {
        return res.status(401).json({ message: "Unauthorized" });
    }
    if (!title || !session_date || !session_status) {
        return res.status(400).json({
            message: "title, session_date and session_status are required",
        });
    }
    yield db_1.db.execute(`UPDATE programs 
         SET title=?, description=?, session_date=?, session_status=?, approval_status='pending'
         WHERE id=? AND counsellor_id=?`, [title, description || null, session_date, session_status, id, req.user.id]);
    res.json({ message: "Program updated" });
});
exports.updateProgram = updateProgram;
const deleteProgram = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const { id } = req.params;
    if (!((_a = req.user) === null || _a === void 0 ? void 0 : _a.id)) {
        return res.status(401).json({ message: "Unauthorized" });
    }
    yield db_1.db.execute("DELETE FROM programs WHERE id=? AND counsellor_id=?", [id, req.user.id]);
    res.json({ message: "Program deleted" });
});
exports.deleteProgram = deleteProgram;
const getProgramById = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const { id } = req.params;
    if (!((_a = req.user) === null || _a === void 0 ? void 0 : _a.id)) {
        return res.status(401).json({ message: "Unauthorized" });
    }
    const [rows] = yield db_1.db.execute("SELECT * FROM programs WHERE id = ? AND counsellor_id = ?", [id, req.user.id]);
    const program = rows[0];
    if (!program) {
        return res.status(404).json({ message: "Program not found" });
    }
    res.json(program);
});
exports.getProgramById = getProgramById;
