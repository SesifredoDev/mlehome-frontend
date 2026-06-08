import { Injectable } from "@angular/core";

import { subjectOptions } from "../data/mock-data";
import { Subject } from "../models";

export type EntrySuggestionSource = "rules" | "local-ai";

export interface EntryFormSuggestion {
  title?: string;
  subject?: Subject;
  customSubject?: string;
  durationMinutes?: number;
  occurredAtLocal?: string;
  description?: string;
  confidence: Partial<Record<keyof Omit<EntryFormSuggestion, "confidence" | "notes" | "source">, number>>;
  notes: string[];
  source: EntrySuggestionSource;
}

export interface EntrySuggestionOptions {
  currentLocalDateTime: string;
  learnerName: string;
  onStatus?: (message: string) => void;
  useLocalAi?: boolean;
}

type LanguageModelAvailability = "unavailable" | "downloadable" | "downloading" | "available";

interface BrowserLanguageModelSession {
  prompt(input: string): Promise<string>;
  destroy?(): void;
}

interface BrowserLanguageModel {
  availability(options?: unknown): Promise<LanguageModelAvailability>;
  create(options?: {
    monitor?: (monitor: EventTarget) => void;
  }): Promise<BrowserLanguageModelSession>;
}

interface RawAiSuggestion {
  title?: unknown;
  subject?: unknown;
  customSubject?: unknown;
  durationMinutes?: unknown;
  occurredAtLocal?: unknown;
  description?: unknown;
  confidence?: Partial<Record<string, unknown>>;
  notes?: unknown;
}

const allowedSubjects = new Set<Subject>(subjectOptions.map((option) => option.value));
const customSubjectKeywords: Array<{ label: string; keywords: string[] }> = [
  { label: "Music", keywords: ["music", "piano", "guitar", "violin", "singing", "composition"] },
  { label: "Drama", keywords: ["drama", "theatre", "theater", "acting", "script", "performance"] },
  { label: "Photography", keywords: ["photography", "photo editing", "camera work"] },
  { label: "Design Technology", keywords: ["design technology", "dt", "woodwork", "textiles", "resistant materials"] },
  { label: "Modern Foreign Languages", keywords: ["french", "spanish", "german", "italian", "mandarin", "latin"] },
  { label: "Business", keywords: ["business", "enterprise", "marketing", "profit", "cash flow"] },
  { label: "Economics", keywords: ["economics", "supply", "demand", "inflation", "market"] }
];

@Injectable({ providedIn: "root" })
export class LocalEntrySuggestionService {
  async suggestFromOcrText(
    ocrText: string,
    options: EntrySuggestionOptions
  ): Promise<EntryFormSuggestion> {
    const rulesSuggestion = this.suggestWithRules(ocrText, options);

    if (!options.useLocalAi) {
      return rulesSuggestion;
    }

    const localAi = this.browserLanguageModel();

    if (!localAi) {
      return {
        ...rulesSuggestion,
        notes: [...rulesSuggestion.notes, "Local browser AI is not available in this browser."]
      };
    }

    try {
      options.onStatus?.("Checking local browser AI availability.");
      const availability = await localAi.availability();

      if (availability === "unavailable") {
        return {
          ...rulesSuggestion,
          notes: [...rulesSuggestion.notes, "Local browser AI is unavailable, so rule-based suggestions were used."]
        };
      }

      options.onStatus?.(
        availability === "available"
          ? "Running local browser AI."
          : "Preparing the local browser AI model. This may download once per device."
      );

      const session = await localAi.create({
        monitor: (monitor) => {
          monitor.addEventListener("downloadprogress", (event) => {
            const progress = event as ProgressEvent;
            const percent =
              progress.total > 0
                ? Math.round((progress.loaded / progress.total) * 100)
                : progress.loaded <= 1
                  ? Math.round(progress.loaded * 100)
                  : undefined;

            options.onStatus?.(
              typeof percent === "number"
                ? `Downloading local browser AI model: ${percent}%.`
                : "Downloading local browser AI model."
            );
          });
        }
      });

      try {
        const response = await session.prompt(this.buildPrompt(ocrText, options, rulesSuggestion));
        const aiSuggestion = this.parseAiResponse(response, rulesSuggestion);

        return this.mergeSuggestions(rulesSuggestion, aiSuggestion);
      } finally {
        session.destroy?.();
      }
    } catch (error) {
      return {
        ...rulesSuggestion,
        notes: [
          ...rulesSuggestion.notes,
          error instanceof Error
            ? `Local browser AI failed: ${error.message}`
            : "Local browser AI failed, so rule-based suggestions were used."
        ]
      };
    }
  }

  private suggestWithRules(ocrText: string, options: EntrySuggestionOptions): EntryFormSuggestion {
    const normalizedText = this.normalizeOcrText(ocrText);
    const lines = this.meaningfulLines(normalizedText);
    const title = this.extractTitle(lines);
    const durationMinutes = this.extractDurationMinutes(normalizedText);
    const occurredAtLocal = this.extractOccurredAtLocal(normalizedText, options.currentLocalDateTime);
    const subjectMatch = this.extractSubject(normalizedText, lines);
    const description = this.extractDescription(lines);
    const suggestion: EntryFormSuggestion = {
      confidence: {},
      notes: ["Generated locally from OCR text. No server or paid API was used."],
      source: "rules"
    };

    if (title) {
      suggestion.title = title;
      suggestion.confidence.title = 0.66;
    }

    if (durationMinutes) {
      suggestion.durationMinutes = durationMinutes;
      suggestion.confidence.durationMinutes = 0.76;
    }

    if (occurredAtLocal) {
      suggestion.occurredAtLocal = occurredAtLocal;
      suggestion.confidence.occurredAtLocal = 0.72;
    }

    if (subjectMatch?.subject) {
      suggestion.subject = subjectMatch.subject;
      suggestion.confidence.subject = 0.7;
    }

    if (subjectMatch?.customSubject) {
      suggestion.customSubject = subjectMatch.customSubject;
      suggestion.confidence.customSubject = 0.66;
    }

    if (description) {
      suggestion.description = description;
      suggestion.confidence.description = 0.62;
    }

    return suggestion;
  }

  private buildPrompt(
    ocrText: string,
    options: EntrySuggestionOptions,
    rulesSuggestion: EntryFormSuggestion
  ): string {
    const allowedSubjectValues = subjectOptions.map((option) => option.value).join(", ");

    return [
      "Extract diary entry form suggestions from OCR text for a home education/tutoring activity.",
      "Return only valid JSON. Do not include markdown or explanations.",
      `Allowed subject values: ${allowedSubjectValues}.`,
      "If the subject is outside the allowed values, set subject to \"other\" and put the exact subject label in customSubject.",
      `Learner: ${options.learnerName}.`,
      `Current local date/time: ${options.currentLocalDateTime}.`,
      "Use null when a field is unknown. Do not invent dates, times, or durations.",
      "durationMinutes must be an integer from 1 to 480.",
      "occurredAtLocal must be YYYY-MM-DDTHH:mm if present.",
      "Schema:",
      JSON.stringify({
        title: "short activity title or null",
        subject: "one allowed subject value or null",
        customSubject: "short subject label when subject is other, otherwise null",
        durationMinutes: "integer minutes or null",
        occurredAtLocal: "YYYY-MM-DDTHH:mm or null",
        description: "brief description of the work completed or null",
        confidence: {
          title: "0-1",
          subject: "0-1",
          customSubject: "0-1",
          durationMinutes: "0-1",
          occurredAtLocal: "0-1",
          description: "0-1"
        },
        notes: ["short caution notes"]
      }),
      "Rule-based first pass:",
      JSON.stringify(rulesSuggestion),
      "OCR text:",
      ocrText.slice(0, 7000)
    ].join("\n");
  }

  private parseAiResponse(response: string, fallback: EntryFormSuggestion): EntryFormSuggestion {
    const rawJson = this.extractJsonObject(response);

    if (!rawJson) {
      return fallback;
    }

    try {
      const raw = JSON.parse(rawJson) as RawAiSuggestion;
      const suggestion: EntryFormSuggestion = {
        confidence: {},
        notes: Array.isArray(raw.notes)
          ? raw.notes.filter((note): note is string => typeof note === "string").slice(0, 3)
          : [],
        source: "local-ai"
      };

      if (typeof raw.title === "string" && raw.title.trim()) {
        suggestion.title = this.cleanShortValue(raw.title, 90);
      }

      if (typeof raw.subject === "string" && allowedSubjects.has(raw.subject as Subject)) {
        suggestion.subject = raw.subject as Subject;
      }

      if (typeof raw.customSubject === "string" && raw.customSubject.trim()) {
        suggestion.customSubject = this.cleanShortValue(raw.customSubject, 80);

        if (!suggestion.subject) {
          suggestion.subject = "other";
        }
      }

      if (typeof raw.durationMinutes === "number" && Number.isInteger(raw.durationMinutes)) {
        suggestion.durationMinutes = this.validDuration(raw.durationMinutes);
      }

      if (typeof raw.occurredAtLocal === "string" && this.isLocalDateTime(raw.occurredAtLocal)) {
        suggestion.occurredAtLocal = raw.occurredAtLocal;
      }

      if (typeof raw.description === "string" && raw.description.trim()) {
        suggestion.description = this.cleanDescription(raw.description);
      }

      for (const key of [
        "title",
        "subject",
        "customSubject",
        "durationMinutes",
        "occurredAtLocal",
        "description"
      ] as const) {
        const value = raw.confidence?.[key];

        if (typeof value === "number" && value >= 0 && value <= 1) {
          suggestion.confidence[key] = value;
        }
      }

      return suggestion;
    } catch {
      return fallback;
    }
  }

  private mergeSuggestions(
    rulesSuggestion: EntryFormSuggestion,
    aiSuggestion: EntryFormSuggestion
  ): EntryFormSuggestion {
    const merged: EntryFormSuggestion = {
      ...rulesSuggestion,
      ...aiSuggestion,
      confidence: {
        ...rulesSuggestion.confidence,
        ...aiSuggestion.confidence
      },
      notes: [
        "Generated locally in this browser. No server or paid API was used.",
        ...rulesSuggestion.notes,
        ...aiSuggestion.notes
      ],
      source: aiSuggestion.source
    };

    return merged;
  }

  private browserLanguageModel(): BrowserLanguageModel | undefined {
    return (globalThis as unknown as { LanguageModel?: BrowserLanguageModel }).LanguageModel;
  }

  private normalizeOcrText(text: string): string {
    return text
      .replace(/\r/g, "\n")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  private meaningfulLines(text: string): string[] {
    return text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .filter((line) => !/^--- Page \d+:/i.test(line))
      .filter((line) => !/^[\W_]{3,}$/.test(line));
  }

  private extractTitle(lines: string[]): string | undefined {
    const labelled = this.findLabelValue(lines, ["title", "topic", "worksheet", "activity", "lesson"]);

    if (labelled) {
      return this.cleanShortValue(labelled, 90);
    }

    const candidate = lines.find((line) => {
      const cleanLine = line.replace(/\s+/g, " ").trim();

      return (
        /[a-z]/i.test(cleanLine) &&
        cleanLine.length >= 4 &&
        cleanLine.length <= 90 &&
        !/^(name|date|class|page|score|marks?|duration|time|subject)\b/i.test(cleanLine) &&
        cleanLine.replace(/[^0-9]/g, "").length < cleanLine.length / 2
      );
    });

    return candidate ? this.cleanShortValue(candidate, 90) : undefined;
  }

  private extractDurationMinutes(text: string): number | undefined {
    const combined = text.match(
      /\b(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b(?:\s*(?:and)?\s*(\d{1,3})\s*(?:minutes?|mins?|m)\b)?/i
    );

    if (combined) {
      const hours = Number(combined[1]);
      const minutes = combined[2] ? Number(combined[2]) : 0;

      return this.validDuration(Math.round(hours * 60 + minutes));
    }

    const minutes = text.match(/\b(?:duration|time spent|time)?\s*:?\s*(\d{1,3})\s*(?:minutes?|mins?)\b/i);

    if (minutes) {
      return this.validDuration(Number(minutes[1]));
    }

    return undefined;
  }

  private extractOccurredAtLocal(text: string, currentLocalDateTime: string): string | undefined {
    const currentDate = this.parseLocalDateTime(currentLocalDateTime) ?? new Date();
    const numericDate = text.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/);
    const isoDate = text.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
    const textDate = text.match(
      /\b(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*(\d{2,4})?\b/i
    );
    const monthFirstDate = text.match(
      /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:,?\s*(\d{2,4}))?\b/i
    );
    let dateParts: { year: number; month: number; day: number } | undefined;

    if (isoDate) {
      dateParts = {
        year: Number(isoDate[1]),
        month: Number(isoDate[2]),
        day: Number(isoDate[3])
      };
    } else if (numericDate) {
      dateParts = {
        day: Number(numericDate[1]),
        month: Number(numericDate[2]),
        year: this.fullYear(numericDate[3], currentDate.getFullYear())
      };
    } else if (textDate) {
      dateParts = {
        day: Number(textDate[1]),
        month: this.monthNumber(textDate[2]),
        year: this.fullYear(textDate[3], currentDate.getFullYear())
      };
    } else if (monthFirstDate) {
      dateParts = {
        day: Number(monthFirstDate[2]),
        month: this.monthNumber(monthFirstDate[1]),
        year: this.fullYear(monthFirstDate[3], currentDate.getFullYear())
      };
    }

    if (!dateParts || !this.validDateParts(dateParts.year, dateParts.month, dateParts.day)) {
      return undefined;
    }

    const timeParts = this.extractTime(text) ?? {
      hours: currentDate.getHours(),
      minutes: currentDate.getMinutes()
    };
    const date = new Date(dateParts.year, dateParts.month - 1, dateParts.day, timeParts.hours, timeParts.minutes);

    return this.toLocalDateTimeInput(date);
  }

  private extractSubject(
    text: string,
    lines: string[]
  ): { subject: Subject; customSubject?: string } | undefined {
    const labelledSubject = this.findLabelValue(lines, ["subject", "course"]);

    if (labelledSubject) {
      const subject = this.subjectFromTextValue(labelledSubject);

      if (subject) {
        return { subject };
      }

      return {
        subject: "other",
        customSubject: this.cleanShortValue(labelledSubject, 80)
      };
    }

    const lower = text.toLowerCase();
    const scores = new Map<Subject, number>();

    for (const option of subjectOptions) {
      if (option.value === "other") {
        continue;
      }

      const score = option.keywords.reduce((total, keyword) => {
        const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const matches = lower.match(new RegExp(`\\b${escaped}\\b`, "g"));

        return total + (matches?.length ?? 0);
      }, 0);

      if (score > 0) {
        scores.set(option.value, score);
      }
    }

    const best = Array.from(scores.entries()).sort((a, b) => b[1] - a[1])[0];
    const customSubject = customSubjectKeywords
      .map((candidate) => ({
        ...candidate,
        score: candidate.keywords.reduce((total, keyword) => total + this.countKeywordMatches(lower, keyword), 0)
      }))
      .filter((candidate) => candidate.score > 0)
      .sort((a, b) => b.score - a.score)[0];

    if (customSubject && (!best || customSubject.score >= best[1])) {
      return {
        subject: "other",
        customSubject: customSubject.label
      };
    }

    return best
      ? {
          subject: best[0]
        }
      : undefined;
  }

  private subjectFromTextValue(value: string): Subject | undefined {
    const normalized = value.trim().toLowerCase();

    return subjectOptions.find((option) => {
      const labelMatches = option.label.toLowerCase() === normalized;
      const valueMatches = option.value === normalized;
      const keywordMatches = option.keywords.some((keyword) => keyword.toLowerCase() === normalized);

      return labelMatches || valueMatches || keywordMatches;
    })?.value;
  }

  private countKeywordMatches(text: string, keyword: string): number {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matches = text.match(new RegExp(`\\b${escaped}\\b`, "g"));

    return matches?.length ?? 0;
  }

  private extractDescription(lines: string[]): string | undefined {
    const content = lines
      .filter((line) => !/^(name|date|class|page|score|marks?|duration|time|subject|title|topic)\b\s*:?/i.test(line))
      .slice(0, 10)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    return content ? this.cleanDescription(content) : undefined;
  }

  private findLabelValue(lines: string[], labels: string[]): string | undefined {
    const pattern = new RegExp(`^(${labels.join("|")})\\s*[:\\-]\\s*(.+)$`, "i");
    const match = lines.map((line) => line.match(pattern)).find(Boolean);

    return match?.[2]?.trim();
  }

  private extractTime(text: string): { hours: number; minutes: number } | undefined {
    const time = text.match(/\b(\d{1,2})(?::|\.)(\d{2})\s*(am|pm)?\b/i) ?? text.match(/\b(\d{1,2})\s*(am|pm)\b/i);

    if (!time) {
      return undefined;
    }

    let hours = Number(time[1]);
    const minutes = time[2] && /^\d{2}$/.test(time[2]) ? Number(time[2]) : 0;
    const marker = (time[3] ?? time[2] ?? "").toLowerCase();

    if (marker === "pm" && hours < 12) {
      hours += 12;
    }

    if (marker === "am" && hours === 12) {
      hours = 0;
    }

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return undefined;
    }

    return { hours, minutes };
  }

  private fullYear(value: string | undefined, fallback: number): number {
    if (!value) {
      return fallback;
    }

    const year = Number(value);

    return year < 100 ? 2000 + year : year;
  }

  private monthNumber(value: string): number {
    const month = value.slice(0, 3).toLowerCase();
    const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

    return months.indexOf(month) + 1;
  }

  private validDateParts(year: number, month: number, day: number): boolean {
    const date = new Date(year, month - 1, day);

    return (
      year >= 2000 &&
      year <= 2100 &&
      date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day
    );
  }

  private parseLocalDateTime(value: string): Date | undefined {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);

    if (!match) {
      return undefined;
    }

    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]));
  }

  private toLocalDateTimeInput(date: Date): string {
    const pad = (value: number) => String(value).padStart(2, "0");

    return [
      date.getFullYear(),
      "-",
      pad(date.getMonth() + 1),
      "-",
      pad(date.getDate()),
      "T",
      pad(date.getHours()),
      ":",
      pad(date.getMinutes())
    ].join("");
  }

  private validDuration(value: number): number | undefined {
    return Number.isInteger(value) && value >= 1 && value <= 480 ? value : undefined;
  }

  private isLocalDateTime(value: string): boolean {
    return Boolean(value.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/));
  }

  private cleanShortValue(value: string, maxLength: number): string {
    return value.replace(/\s+/g, " ").trim().slice(0, maxLength);
  }

  private cleanDescription(value: string): string {
    return value.replace(/\s+/g, " ").trim().slice(0, 800);
  }

  private extractJsonObject(value: string): string | undefined {
    const start = value.indexOf("{");
    const end = value.lastIndexOf("}");

    if (start === -1 || end === -1 || end <= start) {
      return undefined;
    }

    return value.slice(start, end + 1);
  }
}
