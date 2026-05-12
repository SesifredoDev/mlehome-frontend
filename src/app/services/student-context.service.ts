import { Injectable } from "@angular/core";

import { ChildLink, ChildProfile, DiaryStats } from "../models";
import { AuthService } from "./auth.service";

@Injectable({ providedIn: "root" })
export class StudentContextService {
  constructor(private readonly auth: AuthService) {}

  currentStudentId(): string | null {
    const key = this.storageKey("id");
    const saved = localStorage.getItem(key);

    if (saved?.trim()) {
      return saved.trim();
    }

    return null;
  }

  currentProfile(): ChildProfile | null {
    const studentId = this.currentStudentId();

    if (!studentId) {
      return null;
    }

    return {
      id: studentId,
      name: localStorage.getItem(this.storageKey("name")) || studentId,
      keyStage: localStorage.getItem(this.storageKey("keyStage")) || "",
      year: localStorage.getItem(this.storageKey("year")) || "",
      canLog: true
    };
  }

  saveProfile(profile: Pick<ChildProfile, "id" | "name" | "keyStage" | "year">): void {
    const studentId = profile.id.trim();

    if (!studentId) {
      this.clearProfile();
      return;
    }

    localStorage.setItem(this.storageKey("id"), studentId);
    localStorage.setItem(this.storageKey("name"), profile.name.trim() || studentId);
    localStorage.setItem(this.storageKey("keyStage"), profile.keyStage.trim());
    localStorage.setItem(this.storageKey("year"), profile.year.trim());
  }

  clearProfile(): void {
    localStorage.removeItem(this.storageKey("id"));
    localStorage.removeItem(this.storageKey("name"));
    localStorage.removeItem(this.storageKey("keyStage"));
    localStorage.removeItem(this.storageKey("year"));
  }

  selectStudent(studentId: string, name = studentId): void {
    this.saveProfile({
      id: studentId,
      name,
      keyStage: "",
      year: ""
    });
  }

  selectChildLink(link: ChildLink): void {
    if (!link.studentId) {
      this.clearProfile();
      return;
    }

    this.saveProfile({
      id: link.studentId,
      name: link.studentName || link.studentId,
      keyStage: link.keyStage || "",
      year: link.year || ""
    });
  }

  profileFromChildLink(link: ChildLink): ChildProfile {
    const studentId = link.studentId || link._id;

    return {
      id: studentId,
      name: link.studentName || studentId,
      keyStage: link.keyStage || "",
      year: link.year || "",
      canLog: link.status === "active" && link.canLogEntries
    };
  }

  emptyStats(studentId = this.currentStudentId() ?? ""): DiaryStats {
    return {
      studentId,
      totalMinutes: 0,
      totalHours: 0,
      entryCount: 0,
      externalTutorMinutes: 0,
      subjectBreakdown: [],
      generatedAt: new Date().toISOString()
    };
  }

  private storageKey(field: string): string {
    const accountId = this.auth.account()?._id ?? "local";
    return `mlehome.student.${accountId}.${field}`;
  }
}
