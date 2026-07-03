import { CommonModule } from "@angular/common";
import { ChangeDetectorRef, Component, NgZone, OnDestroy } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router, RouterModule } from "@angular/router";
import { IonicModule } from "@ionic/angular";
import { jsPDF } from "jspdf";
import { firstValueFrom } from "rxjs";

import { subjectOptions } from "../../data/mock-data";
import { Subject } from "../../models";
import { ApiService } from "../../services/api.service";
import { AuthService } from "../../services/auth.service";
import {
  EntryFormSuggestion,
  LocalEntrySuggestionService
} from "../../services/local-entry-suggestion.service";
import { StudentContextService } from "../../services/student-context.service";

type EntryInputType = "images" | "documents";
type PdfOrientation = "portrait" | "landscape";

interface ScannedDocumentPage {
  id: string;
  fileName: string;
  dataUrl: string;
  width: number;
  height: number;
  ocrText?: string;
}

interface OcrProgressMessage {
  progress?: number;
  status?: string;
}

interface OcrWorker {
  recognize(image: string): Promise<{ data: { text: string } }>;
  terminate(): Promise<unknown>;
}

type CreateOcrWorker = (
  langs?: string,
  oem?: unknown,
  options?: { logger?: (message: OcrProgressMessage) => void }
) => Promise<OcrWorker>;

interface TesseractModule {
  createWorker?: CreateOcrWorker;
  default?: {
    createWorker?: CreateOcrWorker;
  };
}

@Component({
  selector: "app-add-entry-page",
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, RouterModule],
  templateUrl: "./add-entry.page.html",
  styleUrl: "./add-entry.page.css"
})
export class AddEntryPage implements OnDestroy {
  readonly subjects = subjectOptions;
  readonly maxDocumentPageDimension = 2200;
  title = "";
  subject: Subject = "maths";
  customSubject = "";
  durationMinutes = 60;
  occurredAtLocal = this.nowForInput();
  description = "";
  shareWithTutor = true;
  initialInputType: EntryInputType = "images";
  imageEvidenceFiles: File[] = [];
  documentPages: ScannedDocumentPage[] = [];
  documentPdfFile?: File;
  documentPdfUrl = "";
  documentOcrText = "";
  documentProcessingStatus = "";
  documentErrorMessage = "";
  isProcessingDocument = false;
  entrySuggestion?: EntryFormSuggestion;
  entrySuggestionStatus = "";
  entrySuggestionErrorMessage = "";
  isSuggestingFromOcr = false;
  isSaving = false;
  childCanLogEntries = true;
  errorMessage = "";
  private isDestroyed = false;

  uploadProgress: { [fileName: string]: number } = {};
  isUploadingEvidence = false;

  constructor(
    private readonly api: ApiService,
    private readonly auth: AuthService,
    private readonly studentContext: StudentContextService,
    private readonly router: Router,
    private readonly ngZone: NgZone,
    private readonly cdr: ChangeDetectorRef,
    private readonly localEntrySuggestion: LocalEntrySuggestionService
  ) {}

  ionViewWillEnter(): void {
    void this.loadChildPermissions();
  }

  ngOnDestroy(): void {
    this.isDestroyed = true;
    this.revokeDocumentPdfUrl();
  }

  async save(): Promise<void> {
    this.errorMessage = "";

    if (!this.title.trim()) {
      this.errorMessage = "A title is required.";
      return;
    }

    if (!this.childCanLogEntries) {
      this.errorMessage = "This child account is connected as view-only.";
      return;
    }

    const studentId = this.studentContext.currentStudentId();
    if (!studentId) {
      this.errorMessage =
          this.auth.account()?.role === "tutor"
              ? "Select a student from the tutor dashboard before logging work."
              : "Link a child account from Settings before logging work.";
      return;
    }

    this.isSaving = true;
    this.refreshView();

    try {
      // Phase 1: Upload files to the backend GridFS bucket
      const evidenceIds = await this.uploadEvidenceFiles(studentId);

      const customSubject = this.normalizedCustomSubject();
      const entrySubjectLabel = this.entrySubjectLabelForPayload();

      // Phase 2: Create the diary entry containing our new evidence references
      await this.auth.withAccessToken((token) =>
          firstValueFrom(
              this.api.createDiaryEntry(token, {
                studentId,
                title: this.title.trim(),
                subject: this.subject,
                customSubject: customSubject || undefined,
                durationMinutes: Number(this.durationMinutes),
                occurredAt: new Date(this.occurredAtLocal).toISOString(),
                description: this.description || undefined,
                tutorAccountId: this.auth.account()?.role === "tutor" ? this.auth.account()?._id : undefined,
                evidence: evidenceIds.map(id => ({ evidenceId: id })), // Map string IDs back into your payload format
                curriculumTags: [
                  {
                    keyStage: "KS3",
                    subject: entrySubjectLabel,
                    topic: this.title.trim(),
                    confidence: 0.6
                  }
                ],
                shareWithTutorIds: []
              })
          )
      );

      await this.router.navigateByUrl("/app/diary");
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : this.auth.readError(error);
    } finally {
      this.isSaving = false;
      this.refreshView();
    }
  }

  private nowForInput(): string {
    const date = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
    return date.toISOString().slice(0, 16);
  }

  selectInitialInputType(type: EntryInputType): void {
    this.initialInputType = type;
    this.refreshView();
  }

  onSubjectChanged(): void {
    this.refreshView();
  }

  onImageEvidenceSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []).filter((file) => file.type.startsWith("image/"));

    this.imageEvidenceFiles = files;
    input.value = "";
    this.refreshView();
  }

  async onDocumentPagesSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []).filter((file) => file.type.startsWith("image/"));

    this.documentErrorMessage = "";

    if (!files.length) {
      this.documentErrorMessage = "Select one or more page images to scan a document.";
      input.value = "";
      this.refreshView();
      return;
    }

    try {
      const pages = await Promise.all(files.map((file) => this.readDocumentPage(file)));
      this.documentPages = [...this.documentPages, ...pages];
      this.resetCompiledDocument();
    } catch (error) {
      this.documentErrorMessage = error instanceof Error ? error.message : "Could not read document pages.";
    } finally {
      input.value = "";
      this.refreshView();
    }
  }

  removeDocumentPage(pageId: string): void {
    this.documentPages = this.documentPages.filter((page) => page.id !== pageId);
    this.resetCompiledDocument();
    this.refreshView();
  }

  clearDocumentPages(): void {
    this.documentPages = [];
    this.documentErrorMessage = "";
    this.resetCompiledDocument();
    this.refreshView();
  }

  async processDocument(): Promise<void> {
    this.documentErrorMessage = "";
    this.documentOcrText = "";
    this.clearEntrySuggestion();

    if (!this.documentPages.length) {
      this.documentErrorMessage = "Scan at least one document page before running OCR.";
      return;
    }

    this.isProcessingDocument = true;
    this.documentProcessingStatus = "Compiling scanned pages into one PDF.";
    this.refreshView();

    try {
      const pdfFile = this.compileDocumentPdf(this.documentPages);
      this.setDocumentPdf(pdfFile);

      this.documentProcessingStatus = "Starting OCR.";
      this.refreshView();
      const ocrText = await this.runDocumentOcr(this.documentPages);
      this.documentOcrText = ocrText;
      await this.prepareEntrySuggestionFromOcr(false);
      this.refreshView();

      console.log("Document OCR output", {
        pageCount: this.documentPages.length,
        pdf: {
          name: pdfFile.name,
          sizeBytes: pdfFile.size,
          type: pdfFile.type
        },
        text: ocrText
      });
    } catch (error) {
      this.documentErrorMessage =
        error instanceof Error ? error.message : "Could not compile the document or run OCR.";
      this.refreshView();
    } finally {
      this.isProcessingDocument = false;
      this.documentProcessingStatus = "";
      this.refreshView();
    }
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  compiledDocumentLabel(): string {
    if (!this.documentPdfFile) {
      return "";
    }

    return `${this.documentPdfFile.name} (${this.formatFileSize(this.documentPdfFile.size)})`;
  }

  async suggestEntryFieldsFromOcr(): Promise<void> {
    await this.prepareEntrySuggestionFromOcr(true);
  }

  applyEntrySuggestion(overwrite: boolean): void {
    const suggestion = this.entrySuggestion;

    if (!suggestion) {
      return;
    }

    if (suggestion.title && (overwrite || !this.title.trim())) {
      this.title = suggestion.title;
    }

    if (suggestion.subject && (overwrite || this.subject === "maths")) {
      this.subject = suggestion.subject;
    }

    if (suggestion.customSubject && (overwrite || !this.customSubject.trim() || this.subject === "other")) {
      this.customSubject = suggestion.customSubject;

      if (!suggestion.subject) {
        this.subject = "other";
      }
    }

    if (suggestion.durationMinutes && overwrite) {
      this.durationMinutes = suggestion.durationMinutes;
    }

    if (suggestion.occurredAtLocal && overwrite) {
      this.occurredAtLocal = suggestion.occurredAtLocal;
    }

    if (suggestion.description && (overwrite || !this.description.trim())) {
      this.description = suggestion.description;
    }

    this.entrySuggestionStatus = overwrite
      ? "Applied the OCR suggestions to the form."
      : "Filled blank fields from the OCR suggestions.";
    this.refreshView();
  }

  entrySuggestionSourceLabel(): string {
    if (!this.entrySuggestion) {
      return "";
    }

    return this.entrySuggestion.source === "local-ai"
      ? "local browser AI"
      : "local rules";
  }

  suggestionSubjectLabel(subject: Subject): string {
    return this.subjects.find((option) => option.value === subject)?.label ?? subject;
  }

  suggestionSubjectDisplay(suggestion: EntryFormSuggestion): string {
    const subjectLabel = suggestion.subject ? this.suggestionSubjectLabel(suggestion.subject) : "Other";

    return suggestion.customSubject
      ? `${subjectLabel}: ${suggestion.customSubject}`
      : subjectLabel;
  }

  formatConfidence(confidence?: number): string {
    return typeof confidence === "number" ? `${Math.round(confidence * 100)}%` : "n/a";
  }

  backHref(): string {
    return this.auth.account()?.role === "tutor" ? "/app/tutor" : "/app/home";
  }

  currentLearnerName(): string {
    return this.studentContext.currentProfile()?.name || "No student selected";
  }

  private async loadChildPermissions(): Promise<void> {
    if (this.auth.account()?.role !== "child") {
      return;
    }

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(this.api.listChildLinks(token))
      );
      const activeLink = response.data.find((link) => link.status === "active" && link.studentId);

      if (activeLink) {
        this.studentContext.selectChildLink(activeLink);
        this.childCanLogEntries = activeLink.canLogEntries;
      } else {
        this.childCanLogEntries = false;
        this.errorMessage = "Connect this child account to a parent from Settings before logging work.";
      }
    } catch (error) {
      this.errorMessage = this.auth.readError(error);
    }
  }

  private normalizedCustomSubject(): string {
    return this.subject === "other" ? this.customSubject.trim() : "";
  }

  private entrySubjectLabelForPayload(): string {
    return this.normalizedCustomSubject() || this.suggestionSubjectLabel(this.subject);
  }

  private async prepareEntrySuggestionFromOcr(useLocalAi: boolean): Promise<void> {
    const ocrText = this.documentOcrText.trim();

    this.entrySuggestionErrorMessage = "";

    if (!ocrText) {
      this.entrySuggestionErrorMessage = "Run OCR before generating form suggestions.";
      this.refreshView();
      return;
    }

    this.isSuggestingFromOcr = true;
    this.entrySuggestionStatus = useLocalAi
      ? "Generating suggestions from OCR text."
      : "Preparing basic OCR suggestions.";
    this.refreshView();

    try {
      this.entrySuggestion = await this.localEntrySuggestion.suggestFromOcrText(ocrText, {
        currentLocalDateTime: this.occurredAtLocal,
        learnerName: this.currentLearnerName(),
        useLocalAi,
        onStatus: (message) => {
          this.ngZone.run(() => {
            this.entrySuggestionStatus = message;
            this.refreshView();
          });
        }
      });
      this.entrySuggestionStatus =
        this.entrySuggestion.source === "local-ai"
          ? "Local browser AI suggestions are ready."
          : useLocalAi
            ? "Basic local suggestions are ready. Local browser AI may be unavailable on this device."
            : "Basic local suggestions are ready. Use local AI to improve them if this browser supports it.";
    } catch (error) {
      this.entrySuggestionErrorMessage =
        error instanceof Error ? error.message : "Could not generate OCR suggestions.";
    } finally {
      this.isSuggestingFromOcr = false;
      this.refreshView();
    }
  }

  private async readDocumentPage(file: File): Promise<ScannedDocumentPage> {
    const dataUrl = await this.fileToDataUrl(file);
    const image = await this.loadImage(dataUrl);
    const normalized = this.normalizeDocumentPage(image);

    return {
      id: this.createPageId(),
      fileName: file.name || "Scanned page",
      dataUrl: normalized.dataUrl,
      width: normalized.width,
      height: normalized.height
    };
  }

  private fileToDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
        } else {
          reject(new Error("Could not read the selected page image."));
        }
      };
      reader.onerror = () => reject(new Error("Could not read the selected page image."));
      reader.readAsDataURL(file);
    });
  }

  private loadImage(dataUrl: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const image = new Image();

      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Could not load the selected page image."));
      image.src = dataUrl;
    });
  }

  private normalizeDocumentPage(image: HTMLImageElement): {
    dataUrl: string;
    width: number;
    height: number;
  } {
    const sourceWidth = image.naturalWidth || image.width;
    const sourceHeight = image.naturalHeight || image.height;
    const scale = Math.min(1, this.maxDocumentPageDimension / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("This browser could not prepare the scanned page for OCR.");
    }

    canvas.width = width;
    canvas.height = height;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    return {
      dataUrl: canvas.toDataURL("image/jpeg", 0.9),
      width,
      height
    };
  }

  private compileDocumentPdf(pages: ScannedDocumentPage[]): File {
    if (!pages.length) {
      throw new Error("Scan at least one document page before compiling a PDF.");
    }

    const firstOrientation = this.pdfOrientationFor(pages[0]);
    const pdf = new jsPDF({
      orientation: firstOrientation,
      unit: "pt",
      format: "a4",
      compress: true
    });

    pages.forEach((page, index) => {
      const orientation = this.pdfOrientationFor(page);

      if (index > 0) {
        pdf.addPage("a4", orientation);
      }

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imageBox = this.fitInsidePage(page.width, page.height, pageWidth, pageHeight, 24);

      pdf.addImage(
        page.dataUrl,
        "JPEG",
        imageBox.x,
        imageBox.y,
        imageBox.width,
        imageBox.height,
        undefined,
        "FAST"
      );
    });

    const blob = pdf.output("blob");
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");

    return new File([blob], `entry-document-${timestamp}.pdf`, { type: "application/pdf" });
  }

  private pdfOrientationFor(page: ScannedDocumentPage): PdfOrientation {
    return page.width > page.height ? "landscape" : "portrait";
  }

  private fitInsidePage(
    imageWidth: number,
    imageHeight: number,
    pageWidth: number,
    pageHeight: number,
    margin: number
  ): { x: number; y: number; width: number; height: number } {
    const availableWidth = pageWidth - margin * 2;
    const availableHeight = pageHeight - margin * 2;
    const scale = Math.min(availableWidth / imageWidth, availableHeight / imageHeight);
    const width = imageWidth * scale;
    const height = imageHeight * scale;

    return {
      x: (pageWidth - width) / 2,
      y: (pageHeight - height) / 2,
      width,
      height
    };
  }

  private async runDocumentOcr(pages: ScannedDocumentPage[]): Promise<string> {
    const worker = await this.createOcrWorker();

    try {
      const pageOutputs: string[] = [];

      for (const [index, page] of pages.entries()) {
        this.documentProcessingStatus = `Running OCR on page ${index + 1} of ${pages.length}.`;
        this.refreshView();

        const result = await worker.recognize(page.dataUrl);
        const text = result.data.text.trim();

        this.setDocumentPageOcrText(page.id, text);
        pageOutputs.push(`--- Page ${index + 1}: ${page.fileName} ---\n${text}`);
      }

      return pageOutputs.join("\n\n").trim();
    } finally {
      await worker.terminate();
    }
  }

  private async createOcrWorker(): Promise<OcrWorker> {
    const tesseract = (await import("tesseract.js")) as unknown as TesseractModule;
    const createWorker = tesseract.createWorker ?? tesseract.default?.createWorker;

    if (!createWorker) {
      throw new Error("OCR could not start because tesseract.js did not load correctly.");
    }

    return createWorker("eng", undefined, {
      logger: (message) => {
        const progress = message.progress;

        if (typeof progress !== "number") {
          return;
        }

        this.ngZone.run(() => {
          const percent = Math.round(progress * 100);
          const status = message.status ? `${message.status} ` : "";

          this.documentProcessingStatus = `OCR: ${status}${percent}%`;
          this.refreshView();
        });
      }
    });
  }

  private setDocumentPageOcrText(pageId: string, text: string): void {
    this.documentPages = this.documentPages.map((page) =>
      page.id === pageId ? { ...page, ocrText: text } : page
    );
    this.refreshView();
  }

  private setDocumentPdf(file: File): void {
    this.revokeDocumentPdfUrl();
    this.documentPdfFile = file;
    this.documentPdfUrl = URL.createObjectURL(file);
  }

  private resetCompiledDocument(): void {
    this.revokeDocumentPdfUrl();
    this.documentPdfFile = undefined;
    this.documentOcrText = "";
    this.documentProcessingStatus = "";
    this.clearEntrySuggestion();
    this.documentPages = this.documentPages.map((page) => ({
      ...page,
      ocrText: undefined
    }));
  }

  private revokeDocumentPdfUrl(): void {
    if (this.documentPdfUrl) {
      URL.revokeObjectURL(this.documentPdfUrl);
      this.documentPdfUrl = "";
    }
  }

  private clearEntrySuggestion(): void {
    this.entrySuggestion = undefined;
    this.entrySuggestionStatus = "";
    this.entrySuggestionErrorMessage = "";
    this.isSuggestingFromOcr = false;
  }

  private refreshView(): void {
    if (this.isDestroyed) {
      return;
    }

    this.cdr.detectChanges();
  }

  private createPageId(): string {
    const randomId = crypto.randomUUID?.() ?? Math.random().toString(36).slice(2);

    return `${Date.now()}-${randomId}`;
  }


  private async uploadEvidenceFiles(studentId: string): Promise<string[]> {
    if (!this.imageEvidenceFiles.length) {
      return [];
    }

    this.isUploadingEvidence = true;
    this.uploadProgress = {};
    const uploadedAssetIds: string[] = [];

    try {
      const uploadPromises = this.imageEvidenceFiles.map(async (file) => {
        this.uploadProgress[file.name] = 0;

        // 1. Create the evidence asset record on the backend
        const uploadIntent = await this.auth.withAccessToken((token) =>
            firstValueFrom(
                this.api.createEvidenceUpload(token, {
                  studentId,
                  fileName: file.name,
                  mimeType: file.type || 'image/jpeg',
                  description: `Uploaded via journal entry: ${this.title.trim()}`
                })
            )
        );

        const { asset } = uploadIntent.data;

        // 2. Stream the file to the backend GridFS endpoint
        await this.auth.withAccessToken((token) =>
          firstValueFrom(this.api.uploadEvidenceContent(token, asset._id, file))
        );

        // 3. Confirm successful upload back to our server
        await this.auth.withAccessToken((token) =>
            firstValueFrom(this.api.confirmEvidenceUpload(token, asset._id, file.size))
        );

        uploadedAssetIds.push(asset._id);
      });

      // Run parallel uploads
      await Promise.all(uploadPromises);
      return uploadedAssetIds;

    } catch (error) {
      throw new Error(`Evidence upload failed: ${error instanceof Error ? error.message : 'Unknown upload error'}`);
    } finally {
      this.isUploadingEvidence = false;
      this.refreshView();
    }
  }
}
