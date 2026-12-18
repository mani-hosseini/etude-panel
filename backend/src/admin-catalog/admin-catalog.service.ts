import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UploadsService } from '../uploads/uploads.service';
import {
  listCourses,
  getCourse,
  createCourse,
  updateCourse,
  deleteCourse,
  listSessions,
  createSession,
  updateSession,
  deleteSession,
  syncSessionsTotal,
  syncScheduleFromSessions,
  requireTeacher,
  ensureCourse,
  ensureSession,
  resolveCourseDays,
  syncEnrollmentDays,
  mapCourse,
  mapSession,
} from './admin-catalog.courses';
import {
  listSlides,
  createSlide,
  updateSlide,
  deleteSlide,
  reorderSlides,
  listAttachments,
  createAttachment,
  updateAttachment,
  deleteAttachment,
  reorderAttachments,
  listExercises,
  createExercise,
  updateExercise,
  deleteExercise,
  reorderExercises,
  listSchedule,
  createSchedule,
  updateSchedule,
  deleteSchedule,
  listTips,
  createTip,
  updateTip,
  deleteTip,
  ensureSlide,
  ensureAttachment,
  ensureExercise,
  mapAttachment,
  mapExercise,
  mapSlide,
  mapLesson,
} from './admin-catalog.content';

@Injectable()
export class AdminCatalogService {
  constructor(
    readonly prisma: PrismaService,
    readonly uploads: UploadsService,
  ) {}
  declare listCourses: typeof listCourses;
  declare getCourse: typeof getCourse;
  declare createCourse: typeof createCourse;
  declare updateCourse: typeof updateCourse;
  declare deleteCourse: typeof deleteCourse;
  declare listSessions: typeof listSessions;
  declare createSession: typeof createSession;
  declare updateSession: typeof updateSession;
  declare deleteSession: typeof deleteSession;
  declare syncSessionsTotal: typeof syncSessionsTotal;
  declare syncScheduleFromSessions: typeof syncScheduleFromSessions;
  declare requireTeacher: typeof requireTeacher;
  declare ensureCourse: typeof ensureCourse;
  declare ensureSession: typeof ensureSession;
  declare resolveCourseDays: typeof resolveCourseDays;
  declare syncEnrollmentDays: typeof syncEnrollmentDays;
  declare mapCourse: typeof mapCourse;
  declare mapSession: typeof mapSession;
  declare listSlides: typeof listSlides;
  declare createSlide: typeof createSlide;
  declare updateSlide: typeof updateSlide;
  declare deleteSlide: typeof deleteSlide;
  declare reorderSlides: typeof reorderSlides;
  declare listAttachments: typeof listAttachments;
  declare createAttachment: typeof createAttachment;
  declare updateAttachment: typeof updateAttachment;
  declare deleteAttachment: typeof deleteAttachment;
  declare reorderAttachments: typeof reorderAttachments;
  declare listExercises: typeof listExercises;
  declare createExercise: typeof createExercise;
  declare updateExercise: typeof updateExercise;
  declare deleteExercise: typeof deleteExercise;
  declare reorderExercises: typeof reorderExercises;
  declare listSchedule: typeof listSchedule;
  declare createSchedule: typeof createSchedule;
  declare updateSchedule: typeof updateSchedule;
  declare deleteSchedule: typeof deleteSchedule;
  declare listTips: typeof listTips;
  declare createTip: typeof createTip;
  declare updateTip: typeof updateTip;
  declare deleteTip: typeof deleteTip;
  declare ensureSlide: typeof ensureSlide;
  declare ensureAttachment: typeof ensureAttachment;
  declare ensureExercise: typeof ensureExercise;
  declare mapAttachment: typeof mapAttachment;
  declare mapExercise: typeof mapExercise;
  declare mapSlide: typeof mapSlide;
  declare mapLesson: typeof mapLesson;
}

Object.assign(AdminCatalogService.prototype, {
  listCourses,
  getCourse,
  createCourse,
  updateCourse,
  deleteCourse,
  listSessions,
  createSession,
  updateSession,
  deleteSession,
  syncSessionsTotal,
  syncScheduleFromSessions,
  requireTeacher,
  ensureCourse,
  ensureSession,
  resolveCourseDays,
  syncEnrollmentDays,
  mapCourse,
  mapSession,
  listSlides,
  createSlide,
  updateSlide,
  deleteSlide,
  reorderSlides,
  listAttachments,
  createAttachment,
  updateAttachment,
  deleteAttachment,
  reorderAttachments,
  listExercises,
  createExercise,
  updateExercise,
  deleteExercise,
  reorderExercises,
  listSchedule,
  createSchedule,
  updateSchedule,
  deleteSchedule,
  listTips,
  createTip,
  updateTip,
  deleteTip,
  ensureSlide,
  ensureAttachment,
  ensureExercise,
  mapAttachment,
  mapExercise,
  mapSlide,
  mapLesson,
});
