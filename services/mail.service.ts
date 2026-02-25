import nodemailer from "nodemailer";

const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth:
        process.env.SMTP_USER && process.env.SMTP_PASS
            ? {
                  user: process.env.SMTP_USER,
                  pass: process.env.SMTP_PASS,
              }
            : undefined,
});

const canSendEmails = () =>
    Boolean(process.env.SMTP_HOST && process.env.MAIL_FROM);

export const sendMail = async (
    to: string,
    subject: string,
    html: string,
    options?: { throwOnMissingConfig?: boolean }
) => {
    if (!canSendEmails()) {
        if (options?.throwOnMissingConfig) {
            throw new Error(
                "SMTP is not configured. Please set SMTP_HOST and MAIL_FROM."
            );
        }
        console.warn("SMTP not configured. Skipping email delivery.");
        return;
    }

    await transport.sendMail({
        from: process.env.MAIL_FROM,
        to,
        subject,
        html,
    });
};
