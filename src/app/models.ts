export type AccountRole = "parent" | "child" | "tutor" | "integration";

export type Subject =
  | "maths"
  | "english"
  | "science"
  | "physics"
  | "chemistry"
  | "biology"
  | "computing"
  | "pe"
  | "art"
  | "humanities"
  | "life-skills"
  | "other";

export interface PublicAccount {
  _id: string;
  email: string;
  displayName?: string;
  role: AccountRole;
  status: "active" | "disabled";
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokenSet {
  account: PublicAccount;
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  tokenType: "Bearer";
}

export interface ApiEnvelope<T> {
  data: T;
}

export type LinkScope = "stats:read" | "entries:create" | "evidence:create" | "reports:tutor";

export interface StudentLink {
  _id: string;
  studentId: string;
  childLinkId?: string;
  guardianAccountId: string;
  tutorAccountId?: string;
  code: string;
  scopes: LinkScope[];
  status: "pending" | "active" | "revoked";
  expiresAt?: string;
  activatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GuardianTutorAccessChild {
  studentLinkId: string;
  childLinkId: string;
  studentId: string;
  studentName?: string;
  dateOfBirth?: string;
  age?: number;
  keyStage?: string;
  year?: string;
  scopes: LinkScope[];
  activatedAt?: string;
}

export interface GuardianTutorAccess {
  tutorAccountId: string;
  tutorName?: string;
  tutorEmail?: string;
  children: GuardianTutorAccessChild[];
}

export interface ChildGuardianAccess {
  accountId: string;
  displayName?: string;
  email?: string;
  isHeadGuardian: boolean;
  joinedAt?: string;
}

export interface GuardianLink {
  _id: string;
  childLinkId: string;
  headGuardianAccountId: string;
  guardianAccountId?: string;
  code: string;
  status: "pending" | "active" | "revoked";
  expiresAt?: string;
  activatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChildLink {
  _id: string;
  studentId?: string;
  studentName?: string;
  dateOfBirth?: string;
  age?: number;
  keyStage?: string;
  year?: string;
  guardianAccountId: string;
  guardianAccountIds?: string[];
  isHeadGuardian?: boolean;
  childAccountId?: string;
  childLoginEnabled?: boolean;
  code?: string;
  canLogEntries: boolean;
  status: "pending" | "active" | "revoked";
  expiresAt?: string;
  activatedAt?: string;
  revokedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CurriculumTag {
  standardId?: string;
  keyStage?: string;
  subject: string;
  topic?: string;
  confidence?: number;
}

export interface EvidenceReference {
  evidenceId: string;
  objectKey?: string;
  mimeType?: string;
  description?: string;
  includeInGuardianReport: boolean;
  includeImageInReports: boolean;
}

export interface DiaryEntry {
  _id: string;
  studentId: string;
  occurredAt: string;
  durationMinutes: number;
  subject: Subject;
  customSubject?: string;
  title: string;
  description?: string;
  location?: string;
  tutorAccountId?: string;
  createdByAccountId: string;
  createdByRole: AccountRole;
  evidence: EvidenceReference[];
  curriculumTags: CurriculumTag[];
  shareWithTutorIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DiaryStats {
  studentId: string;
  totalMinutes: number;
  totalHours: number;
  entryCount: number;
  externalTutorMinutes: number;
  subjectBreakdown: Array<{
    subject: string;
    minutes: number;
    hours: number;
    entries: number;
  }>;
  generatedAt: string;
}

export interface ChildProfile {
  id: string;
  name: string;
  dateOfBirth?: string;
  age?: number;
  keyStage: string;
  year: string;
  canLog: boolean;
}

export interface TutorStudent {
  id: string;
  code: string;
  name: string;
  parentName: string;
  age?: number;
  keyStage?: string;
  year?: string;
  scopes: LinkScope[];
  activatedAt?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  studentName: string;
  tutorName: string;
  issueDate: string;
  dueDate: string;
  status: "sent" | "paid" | "overdue";
  total: number;
}
