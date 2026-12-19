import { Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  overview,
  profile,
  updateProfile,
  listClasses,
  listStudents,
  getStudent,
  updateStars,
  updateLevel,
  mapClass,
  mapStudent,
  requireTeacher,
  requireStudentOfTeacher,
  attendanceRates,
  starRatings,
  latestPieces,
  studentStars,
} from './studio.people';
import {
  schedule,
  todayRoster,
  reorderTodayRoster,
  markTodayAttendance,
  pickWorkSession,
  markIsForClassDay,
  isSameLocalDay,
  expandClasses,
  nextClass,
  weekdayToday,
  splitTime,
  parseHeldOn,
  startOfDay,
  studentSessions,
} from './studio.schedule';
import {
  listAssignments,
  createAssignment,
  createAssignments,
  repeatPreviousAssignments,
  deleteAssignment,
  mapAssignment,
  upsertSessionAssignment,
  removeSessionAssignment,
  inferAssignmentCategory,
  lastHomeworkNumber,
  syncEnrollmentCursor,
  openSessionForStudents,
  markPresentIfUnmarked,
  resolveStudentTerms,
  termFromCurrent,
  resolveStudentTerm,
  termLastSessionNumber,
  maybeAdvanceTerm,
  advanceIfCurrentTermComplete,
  requireTaughtCourse,
  resolveTargets,
} from './studio.assignments';
import {
  meetings,
  saveSessionWork,
  confirmSession,
  upsertAttendance,
} from './studio.sessions';
import {
  studentAssignments,
  updateTargetProgress,
  saveScores,
  practiceSeries,
  logPractice,
  pathProgress,
} from './studio.practice';

@Injectable()
export class StudioService {
  constructor(
    readonly prisma: PrismaService,
    @Optional() readonly notifications?: NotificationsService,
  ) {}
  declare overview: typeof overview;
  declare profile: typeof profile;
  declare updateProfile: typeof updateProfile;
  declare listClasses: typeof listClasses;
  declare listStudents: typeof listStudents;
  declare getStudent: typeof getStudent;
  declare updateStars: typeof updateStars;
  declare updateLevel: typeof updateLevel;
  declare mapClass: typeof mapClass;
  declare mapStudent: typeof mapStudent;
  declare requireTeacher: typeof requireTeacher;
  declare requireStudentOfTeacher: typeof requireStudentOfTeacher;
  declare attendanceRates: typeof attendanceRates;
  declare starRatings: typeof starRatings;
  declare latestPieces: typeof latestPieces;
  declare studentStars: typeof studentStars;
  declare schedule: typeof schedule;
  declare todayRoster: typeof todayRoster;
  declare reorderTodayRoster: typeof reorderTodayRoster;
  declare markTodayAttendance: typeof markTodayAttendance;
  declare pickWorkSession: typeof pickWorkSession;
  declare markIsForClassDay: typeof markIsForClassDay;
  declare isSameLocalDay: typeof isSameLocalDay;
  declare expandClasses: typeof expandClasses;
  declare nextClass: typeof nextClass;
  declare weekdayToday: typeof weekdayToday;
  declare splitTime: typeof splitTime;
  declare parseHeldOn: typeof parseHeldOn;
  declare startOfDay: typeof startOfDay;
  declare studentSessions: typeof studentSessions;
  declare listAssignments: typeof listAssignments;
  declare createAssignment: typeof createAssignment;
  declare createAssignments: typeof createAssignments;
  declare repeatPreviousAssignments: typeof repeatPreviousAssignments;
  declare deleteAssignment: typeof deleteAssignment;
  declare mapAssignment: typeof mapAssignment;
  declare upsertSessionAssignment: typeof upsertSessionAssignment;
  declare removeSessionAssignment: typeof removeSessionAssignment;
  declare inferAssignmentCategory: typeof inferAssignmentCategory;
  declare lastHomeworkNumber: typeof lastHomeworkNumber;
  declare syncEnrollmentCursor: typeof syncEnrollmentCursor;
  declare openSessionForStudents: typeof openSessionForStudents;
  declare markPresentIfUnmarked: typeof markPresentIfUnmarked;
  declare resolveStudentTerms: typeof resolveStudentTerms;
  declare termFromCurrent: typeof termFromCurrent;
  declare resolveStudentTerm: typeof resolveStudentTerm;
  declare termLastSessionNumber: typeof termLastSessionNumber;
  declare maybeAdvanceTerm: typeof maybeAdvanceTerm;
  declare advanceIfCurrentTermComplete: typeof advanceIfCurrentTermComplete;
  declare requireTaughtCourse: typeof requireTaughtCourse;
  declare resolveTargets: typeof resolveTargets;
  declare meetings: typeof meetings;
  declare saveSessionWork: typeof saveSessionWork;
  declare confirmSession: typeof confirmSession;
  declare upsertAttendance: typeof upsertAttendance;
  declare studentAssignments: typeof studentAssignments;
  declare updateTargetProgress: typeof updateTargetProgress;
  declare saveScores: typeof saveScores;
  declare practiceSeries: typeof practiceSeries;
  declare logPractice: typeof logPractice;
  declare pathProgress: typeof pathProgress;
}

Object.assign(StudioService.prototype, {
  overview,
  profile,
  updateProfile,
  listClasses,
  listStudents,
  getStudent,
  updateStars,
  updateLevel,
  mapClass,
  mapStudent,
  requireTeacher,
  requireStudentOfTeacher,
  attendanceRates,
  starRatings,
  latestPieces,
  studentStars,
  schedule,
  todayRoster,
  reorderTodayRoster,
  markTodayAttendance,
  pickWorkSession,
  markIsForClassDay,
  isSameLocalDay,
  expandClasses,
  nextClass,
  weekdayToday,
  splitTime,
  parseHeldOn,
  startOfDay,
  studentSessions,
  listAssignments,
  createAssignment,
  createAssignments,
  repeatPreviousAssignments,
  deleteAssignment,
  mapAssignment,
  upsertSessionAssignment,
  removeSessionAssignment,
  inferAssignmentCategory,
  lastHomeworkNumber,
  syncEnrollmentCursor,
  openSessionForStudents,
  markPresentIfUnmarked,
  resolveStudentTerms,
  termFromCurrent,
  resolveStudentTerm,
  termLastSessionNumber,
  maybeAdvanceTerm,
  advanceIfCurrentTermComplete,
  requireTaughtCourse,
  resolveTargets,
  meetings,
  saveSessionWork,
  confirmSession,
  upsertAttendance,
  studentAssignments,
  updateTargetProgress,
  saveScores,
  practiceSeries,
  logPractice,
  pathProgress,
});
