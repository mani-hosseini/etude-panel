import {
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  UserRound,
  Users,
} from "lucide-react";

import { teacherRoutes } from "@/lib/routes";

export const teacherNavItems = [
  { href: teacherRoutes.root, labelKey: "home", icon: LayoutDashboard },
  { href: teacherRoutes.class, labelKey: "classToday", icon: ClipboardList },
  { href: teacherRoutes.students, labelKey: "students", icon: Users },
  { href: teacherRoutes.schedule, labelKey: "schedule", icon: CalendarDays },
  { href: teacherRoutes.calendar, labelKey: "calendar", icon: CalendarDays },
] as const;

export const teacherProfileNav = {
  href: teacherRoutes.profile,
  labelKey: "profile",
  icon: UserRound,
} as const;

export const teacherSidebarItems = [...teacherNavItems, teacherProfileNav];
