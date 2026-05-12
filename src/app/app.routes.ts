import { Routes } from "@angular/router";

import { authGuard } from "./guards/auth.guard";

export const routes: Routes = [
  {
    path: "login",
    loadComponent: () => import("./pages/login/login.page").then((m) => m.LoginPage)
  },
  {
    path: "signup",
    loadComponent: () => import("./pages/signup/signup.page").then((m) => m.SignupPage)
  },
  {
    path: "app",
    canActivate: [authGuard],
    loadComponent: () => import("./pages/tabs/tabs.page").then((m) => m.TabsPage),
    children: [
      {
        path: "home",
        loadComponent: () =>
          import("./pages/parent-home/parent-home.page").then((m) => m.ParentHomePage)
      },
      {
        path: "tutor",
        loadComponent: () =>
          import("./pages/tutor-home/tutor-home.page").then((m) => m.TutorHomePage)
      },
      {
        path: "diary",
        loadComponent: () => import("./pages/diary/diary.page").then((m) => m.DiaryPage)
      },
      {
        path: "diary/:entryId",
        loadComponent: () => import("./pages/diary/diary.page").then((m) => m.DiaryPage)
      },
      {
        path: "add",
        loadComponent: () =>
          import("./pages/add-entry/add-entry.page").then((m) => m.AddEntryPage)
      },
      {
        path: "stats",
        loadComponent: () => import("./pages/stats/stats.page").then((m) => m.StatsPage)
      },
      {
        path: "reports",
        loadComponent: () => import("./pages/reports/reports.page").then((m) => m.ReportsPage)
      },
      {
        path: "invoices",
        loadComponent: () =>
          import("./pages/invoices/invoices.page").then((m) => m.InvoicesPage)
      },
      {
        path: "settings",
        loadComponent: () =>
          import("./pages/settings/settings.page").then((m) => m.SettingsPage)
      },
      {
        path: "",
        pathMatch: "full",
        redirectTo: "home"
      }
    ]
  },
  {
    path: "",
    pathMatch: "full",
    redirectTo: "app"
  },
  {
    path: "**",
    redirectTo: "app"
  }
];

