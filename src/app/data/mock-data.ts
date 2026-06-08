import { ChildProfile, DiaryEntry, DiaryStats, Invoice, Subject, TutorStudent } from "../models";

export const demoStudentId = "student-ellie-2026";

export interface SubjectOption {
  value: Subject;
  label: string;
  keywords: string[];
}

export const subjectOptions: SubjectOption[] = [
  {
    value: "maths",
    label: "Maths",
    keywords: [
      "maths",
      "mathematics",
      "algebra",
      "geometry",
      "fraction",
      "ratio",
      "equation",
      "angle",
      "decimal",
      "percentage",
      "graph",
      "coordinate",
      "area",
      "perimeter",
      "probability"
    ]
  },
  {
    value: "english",
    label: "English",
    keywords: [
      "english",
      "reading",
      "comprehension",
      "spelling",
      "grammar",
      "punctuation",
      "vocabulary",
      "poem",
      "poetry",
      "novel",
      "story",
      "sentence",
      "paragraph"
    ]
  },
  {
    value: "science",
    label: "Science",
    keywords: ["science", "experiment", "scientific enquiry", "lab", "laboratory"]
  },
  {
    value: "physics",
    label: "Physics",
    keywords: [
      "physics",
      "phys",
      "force",
      "forces",
      "motion",
      "energy",
      "electricity",
      "magnetism",
      "waves",
      "light",
      "sound",
      "circuit",
      "voltage",
      "current"
    ]
  },
  {
    value: "chemistry",
    label: "Chemistry",
    keywords: [
      "chemistry",
      "chem",
      "atom",
      "atoms",
      "element",
      "compound",
      "reaction",
      "acid",
      "alkali",
      "molecule",
      "periodic table",
      "bonding"
    ]
  },
  {
    value: "biology",
    label: "Biology",
    keywords: [
      "biology",
      "bio",
      "cell",
      "cells",
      "organism",
      "ecosystem",
      "photosynthesis",
      "plant",
      "plants",
      "human body",
      "digestion",
      "respiration",
      "genetics"
    ]
  },
  {
    value: "computing",
    label: "Computing",
    keywords: [
      "computing",
      "computer science",
      "comp",
      "coding",
      "programming",
      "algorithm",
      "algorithms",
      "python",
      "javascript",
      "scratch",
      "html",
      "css",
      "data",
      "database",
      "network"
    ]
  },
  {
    value: "pe",
    label: "PE",
    keywords: [
      "pe",
      "physical education",
      "exercise",
      "fitness",
      "sport",
      "running",
      "swimming",
      "skating",
      "football",
      "dance",
      "gymnastics"
    ]
  },
  {
    value: "art",
    label: "Art",
    keywords: ["art", "drawing", "painting", "sketch", "colour", "color", "sculpture", "artist", "design", "texture"]
  },
  {
    value: "humanities",
    label: "Humanities",
    keywords: [
      "history",
      "geography",
      "religion",
      "religious",
      "map",
      "river",
      "population",
      "climate",
      "romans",
      "tudors",
      "settlement",
      "migration"
    ]
  },
  {
    value: "life-skills",
    label: "Life skills",
    keywords: [
      "life skills",
      "cooking",
      "recipe",
      "money",
      "budgeting",
      "shopping",
      "safety",
      "wellbeing",
      "hygiene",
      "travel",
      "independent"
    ]
  },
  { value: "other", label: "Other", keywords: [] }
];

export const subjectLabels: Record<Subject, string> = Object.fromEntries(
  subjectOptions.map((subject) => [subject.value, subject.label])
) as Record<Subject, string>;

export const childProfiles: ChildProfile[] = [
  {
    id: demoStudentId,
    name: "Ellie Carter",
    keyStage: "Key Stage 3",
    year: "Year 8",
    canLog: true
  },
  {
    id: "student-jude-2026",
    name: "Jude Carter",
    keyStage: "Key Stage 2",
    year: "Year 5",
    canLog: false
  }
];

export const diaryEntries: DiaryEntry[] = [
  {
    _id: "entry-001",
    studentId: demoStudentId,
    occurredAt: "2026-05-12T09:30:00.000Z",
    durationMinutes: 90,
    subject: "maths",
    title: "Fractions and ratio practice",
    description: "Completed mixed fraction simplification and ratio word problems.",
    location: "Home",
    createdByAccountId: "account-parent-demo",
    createdByRole: "parent",
    evidence: [
      {
        evidenceId: "evidence-001",
        description: "Workbook page with answers",
        includeInGuardianReport: true,
        includeImageInReports: false
      }
    ],
    curriculumTags: [
      {
        keyStage: "KS3",
        subject: "maths",
        topic: "Number: fractions and ratio",
        confidence: 0.82
      }
    ],
    shareWithTutorIds: ["tutor-001"],
    createdAt: "2026-05-12T10:05:00.000Z",
    updatedAt: "2026-05-12T10:05:00.000Z"
  },
  {
    _id: "entry-002",
    studentId: demoStudentId,
    occurredAt: "2026-05-11T14:00:00.000Z",
    durationMinutes: 60,
    subject: "pe",
    title: "Skating edge control",
    description: "One-to-one rink training focused on balance, edge control, and endurance.",
    location: "Ice rink",
    createdByAccountId: "account-child-demo",
    createdByRole: "child",
    evidence: [
      {
        evidenceId: "evidence-002",
        description: "Photo of skating drill; other children blurred before report export",
        includeInGuardianReport: true,
        includeImageInReports: false
      }
    ],
    curriculumTags: [
      {
        keyStage: "KS3",
        subject: "pe",
        topic: "Physical competence and performance",
        confidence: 0.76
      }
    ],
    shareWithTutorIds: [],
    createdAt: "2026-05-11T15:10:00.000Z",
    updatedAt: "2026-05-11T15:10:00.000Z"
  },
  {
    _id: "entry-003",
    studentId: demoStudentId,
    occurredAt: "2026-05-10T11:00:00.000Z",
    durationMinutes: 75,
    subject: "science",
    title: "Plant cell microscopy",
    description: "Prepared onion cell slides and labelled visible cell structures.",
    location: "Tuition centre",
    createdByAccountId: "account-tutor-demo",
    createdByRole: "tutor",
    evidence: [],
    curriculumTags: [
      {
        keyStage: "KS3",
        subject: "science",
        topic: "Cells and organisation",
        confidence: 0.88
      }
    ],
    shareWithTutorIds: ["tutor-001"],
    createdAt: "2026-05-10T12:30:00.000Z",
    updatedAt: "2026-05-10T12:30:00.000Z"
  },
  {
    _id: "entry-004",
    studentId: demoStudentId,
    occurredAt: "2026-05-09T13:15:00.000Z",
    durationMinutes: 120,
    subject: "humanities",
    title: "Local history fieldwork",
    description: "Visited the town museum and wrote notes about industrial history.",
    location: "Museum",
    createdByAccountId: "account-parent-demo",
    createdByRole: "parent",
    evidence: [
      {
        evidenceId: "evidence-004",
        description: "Museum worksheet and notes",
        includeInGuardianReport: true,
        includeImageInReports: true
      }
    ],
    curriculumTags: [
      {
        keyStage: "KS3",
        subject: "history",
        topic: "Local historical study",
        confidence: 0.72
      }
    ],
    shareWithTutorIds: [],
    createdAt: "2026-05-09T16:00:00.000Z",
    updatedAt: "2026-05-09T16:00:00.000Z"
  }
];

export const diaryStats: DiaryStats = buildDiaryStats(demoStudentId, diaryEntries);

export const tutorStudents: TutorStudent[] = [
  {
    id: demoStudentId,
    code: "MLE-ELLIE",
    name: "Ellie Carter",
    parentName: "Sophie Carter",
    keyStage: "Key Stage 3",
    year: "Year 8",
    scopes: ["stats:read", "entries:create", "evidence:create", "reports:tutor"]
  },
  {
    id: "student-harry-2026",
    code: "MLE-HARRY",
    name: "Harry Morgan",
    parentName: "Aisha Morgan",
    keyStage: "Key Stage 3",
    year: "Year 9",
    scopes: ["stats:read", "entries:create", "reports:tutor"]
  },
  {
    id: "student-teddy-2026",
    code: "MLE-TEDDY",
    name: "Teddy Singh",
    parentName: "Priya Singh",
    keyStage: "Key Stage 2",
    year: "Year 5",
    scopes: ["stats:read", "reports:tutor"]
  }
];

export const invoices: Invoice[] = [
  {
    id: "invoice-001",
    invoiceNumber: "MLE-1024",
    studentName: "Ellie Carter",
    tutorName: "Cipher Tuition",
    issueDate: "2026-05-01",
    dueDate: "2026-05-15",
    status: "sent",
    total: 180
  },
  {
    id: "invoice-002",
    invoiceNumber: "MLE-1020",
    studentName: "Harry Morgan",
    tutorName: "Cipher Tuition",
    issueDate: "2026-04-01",
    dueDate: "2026-04-15",
    status: "paid",
    total: 220
  }
];

export function buildDiaryStats(studentId: string, entries: DiaryEntry[]): DiaryStats {
  const studentEntries = entries.filter((entry) => entry.studentId === studentId);
  const subjectTotals = new Map<string, { minutes: number; entries: number }>();
  const externalTutorMinutes = studentEntries
    .filter((entry) => entry.createdByRole === "tutor")
    .reduce((total, entry) => total + entry.durationMinutes, 0);

  for (const entry of studentEntries) {
    const current = subjectTotals.get(entry.subject) ?? { minutes: 0, entries: 0 };
    current.minutes += entry.durationMinutes;
    current.entries += 1;
    subjectTotals.set(entry.subject, current);
  }

  const totalMinutes = studentEntries.reduce((total, entry) => total + entry.durationMinutes, 0);

  return {
    studentId,
    totalMinutes,
    totalHours: roundHours(totalMinutes),
    entryCount: studentEntries.length,
    externalTutorMinutes,
    subjectBreakdown: Array.from(subjectTotals.entries()).map(([subject, total]) => ({
      subject,
      minutes: total.minutes,
      hours: roundHours(total.minutes),
      entries: total.entries
    })),
    generatedAt: new Date().toISOString()
  };
}

export function roundHours(minutes: number): number {
  return Math.round((minutes / 60) * 10) / 10;
}
