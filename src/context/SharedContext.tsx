import { editsFrom, isConflict } from "../utils/changes";
import { useMemo } from "react";
import { prefetchPages } from "../utils/prefetch";
import { useCachedState } from "../utils/useCachedState";
import { taskApi } from "../api/tasks";
import type { TaskOut } from "../types/task";
import { toast } from "sonner@2.0.3";
import type { UserOut } from "../types/auth";
import { jobsApi } from "../api/jobs";
import { notificationApi } from "../api/notifications";
import { interviewApi } from "../api/interviews";
import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { candidateApi } from "../api/candidates";
import { getToken } from "../api/client";
import type { CandidateOut as CandidateApiData } from "../types/candidate";
import { authApi } from "../api/auth";
import { useAuth } from "./AuthContext";

export interface CandidateData {
  id: number;
  name: string;
  email: string;
  phone: string;
  position: string;
  aiScore: number;
  experience: string;
  skills: string[];
  education?: any[];
  certifications?: string[];
  status: "Applied" | "Screened" | "Interview" | "Offer" | "Hired" | "Approved" | "Rejected";
  avatar: string;
  appliedDate: string;
  matchReasons?: string[];
}

export interface InterviewData {
  id: number;
  candidate: string;
  candidateEmail: string;
  position: string;
  date: string;
  time: string;
  duration: string;
  type: string;
  interviewer: string;
  meetingLink: string;
  avatar: string;
}

export interface NotificationData {
  id: number;
  userId: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "interview" | "application";
  isRead: boolean;
  createdAt: string;
}

export interface EmployeeData {
  id: string | number;
  name: string;
  email: string;
  jobTitle: string;
  role: string;
  status: string;
  statusColor: string;
  securityStatus: string;
  avatar: string;
  department?: string;
  employee_id?: string;
  joining_date?: string;
  employment_status?: string;
}

// ── Employee portal: tasks ───────────────────────────────────
export type TaskStatus = "assigned" | "in_progress" | "completed";
export type TaskPriority = "low" | "medium" | "high";

export interface TaskData {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;        // YYYY-MM-DD
  assigneeEmail: string;
  assigneeName: string;
  department: string;     // team the task belongs to (same as assignee's team)
  createdBy: string;
  createdAt: string;      // YYYY-MM-DD
  completedAt: string | null; // YYYY-MM-DD when completed
  progress: number;       // 0-100
}

export interface JobPost {
  id: number;
  title: string;
  department: string;
  location: string;
  type: string;
  applicants: number;
  views: number;
  status: string;
  postedDate: string;
  salary: string;
  platforms: string[];
  description?: string;
  requirements?: string;
}

// ─────────────────────────────────────────────────────────────
//  Map API response (snake_case) → frontend shape (camelCase)
// ─────────────────────────────────────────────────────────────

function mapApiCandidate(c: any): CandidateData {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone ?? "",
    position: c.position,
    aiScore: c.ai_score ?? 0,
    experience: c.experience ?? "",
    skills: c.skills ?? [],
    education: c.education ?? [],
    certifications: c.certifications ?? [],
    status: c.status,
    avatar: c.avatar ?? "",
    appliedDate: c.applied_date,
    matchReasons: c.match_reasons ?? [],
  };
}

function mapApiInterview(i: any): InterviewData {
  return {
    id: i.id,
    candidate: i.candidate_name,
    candidateEmail: i.candidate_email,
    position: i.position,
    date: i.date,
    time: i.time,
    duration: i.duration,
    type: i.type,
    interviewer: i.interviewer,
    meetingLink: i.meeting_link ?? "",
    avatar: i.avatar ?? "",
  };
}

function mapApiJob(j: any): JobPost {
  return {
    id: j.id,
    title: j.title,
    department: j.department ?? "",
    location: j.location ?? "Remote",
    type: j.employment_type ?? j.type ?? "Full-time",
    applicants: j.applicants ?? 0,
    views: j.views ?? 0,
    // The database calls a closed job "Archived".
    status: j.status === "Archived" ? "Closed" : (j.status ?? "Active"),
    postedDate: j.created_at ? new Date(j.created_at).toISOString().split("T")[0] : (j.posted_date ?? j.postedDate ?? new Date().toISOString().split("T")[0]),
    salary: j.salary_range ?? j.salary ?? "Competitive",
    platforms: j.platforms ?? [],
    description: j.description ?? "",
    requirements: j.requirements ?? "",
  };
}

function mapApiNotification(n: any): NotificationData {
  return {
    id: n.id,
    userId: n.user_id,
    title: n.title,
    message: n.message,
    type: n.type ?? "info",
    isRead: n.is_read ?? false,
    createdAt: n.created_at ?? new Date().toISOString(),
  };
}

function toApiJob(j: Partial<JobPost>) {
  return {
    title: j.title,
    department: j.department,
    location: j.location,
    employment_type: j.type,
    salary_range: j.salary,
    description: j.description,
    requirements: j.requirements,
    platforms: j.platforms,
    status: j.status === undefined ? undefined : j.status === "Active" ? "Active" as const : "Archived" as const,
  };
}

function mapApiEmployee(u: UserOut): EmployeeData {
  const role = (u.role || "").toLowerCase();
  return {
    id: u.id,
    name: u.full_name || u.email,
    email: u.email,
    jobTitle: u.job_title || "Staff",
    role: ["admin", "cto", "head_of_operations"].includes(role) ? "Super Admin"
      : ["hr", "hr_manager"].includes(role) ? "HR Manager"
      : role === "candidate" || !role ? "Viewer" : "Employee",
    status: u.employment_status || "Permanent",
    statusColor: "bg-green-100 text-green-700",
    securityStatus: "Verified",
    avatar: u.avatar || "",
    department: u.department || "General",
    employee_id: "",
    joining_date: "",
    employment_status: u.employment_status || "Active",
  };
}

// Role names as stored on the server (role.name). Anything else is refused, not guessed.
// "Employee" is deliberately absent: it covers many server roles (Senior_Backend, Intern, ...),
// and picking one here would overwrite the person's real role. Use the Roles page for those.
function toApiRole(uiRole: string) {
  const map = { "Super Admin": "CTO", "HR Manager": "HR", "Viewer": "Candidate" } as const;
  const role = map[uiRole as keyof typeof map];
  if (!role) throw new Error(`Use the Roles page to set "${uiRole}": it keeps the person's specific role.`);
  return role;
}

interface SharedContextType {
  candidates: CandidateData[];
  setCandidates: React.Dispatch<React.SetStateAction<CandidateData[]>>;
  addCandidate: (candidate: Omit<CandidateData, "id"> & { id?: number }) => Promise<void>;
  updateCandidateStatus: (id: number, status: CandidateData["status"]) => Promise<boolean>;
  deleteCandidate: (id: number) => Promise<void>;
  interviews: InterviewData[];
  addInterview: (interview: InterviewData) => Promise<void>;
  removeInterview: (id: number) => Promise<void>;
  candidatesLoading: boolean;
  candidatesError: string | null;
  /** State of the employee list load, so screens can show loading, empty and error apart. */
  employeesStatus: "loading" | "ready" | "error";
  reloadEmployees: () => void;
  notifications: NotificationData[];
  unreadCount: number;
  markAsRead: (id: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  sendNotification: (userId: string, title: string, message: string, type: NotificationData["type"]) => Promise<void>;
  employees: EmployeeData[];
  setEmployees: React.Dispatch<React.SetStateAction<EmployeeData[]>>;
  addEmployee: (employee: Partial<EmployeeData>, rawPassword?: string) => Promise<void>;
  updateEmployeeRole: (id: string | number, newRole: string) => Promise<void>;
  jobs: JobPost[];
  addJob: (job: Omit<JobPost, "id"> & { id?: number }) => Promise<void>;
  /** Resolves to null when saved, or to the newer job if someone else changed it first. */
  updateJob: (before: JobPost, updates: Partial<JobPost>) => Promise<JobPost | null>;
  deleteJob: (id: number) => Promise<void>;
  // Employee portal: tasks
  tasks: TaskData[];
}

const SharedContext = createContext<SharedContextType | null>(null);

const LS_INTERVIEWS = "fazemate_interviews";
const LS_NOTIFICATIONS = "fazemate_notifications";
const LS_JOBS = "fazemate_jobs";

// Server task → the shape the employee pages use.
const TASK_STATUS = { "Todo": "assigned", "In Progress": "in_progress", "Done": "completed" } as const;

function mapApiTask(t: TaskOut, people: Map<string, EmployeeData>): TaskData {
  const person = people.get(t.assigned_to);
  const done = t.status === "Done";
  return {
    id: t.task_id,
    title: t.title,
    description: t.description,
    status: TASK_STATUS[t.status as keyof typeof TASK_STATUS] ?? "assigned",
    priority: t.priority.toLowerCase() as TaskPriority,
    dueDate: t.deadline,
    assigneeEmail: person?.email ?? "",
    assigneeName: person?.name ?? "",
    department: person?.department ?? "",
    createdBy: people.get(t.assigned_by)?.name ?? "",
    createdAt: t.created_at.slice(0, 10),
    completedAt: done ? t.updated_at.slice(0, 10) : null,
    progress: done ? 100 : t.status === "In Progress" ? 50 : 0,
  };
}

export function SharedProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [candidates, setCandidates, hasCandidates] = useCachedState<CandidateData[]>("candidates", []);
  const [interviews, setInterviews] = useCachedState<InterviewData[]>("interviews", []);
  const [notifications, setNotifications] = useCachedState<NotificationData[]>("notifications", []);
  const [employees, setEmployees, hasEmployees] = useCachedState<EmployeeData[]>("employees", []);
  const [jobs, setJobs] = useCachedState<JobPost[]>("jobs", []);
  const [serverTasks, setServerTasks] = useCachedState<TaskOut[]>("serverTasks", []);
  const [candidatesLoading, setCandidatesLoading] = useState(!hasCandidates);
  const [candidatesError, setCandidatesError] = useState<string | null>(null);
  const [employeesStatus, setEmployeesStatus] = useState<"loading" | "ready" | "error">(hasEmployees ? "ready" : "loading");
  const [employeesNonce, setEmployeesNonce] = useState(0);

  // Matches the server's rules; the server is what actually enforces them.
  const isStaff = user?.role === "hr" || user?.role === "admin";
  const isInternal = !!user && user.role !== "candidate";

  // ── 1. Fetch candidates (the server returns only what this user may see) ──
  useEffect(() => {
    if (!user) return;
    candidateApi.list()
      .then((rows) => {
        setCandidates(rows.map(mapApiCandidate));
        setCandidatesError(null);
      })
      .catch((err: unknown) => {
        setCandidatesError(err instanceof Error ? err.message : "Failed to load candidates");
      })
      .finally(() => setCandidatesLoading(false));
  }, [user?.id, user?.role]);

  // ── 2. Fetch interviews ──
  useEffect(() => {
    if (!user) return;
    interviewApi.list()
      .then((rows) => setInterviews(rows.map(mapApiInterview)))
      .catch((err) => console.error("Failed to load interviews:", err));
  }, [user?.id, user?.role]);

  // ── 3. Fetch notifications ──
  useEffect(() => {
    if (!user) return;
    notificationApi.list()
      .then((rows) => setNotifications(rows.map(mapApiNotification)))
      .catch((err) => console.error("Failed to load notifications:", err));
  }, [user?.id, user?.role]);

  // ── 3.5 Fetch employees ──
  useEffect(() => {
    if (!isInternal) return;
    if (!hasEmployees) setEmployeesStatus("loading");
    authApi.listUsers()
      .then((rows) => {
        setEmployees(rows.map(mapApiEmployee).filter((e) => e.role !== "Viewer"));
        setEmployeesStatus("ready");
      })
      .catch((err) => {
        console.error("Failed to load employees:", err);
        setEmployeesStatus("error");
      });
  }, [user?.id, user?.role, employeesNonce]);

  // ── 3.5b Employee portal: tasks ──
  useEffect(() => {
    if (!isInternal) {
      setServerTasks([]);
      return;
    }
    taskApi.team()
      .then(setServerTasks)
      .catch((err) => console.error("Failed to load tasks:", err));
  }, [user?.id, user?.role]);

  const tasks = useMemo(() => {
    const people = new Map(employees.map((e) => [String(e.id), e]));
    return serverTasks.map((t) => mapApiTask(t, people));
  }, [serverTasks, employees]);

  // ── 3.6 Fetch jobs ──
  useEffect(() => {
    if (!isStaff) return;
    jobsApi.list()
      .then((rows) => setJobs(rows.map(mapApiJob)))
      .catch((err) => console.error("Failed to load jobs:", err));
  }, [user?.id, user?.role]);

  // After the dashboard's own data has had a head start, load the rest.
  useEffect(() => {
    if (!isInternal || !user) return;
    const timer = setTimeout(() => void prefetchPages(user.role), 2000);
    return () => clearTimeout(timer);
  }, [user?.id, user?.role]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  // ── 4. Notifications actions ──
  const markAsRead = async (id: number) => {
    try {
      await notificationApi.markAsRead(id, { is_read: true });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await notificationApi.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (err) {
      console.error("Failed to mark notifications as read:", err);
    }
  };

  const sendNotification = async (
    targetUserId: string,
    title: string,
    message: string,
    type: NotificationData["type"]
  ) => {
    const created = await notificationApi.create({ user_id: targetUserId, title, message, type });
    if (user && targetUserId === user.id) {
      setNotifications((prev) => [mapApiNotification(created), ...prev]);
    }
  };

  // Best effort: a candidate may not have an account yet.
  const notifyCandidateByEmail = async (
    candidateEmail: string,
    title: string,
    message: string,
    type: NotificationData["type"]
  ) => {
    if (!isStaff || !candidateEmail) return;
    try {
      await notificationApi.create({ user_email: candidateEmail, title, message, type });
    } catch (err) {
      console.warn("Candidate was not notified:", err);
    }
  };

  // ── 5. Candidate Actions ──
  const addCandidate = async (candidate: Omit<CandidateData, "id"> & { id?: number }) => {
    const fields = {
      name: candidate.name,
      phone: candidate.phone,
      position: candidate.position,
      ai_score: candidate.aiScore,
      experience: candidate.experience,
      skills: candidate.skills,
      education: candidate.education || [],
      certifications: candidate.certifications || [],
      status: candidate.status,
      avatar: candidate.avatar,
      applied_date: candidate.appliedDate,
      match_reasons: candidate.matchReasons ?? [],
    };
    try {
      const existing = candidates.find((c) => c.email === candidate.email);
      if (existing) {
        const saved = await candidateApi.update(existing.id, fields);
        setCandidates((prev) => prev.map((c) => (c.id === existing.id ? mapApiCandidate(saved) : c)));
      } else {
        const saved = await candidateApi.create({ ...fields, email: candidate.email });
        setCandidates((prev) => [mapApiCandidate(saved), ...prev]);
      }
    } catch (err) {
      console.error("Failed to add or update candidate:", err);
      throw err;
    }
  };

  const updateCandidateStatus = async (
    id: number,
    status: CandidateData["status"]
  ) => {
    // Read current info for notifications
    const target = candidates.find((c) => c.id === id);
    if (!target) return false;

    setCandidates((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status } : c))
    );

    try {
      await candidateApi.updateStatus(id, status, target.status);

      // Generate trigger notifications
      let title = "Application Status Update";
      let msg = `Your application status for ${target.position} has been updated to "${status}".`;
      let type: NotificationData["type"] = "application";

      if (status === "Screened") {
        title = "Application Shortlisted";
        msg = `Your application for ${target.position} has been shortlisted!`;
        type = "success";
      } else if (status === "Interview") {
        title = "Interview Invitation";
        msg = `You have been invited to schedule an interview for ${target.position}.`;
        type = "interview";
      } else if (status === "Offer") {
        title = "Job Offer Received";
        msg = `Congratulations! You have received a job offer for the ${target.position} position.`;
        type = "success";
      } else if (status === "Hired") {
        title = "Hired!";
        msg = `Welcome to the team! You have been marked as hired for ${target.position}.`;
        type = "success";
      } else if (status === "Rejected") {
        title = "Application Update";
        msg = `Thank you for your interest in the ${target.position} position. Unfortunately, we are not moving forward at this time.`;
        type = "warning";
      }

      await notifyCandidateByEmail(target.email, title, msg, type);
      return true;
    } catch (err) {
      console.error("Failed to sync candidate status:", err);
      // Put the old status back so the screen matches the server.
      setCandidates((prev) => prev.map((c) => (c.id === id ? { ...c, status: target.status } : c)));
      toast.error(err instanceof Error ? err.message : "The status was not saved.");
      if (isConflict(err)) {
        const latest = await candidateApi.list().catch(() => null);
        if (latest) setCandidates(latest.map(mapApiCandidate));
      }
      return false;
    }
  };

  const deleteCandidate = async (id: number) => {
    const removed = candidates.find((c) => c.id === id);
    setCandidates((prev) => prev.filter((c) => c.id !== id));
    try {
      await candidateApi.delete(id);
    } catch (err) {
      console.error("Failed to delete candidate:", err);
      if (removed) setCandidates((prev) => [removed, ...prev]);
    }
  };

  // ── 6. Interview Actions ──
  const addInterview = async (interview: InterviewData) => {
    const row = {
      candidate_name: interview.candidate,
      candidate_email: interview.candidateEmail,
      position: interview.position,
      date: interview.date,
      time: interview.time,
      duration: interview.duration,
      type: interview.type,
      interviewer: interview.interviewer,
      meeting_link: interview.meetingLink,
      avatar: interview.avatar,
    };

    try {
      const inserted = mapApiInterview(await interviewApi.create(row));

      setInterviews((prev) => [...prev, inserted]);

      // Generate trigger notification
      await notifyCandidateByEmail(
        interview.candidateEmail,
        "New Interview Scheduled",
        `You have a new interview scheduled for ${interview.position} on ${interview.date} at ${interview.time}.`,
        "interview"
      );
    } catch (err) {
      console.error("Failed to schedule interview:", err);
    }
  };

  const removeInterview = async (id: number) => {
    const target = interviews.find((i) => i.id === id);
    if (!target) return;

    setInterviews((prev) => prev.filter((i) => i.id !== id));

    try {
      await interviewApi.delete(id);

      // Generate trigger notification
      await notifyCandidateByEmail(
        target.candidateEmail,
        "Interview Cancelled",
        `Your interview for ${target.position} on ${target.date} has been cancelled.`,
        "warning"
      );
    } catch (err) {
      console.error("Failed to delete interview:", err);
      setInterviews((prev) => (prev.some((i) => i.id === id) ? prev : [...prev, target]));
    }
  };

  const addJob = async (job: Omit<JobPost, "id"> & { id?: number }) => {
    try {
      const created = await jobsApi.create(toApiJob(job));
      setJobs((prev) => [mapApiJob(created), ...prev]);
    } catch (err) {
      console.error("Failed to add job:", err);
      toast.error("The job was not saved.");
    }
  };

  const updateJob = async (before: JobPost, updates: Partial<JobPost>) => {
    const edit = editsFrom(toApiJob(before), toApiJob({ ...before, ...updates }));
    if (!edit.changed) return null;
    try {
      const saved = await jobsApi.update(before.id, { ...edit.updates, expected: edit.expected });
      setJobs((prev) => prev.map((j) => (j.id === before.id ? mapApiJob(saved) : j)));
      return null;
    } catch (err) {
      console.error("Failed to update job:", err);
      if (isConflict(err)) {
        const latest = ((await jobsApi.list().catch(() => [])) as unknown[]).map(mapApiJob);
        const current = latest.find((j) => j.id === before.id);
        if (current) {
          setJobs(latest);
          toast.error((err as Error).message);
          return current;
        }
      }
      toast.error("The change was not saved.");
      throw err;
    }
  };

  const deleteJob = async (id: number) => {
    try {
      await jobsApi.delete(id);
      setJobs((prev) => prev.filter((j) => j.id !== id));
    } catch (err) {
      console.error("Failed to delete job:", err);
      toast.error("The job was not deleted.");
    }
  };

  return (
    <SharedContext.Provider
      value={{
        candidates,
        setCandidates,
        addCandidate,
        updateCandidateStatus,
        deleteCandidate,
        interviews,
        addInterview,
        removeInterview,
        candidatesLoading,
        candidatesError,
        employeesStatus,
        reloadEmployees: () => setEmployeesNonce((n) => n + 1),
        notifications,
        unreadCount,
        markAsRead,
        markAllAsRead,
        sendNotification,
        employees,
        setEmployees,
        addEmployee: async (emp, rawPassword) => {
          if (!rawPassword) throw new Error("A temporary password is required.");
          let created = await authApi.createEmployee({
            email: emp.email ?? "",
            password: rawPassword,
            full_name: emp.name,
            job_title: emp.jobTitle,
            department: emp.department,
            employment_status: emp.status,
          });
          if (emp.role && emp.role !== "Employee") {
            created = await authApi.changeRole(created.id, { role_name: toApiRole(emp.role) });
          }
          setEmployees((prev) => [...prev, mapApiEmployee(created)]);
        },
        updateEmployeeRole: async (id, newRole) => {
          await authApi.changeRole(String(id), { role_name: toApiRole(newRole) });
          setEmployees((prev) => prev.map((e) => (e.id === id ? { ...e, role: newRole } : e)));
        },
        jobs,
        addJob,
        updateJob,
        deleteJob,
        tasks,
      }}
    >
      {children}
    </SharedContext.Provider>
  );
}

export function useSharedContext() {
  const context = useContext(SharedContext);
  if (!context) {
    throw new Error("useSharedContext must be used within a SharedProvider");
  }
  return context;
}