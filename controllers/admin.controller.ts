import { Request, Response } from "express";
import { db } from "../database/db";
import { sendMail } from "../services/mail.service";

export const getAllPrograms = async (req: Request, res: Response) => {
    const [rows] = await db.execute(
        `SELECT programs.*, users.name AS counsellor_name 
     FROM programs 
     JOIN users ON programs.counsellor_id = users.id
     ORDER BY programs.session_date ASC`
    );

    res.json(rows);
};

export const approveProgram = async (req: Request, res: Response) => {
    const { id } = req.params;

    const [rows] = await db.execute(
        `SELECT programs.id, programs.title, programs.session_date, programs.meet_link, users.email
         FROM programs JOIN users ON users.id = programs.counsellor_id
         WHERE programs.id = ?`,
        [id]
    );
    const program = (rows as any[])[0];

    if (!program) {
        return res.status(404).json({ message: "Program not found" });
    }

    await db.execute("UPDATE programs SET approval_status='approved' WHERE id=?", [id]);

    await sendMail(
        program.email,
        "Program approved",
        `<p>Your session request has been approved.</p>
         <p><strong>Title:</strong> ${program.title}</p>
         <p><strong>Date:</strong> ${new Date(program.session_date).toLocaleString()}</p>
         <p><strong>Meet Link:</strong> <a href="${program.meet_link}">${program.meet_link}</a></p>`
    );

    res.json({ message: "Program approved" });
};

export const rejectProgram = async (req: Request, res: Response) => {
    const { id } = req.params;

    const [rows] = await db.execute(
        `SELECT programs.id, programs.title, programs.session_date, users.email
         FROM programs JOIN users ON users.id = programs.counsellor_id
         WHERE programs.id = ?`,
        [id]
    );
    const program = (rows as any[])[0];

    if (!program) {
        return res.status(404).json({ message: "Program not found" });
    }

    await db.execute("UPDATE programs SET approval_status='rejected' WHERE id=?", [id]);

    await sendMail(
        program.email,
        "Program rejected",
        `<p>Your session request has been rejected.</p>
         <p><strong>Title:</strong> ${program.title}</p>
         <p><strong>Date:</strong> ${new Date(program.session_date).toLocaleString()}</p>`
    );

    res.json({ message: "Program rejected" });
};

export const getCounsellors = async (req: Request, res: Response) => {
    const [rows] = await db.execute(
        "SELECT id, name, email, account_status FROM users WHERE role='counsellor'"
    );

    res.json(rows);
};

export const updateCounsellorStatus = async (req: Request, res: Response) => {
    const { id } = req.params;
    const { status } = req.body;

    if (!["active", "inactive"].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
    }

    await db.execute(
        "UPDATE users SET account_status=? WHERE id=?",
        [status, id]
    );

    res.json({ message: "Status updated" });
};
