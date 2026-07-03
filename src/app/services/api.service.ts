import { HttpClient, HttpHeaders, HttpParams } from "@angular/common/http";
import { Injectable } from "@angular/core";

import {
  ApiEnvelope,
  ChildGuardianAccess,
  AuthTokenSet,
  ChildLink,
  DiaryEntry,
  DiaryStats,
  GuardianLink,
  GuardianTutorAccess,
  LinkScope,
  PublicAccount,
  StudentLink,
  Subject
} from "../models";

export interface RegisterAccountRequest {
  email: string;
  password: string;
  displayName?: string;
  role: "parent" | "tutor" | "integration";
}

export interface ChildLoginCredentialsRequest {
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface CreateDiaryEntryRequest {
  studentId: string;
  occurredAt: string;
  durationMinutes: number;
  subject: Subject;
  customSubject?: string;
  title: string;
  description?: string;
  location?: string;
  tutorAccountId?: string;
  evidence?: DiaryEntry["evidence"];
  curriculumTags?: DiaryEntry["curriculumTags"];
  shareWithTutorIds?: string[];
}

export interface ReportQuery {
  from?: string;
  to?: string;
  includeImages?: boolean;
  limit?: number;
}

export interface CreateEvidenceUploadRequest {
  studentId: string;
  fileName: string;
  mimeType: string;
  description?: string;
}

export interface EvidenceAssetResponse {
  _id: string;
  studentId: string;
  createdByAccountId: string;
  objectKey: string;
  fileName: string;
  mimeType: string;
  status: 'pending_upload' | 'uploaded' | 'rejected';
  privacyStatus: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PresignedUploadPayload {
  asset: EvidenceAssetResponse;
}

@Injectable({ providedIn: "root" })
export class ApiService {
  private readonly storageKey = "mlehome.apiBaseUrl";
  private readonly defaultBaseUrl = "http://localhost:3000/v1";
  private baseUrl = this.readSavedBaseUrl();

  constructor(readonly http: HttpClient) {}

  getApiBaseUrl(): string {
    return this.baseUrl;
  }

  getBackendRootUrl(): string {
    return this.baseUrl.replace(/\/v1\/?$/, "");
  }

  setApiBaseUrl(value: string): void {
    const trimmed = value.trim().replace(/\/$/, "");
    this.baseUrl = trimmed || this.defaultBaseUrl;
    localStorage.setItem(this.storageKey, this.baseUrl);
  }

  registerAccount(payload: RegisterAccountRequest) {
    return this.http.post<ApiEnvelope<PublicAccount>>(`${this.baseUrl}/accounts/register`, payload);
  }

  login(payload: LoginRequest) {
    return this.http.post<ApiEnvelope<AuthTokenSet>>(`${this.baseUrl}/auth/login`, payload);
  }

  refresh(refreshToken: string) {
    return this.http.post<ApiEnvelope<AuthTokenSet>>(`${this.baseUrl}/auth/refresh`, { refreshToken });
  }

  logout(refreshToken: string) {
    return this.http.post<ApiEnvelope<{ revoked: boolean }>>(`${this.baseUrl}/auth/logout`, {
      refreshToken
    });
  }

  health() {
    return this.http.get<{ status: string }>(`${this.getBackendRootUrl()}/health/ready`);
  }

  me(accessToken: string) {
    return this.http.get<ApiEnvelope<PublicAccount>>(`${this.baseUrl}/accounts/me`, {
      headers: this.authHeaders(accessToken)
    });
  }

  listDiaryEntries(accessToken: string, studentId: string, limit = 50) {
    return this.http.get<ApiEnvelope<DiaryEntry[]>>(`${this.baseUrl}/diary/students/${studentId}/entries`, {
      headers: this.authHeaders(accessToken),
      params: new HttpParams().set("limit", limit)
    });
  }

  getDiaryStats(accessToken: string, studentId: string, limit = 200) {
    return this.http.get<ApiEnvelope<DiaryStats>>(`${this.baseUrl}/diary/students/${studentId}/stats`, {
      headers: this.authHeaders(accessToken),
      params: new HttpParams().set("limit", limit)
    });
  }

  createDiaryEntry(accessToken: string, payload: {
    studentId: string;
    title: string;
    subject: "maths" | "english" | "science" | "physics" | "chemistry" | "biology" | "computing" | "pe" | "art" | "humanities" | "life-skills" | "other";
    customSubject: string | undefined;
    durationMinutes: number;
    occurredAt: string;
    description: string | undefined;
    tutorAccountId: string | undefined;
    evidence: { evidenceId: string }[];
    curriculumTags: { keyStage: string; subject: string; topic: string; confidence: number }[];
    shareWithTutorIds: any[]
  }) {
    return this.http.post<ApiEnvelope<DiaryEntry>>(`${this.baseUrl}/diary/entries`, payload, {
      headers: this.authHeaders(accessToken)
    });
  }

  getEducationDiaryReport(accessToken: string, studentId: string, query: ReportQuery = {}) {
    return this.http.get<ApiEnvelope<unknown>>(
      `${this.baseUrl}/reports/students/${studentId}/education-diary`,
      {
        headers: this.authHeaders(accessToken),
        params: this.reportParams(query)
      }
    );
  }

  getTutorStatsReport(accessToken: string, studentId: string, query: ReportQuery = {}) {
    return this.http.get<ApiEnvelope<unknown>>(`${this.baseUrl}/reports/students/${studentId}/stats`, {
      headers: this.authHeaders(accessToken),
      params: this.reportParams(query)
    });
  }

  getTutorStudents(accessToken: string) {
    return this.http.get<
      ApiEnvelope<
        Array<{
          studentId: string;
          studentName?: string;
          age?: number;
          keyStage?: string;
          year?: string;
          guardianAccountId: string;
          childLinkId: string;
          scopes: LinkScope[];
          activatedAt?: string;
        }>
      >
    >(`${this.baseUrl}/tutors/students`, {
      headers: this.authHeaders(accessToken)
    });
  }

  listStudentLinks(accessToken: string) {
    return this.http.get<ApiEnvelope<StudentLink[]>>(`${this.baseUrl}/auth/student-links`, {
      headers: this.authHeaders(accessToken)
    });
  }

  createStudentLink(
    accessToken: string,
    payload: { studentId?: string; childLinkId?: string; scopes?: LinkScope[]; expiresAt?: string }
  ) {
    return this.http.post<ApiEnvelope<StudentLink>>(
      `${this.baseUrl}/auth/student-links`,
      {
        scopes: ["stats:read", "entries:create", "evidence:create", "reports:tutor"],
        ...payload
      },
      {
        headers: this.authHeaders(accessToken)
      }
    );
  }

  activateStudentLink(accessToken: string, code: string) {
    return this.http.post<ApiEnvelope<StudentLink>>(
      `${this.baseUrl}/auth/student-links/activate`,
      { code },
      {
        headers: this.authHeaders(accessToken)
      }
    );
  }

  createGuardianLink(
    accessToken: string,
    payload: { childLinkId: string; expiresAt?: string }
  ) {
    return this.http.post<ApiEnvelope<GuardianLink>>(
      `${this.baseUrl}/auth/guardian-links`,
      payload,
      {
        headers: this.authHeaders(accessToken)
      }
    );
  }

  activateGuardianLink(accessToken: string, code: string) {
    return this.http.post<ApiEnvelope<ChildLink>>(
      `${this.baseUrl}/auth/guardian-links/activate`,
      { code },
      {
        headers: this.authHeaders(accessToken)
      }
    );
  }

  listChildGuardians(accessToken: string, linkId: string) {
    return this.http.get<ApiEnvelope<ChildGuardianAccess[]>>(
      `${this.baseUrl}/auth/child-links/${linkId}/guardians`,
      {
        headers: this.authHeaders(accessToken)
      }
    );
  }

  removeChildGuardianAccess(accessToken: string, linkId: string, guardianAccountId: string) {
    return this.http.delete<ApiEnvelope<ChildGuardianAccess[]>>(
      `${this.baseUrl}/auth/child-links/${linkId}/guardians/${guardianAccountId}`,
      {
        headers: this.authHeaders(accessToken)
      }
    );
  }

  listGuardianTutors(accessToken: string) {
    return this.http.get<ApiEnvelope<GuardianTutorAccess[]>>(`${this.baseUrl}/auth/guardian-tutors`, {
      headers: this.authHeaders(accessToken)
    });
  }

  updateGuardianTutorChildren(
    accessToken: string,
    tutorAccountId: string,
    payload: { childLinkIds: string[]; scopes?: LinkScope[] }
  ) {
    return this.http.put<ApiEnvelope<GuardianTutorAccess[]>>(
      `${this.baseUrl}/auth/guardian-tutors/${tutorAccountId}/children`,
      payload,
      {
        headers: this.authHeaders(accessToken)
      }
    );
  }

  listChildLinks(accessToken: string) {
    return this.http.get<ApiEnvelope<ChildLink[]>>(`${this.baseUrl}/auth/child-links`, {
      headers: this.authHeaders(accessToken)
    });
  }

  createChildLink(
    accessToken: string,
    payload: {
      studentName: string;
      dateOfBirth?: string;
      age?: number;
      keyStage?: string;
      canLogEntries?: boolean;
      loginCredentials?: ChildLoginCredentialsRequest;
    }
  ) {
    return this.http.post<ApiEnvelope<ChildLink>>(`${this.baseUrl}/auth/child-links`, payload, {
      headers: this.authHeaders(accessToken)
    });
  }

  updateChildLink(
    accessToken: string,
    linkId: string,
    payload: {
      studentName: string;
      dateOfBirth?: string;
      age?: number;
      keyStage?: string;
      canLogEntries?: boolean;
      loginEnabled?: boolean;
      loginCredentials?: ChildLoginCredentialsRequest;
    }
  ) {
    return this.http.put<ApiEnvelope<ChildLink>>(
      `${this.baseUrl}/auth/child-links/${linkId}`,
      payload,
      {
        headers: this.authHeaders(accessToken)
      }
    );
  }

  revokeChildLink(accessToken: string, linkId: string) {
    return this.http.post<ApiEnvelope<ChildLink>>(
      `${this.baseUrl}/auth/child-links/${linkId}/revoke`,
      {},
      {
        headers: this.authHeaders(accessToken)
      }
    );
  }

  private authHeaders(accessToken: string): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${accessToken}` });
  }

  private reportParams(query: ReportQuery): HttpParams {
    let params = new HttpParams();

    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) {
        params = params.set(key, String(value));
      }
    }

    return params;
  }

  private readSavedBaseUrl(): string {
    const saved = localStorage.getItem(this.storageKey);
    return saved?.trim() || this.defaultBaseUrl;
  }


  createEvidenceUpload(accessToken: string, payload: CreateEvidenceUploadRequest) {
    return this.http.post<ApiEnvelope<PresignedUploadPayload>>(
        `${this.baseUrl}/evidence/uploads`,
        payload,
        { headers: this.authHeaders(accessToken) }
    );
  }

  uploadEvidenceContent(accessToken: string, evidenceId: string, file: File) {
    const headers = this.authHeaders(accessToken).set(
      "Content-Type",
      file.type || "application/octet-stream"
    );
    return this.http.put<ApiEnvelope<EvidenceAssetResponse>>(
      `${this.baseUrl}/evidence/${evidenceId}/content?fileName=${encodeURIComponent(file.name)}`,
      file,
      { headers }
    );
  }

  confirmEvidenceUpload(accessToken: string, evidenceId: string, sizeBytes: number) {
    return this.http.post<ApiEnvelope<EvidenceAssetResponse>>(
        `${this.baseUrl}/evidence/${evidenceId}/confirm`,
        { sizeBytes },
        { headers: this.authHeaders(accessToken) }
    );
  }

  listEvidenceForStudent(accessToken: string, studentId: string) {
    return this.http.get<ApiEnvelope<EvidenceAssetResponse[]>>(
        `${this.baseUrl}/evidence/students/${studentId}`,
        { headers: this.authHeaders(accessToken) }
    );
  }
}
