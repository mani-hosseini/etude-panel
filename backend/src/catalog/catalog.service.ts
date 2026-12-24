import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  listCourses,
  getCourse,
  listSessions,
  getSession,
  getSessionSlides,
  getRecordingPart,
  getSessionAttachments,
  getSessionExercises,
  findPrimaryCourse,
  findEnrolledCourse,
  findCourseForSession,
  findSession,
  enrollmentClassDays,
  sessionHasPublishedContent,
  pickTerm,
  resolveCourseTerm,
  assertSessionVisible,
  mapSession,
} from './catalog.courses';
import {
  getSchedule,
  getDashboard,
  buildScheduleWindow,
  buildFullScheduleFromSessions,
  nextSessionTimesByCourse,
  mapCourseWithProgress,
  lastHomeworkNumber,
  lastHomeworkByCourse,
  sessionAttendanceForStudent,
  sessionHomeworkForStudent,
  studentStars,
  studentAttendanceRate,
} from './catalog.dashboard';
import {
  getProfile,
  updateProfile,
  getCertificate,
  setAvatarUrl,
  downloadCertificate,
  updateSessionProgress,
  getSessionProgress,
} from './catalog.profile';

@Injectable()
export class CatalogService {
  constructor(readonly prisma: PrismaService) {}
  declare listCourses: typeof listCourses;
  declare getCourse: typeof getCourse;
  declare listSessions: typeof listSessions;
  declare getSession: typeof getSession;
  declare getSessionSlides: typeof getSessionSlides;
  declare getRecordingPart: typeof getRecordingPart;
  declare getSessionAttachments: typeof getSessionAttachments;
  declare getSessionExercises: typeof getSessionExercises;
  declare findPrimaryCourse: typeof findPrimaryCourse;
  declare findEnrolledCourse: typeof findEnrolledCourse;
  declare findCourseForSession: typeof findCourseForSession;
  declare findSession: typeof findSession;
  declare enrollmentClassDays: typeof enrollmentClassDays;
  declare sessionHasPublishedContent: typeof sessionHasPublishedContent;
  declare pickTerm: typeof pickTerm;
  declare resolveCourseTerm: typeof resolveCourseTerm;
  declare assertSessionVisible: typeof assertSessionVisible;
  declare mapSession: typeof mapSession;
  declare getSchedule: typeof getSchedule;
  declare getDashboard: typeof getDashboard;
  declare buildScheduleWindow: typeof buildScheduleWindow;
  declare buildFullScheduleFromSessions: typeof buildFullScheduleFromSessions;
  declare nextSessionTimesByCourse: typeof nextSessionTimesByCourse;
  declare mapCourseWithProgress: typeof mapCourseWithProgress;
  declare lastHomeworkNumber: typeof lastHomeworkNumber;
  declare lastHomeworkByCourse: typeof lastHomeworkByCourse;
  declare sessionAttendanceForStudent: typeof sessionAttendanceForStudent;
  declare sessionHomeworkForStudent: typeof sessionHomeworkForStudent;
  declare studentStars: typeof studentStars;
  declare studentAttendanceRate: typeof studentAttendanceRate;
  declare getProfile: typeof getProfile;
  declare updateProfile: typeof updateProfile;
  declare getCertificate: typeof getCertificate;
  declare setAvatarUrl: typeof setAvatarUrl;
  declare downloadCertificate: typeof downloadCertificate;
  declare updateSessionProgress: typeof updateSessionProgress;
  declare getSessionProgress: typeof getSessionProgress;
}

Object.assign(CatalogService.prototype, {
  listCourses,
  getCourse,
  listSessions,
  getSession,
  getSessionSlides,
  getRecordingPart,
  getSessionAttachments,
  getSessionExercises,
  findPrimaryCourse,
  findEnrolledCourse,
  findCourseForSession,
  findSession,
  enrollmentClassDays,
  sessionHasPublishedContent,
  pickTerm,
  resolveCourseTerm,
  assertSessionVisible,
  mapSession,
  getSchedule,
  getDashboard,
  buildScheduleWindow,
  buildFullScheduleFromSessions,
  nextSessionTimesByCourse,
  mapCourseWithProgress,
  lastHomeworkNumber,
  lastHomeworkByCourse,
  sessionAttendanceForStudent,
  sessionHomeworkForStudent,
  studentStars,
  studentAttendanceRate,
  getProfile,
  updateProfile,
  getCertificate,
  setAvatarUrl,
  downloadCertificate,
  updateSessionProgress,
  getSessionProgress,
});
