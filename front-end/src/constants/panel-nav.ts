"use client";

import {
  Award,
  BookOpen,
  ClipboardCheck,
  CalendarDays,
  Headset,
  LayoutDashboard,
  Route,
  UserRound,
} from "lucide-react";

import { routes } from "@/lib/routes";

export const panelNavItems = [
  { href: routes.dashboard, labelKey: "home", icon: LayoutDashboard },
  { href: routes.path, labelKey: "path", icon: Route },
  { href: routes.courses, labelKey: "courses", icon: BookOpen },
  { href: routes.exams, labelKey: "exams", icon: ClipboardCheck },
  { href: routes.certificates, labelKey: "certificates", icon: Award },
  { href: routes.calendar, labelKey: "calendar", icon: CalendarDays },
  { href: routes.support, labelKey: "support", icon: Headset },
  { href: routes.profile, labelKey: "profile", icon: UserRound },
] as const;

export const mobileNavItems = [
  { href: routes.dashboard, labelKey: "home", icon: LayoutDashboard },
  { href: routes.path, labelKey: "path", icon: Route },
  { href: routes.courses, labelKey: "courses", icon: BookOpen },
  { href: routes.profile, labelKey: "profile", icon: UserRound },
] as const;
