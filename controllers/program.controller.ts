import { Response } from "express";
import { db } from "../database/db";
import { AuthRequest } from "../middlewares/auth.middleware";
import { createGoogleMeetLink } from "../services/meet.service";
import { sendMail } from "../services/mail.service";
import { ProgramRow } from "../types";

export const createProgram = async (req: AuthRequest, res: Response) => {
    const { title, description, session_date } = req.body;

    try {
        if (!req.user?.id) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        if (!title || !session_date) {
            return res.status(400).json({ message: "title and session_date are required" });
        }

        const [userRows] = await db.execute(
            "SELECT email FROM users WHERE account_status = 'active'"
        );
        const attendeeEmails = (userRows as Array<{ email: string }>).map(
            (row) => row.email
        );

        const meetLink = await createGoogleMeetLink(
            title,
            session_date,
            attendeeEmails
        );

        await db.execute(
            `INSERT INTO programs 
      (counsellor_id, title, description, session_date, meet_link)
      VALUES (?, ?, ?, ?, ?)`,
            [req.user.id, title, description || null, session_date, meetLink]
        );

        const adminEmail = process.env.ADMIN_EMAIL;
        if (adminEmail) {
            await sendMail(
                adminEmail,
                "New program/session request submitted",
                `<p>A new session request has been submitted.</p>
                 <p><strong>Title:</strong> ${title}</p>
                 <p><strong>Date:</strong> ${new Date(session_date).toLocaleString()}</p>`
            );
        }

        // Notify all active DB users via email so they can join using the Meet link.
        await Promise.allSettled(
            attendeeEmails.map((email) =>
                sendMail(
                    email,
                    `Session Invite: ${title}`,
                    `<p>You are invited to a session.</p>
                     <p><strong>Title:</strong> ${title}</p>
                     <p><strong>Date:</strong> ${new Date(session_date).toLocaleString()}</p>
                     <p><strong>Join Link:</strong> <a href="${meetLink}">${meetLink}</a></p>`
                )
            )
        );

        res.status(201).json({ message: "Program created successfully", meet_link: meetLink });
    } catch (error: any) {
        console.error(error);
        res.status(500).json({
            message:
                process.env.NODE_ENV === "production"
                    ? "Failed to create program. Meeting link could not be generated."
                    : `Failed to create program: ${error?.message || "Unknown error"}`,
        });
    }
};

export const getMyPrograms = async (req: AuthRequest, res: Response) => {
    if (!req.user?.id) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    const [rows] = await db.execute(
        "SELECT * FROM programs WHERE counsellor_id = ? ORDER BY session_date ASC",
        [req.user.id]
    );

    res.json(rows);
};

export const updateProgram = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { title, description, session_date, session_status } = req.body;

    if (!req.user?.id) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    if (!title || !session_date || !session_status) {
        return res.status(400).json({
            message: "title, session_date and session_status are required",
        });
    }

    await db.execute(
        `UPDATE programs 
         SET title=?, description=?, session_date=?, session_status=?, approval_status='pending'
         WHERE id=? AND counsellor_id=?`,
        [title, description || null, session_date, session_status, id, req.user.id]
    );

    res.json({ message: "Program updated" });
};

export const deleteProgram = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;

    if (!req.user?.id) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    await db.execute(
        "DELETE FROM programs WHERE id=? AND counsellor_id=?",
        [id, req.user.id]
    );

    res.json({ message: "Program deleted" });
};

export const getProgramById = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;

    if (!req.user?.id) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    const [rows] = await db.execute(
        "SELECT * FROM programs WHERE id = ? AND counsellor_id = ?",
        [id, req.user.id]
    );
    const program = (rows as ProgramRow[])[0];

    if (!program) {
        return res.status(404).json({ message: "Program not found" });
    }

    res.json(program);
};
