export type UserRole = "admin" | "counsellor";
export type AccountStatus = "active" | "inactive";
export type ApprovalStatus = "pending" | "approved" | "rejected";
export type SessionStatus = "active" | "completed";

export interface AuthTokenPayload {
    id: number;
    role: UserRole;
}

export interface UserRow {
    id: number;
    name: string;
    email: string;
    password: string;
    role: UserRole;
    account_status: AccountStatus;
    created_at: string;
}

export interface ProgramRow {
    id: number;
    counsellor_id: number;
    title: string;
    description: string | null;
    session_date: string;
    meet_link: string | null;
    session_status: SessionStatus;
    approval_status: ApprovalStatus;
    created_at: string;
}
