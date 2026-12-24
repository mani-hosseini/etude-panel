import { randomUUID } from 'node:crypto';
import { recordingFormat } from './attachment-upload';
import { encodeRecording } from './recording';
import { RECORDING_MIME, recordingPrefix } from '../uploads/recording-key';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CourseStatus,
  LessonStatus,
  LessonType,
  Prisma,
  Role,
  SessionStatus,
  SlideKind,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UploadsService } from '../uploads/uploads.service';
import { sanitizeUploadOriginalName } from '../uploads/original-filename';
import {
  formatTimeRange,
  normalizeClock,
} from '../common/utils/session-time';
import { joinDays, normalizeDays } from '../common/utils/weekdays';
import {
  courseIdentityWhere,
  isEnglishSlug,
  uniqueSlug,
} from '../common/utils/slug';
import {
  buildPaginationMeta,
} from '../common/dto/pagination-query.dto';
import {
  AdminListCoursesQueryDto,
  CreateSessionDto,
  CreateSlideDto,
  ReorderAttachmentsDto,
  ReorderExercisesDto,
  ReorderSlidesDto,
  UpdateAttachmentDto,
  UpdateExerciseDto,
  UpsertCourseDto,
  UpsertPracticeTipDto,
  UpsertScheduleDto,
  UpsertSessionDto,
  UpsertSlideDto,
} from './dto/admin-catalog.dto';
import type { AdminCatalogService } from './admin-catalog.service';

function isVarcharOverflow(error: unknown) {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === 'P2000' || error.code === 'P2020')
  ) {
    return true;
  }
  const message = error instanceof Error ? error.message : String(error);
  return /too long|value too long|varchar/i.test(message);
}



export async function listSlides(this: AdminCatalogService, sessionId: string) {
    await this.ensureSession(sessionId);
    const slides = await this.prisma.slide.findMany({
      where: { sessionId },
      orderBy: { sortOrder: 'asc' },
    });
    return { slides: slides.map((s) => this.mapSlide(s)) };
  }


export async function createSlide(this: AdminCatalogService, sessionId: string, dto: CreateSlideDto) {
    await this.ensureSession(sessionId);
    const maxOrder = await this.prisma.slide.aggregate({
      where: { sessionId },
      _max: { sortOrder: true },
    });
    const sortOrder = dto.sortOrder ?? (maxOrder._max.sortOrder ?? 0) + 1;
    const sourceId =
      dto.sourceId?.trim() || `slide-${Date.now().toString(36)}-${sortOrder}`;

    try {
      const kind = dto.kind ?? SlideKind.LESSON;
      const isVisual = kind === SlideKind.VISUAL;
      const slide = await this.prisma.slide.create({
        data: {
          sessionId,
          sourceId,
          sortOrder,
          chapter: dto.chapter,
          title: dto.title,
          goal: dto.goal ?? '',
          body: dto.body,
          bullets: dto.bullets ?? [],
          terms: (dto.terms ?? []) as unknown as Prisma.InputJsonValue,
          mistakes: dto.mistakes ?? [],
          imageHint: isVisual ? dto.imageHint || null : null,
          imageId: isVisual ? dto.imageId || null : null,
          funFact: dto.funFact,
          kind,
        },
      });
      return this.mapSlide(slide);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('شناسه اسلاید در این جلسه تکراری است.');
      }
      throw error;
    }
  }


export async function updateSlide(this: AdminCatalogService, id: string, dto: UpsertSlideDto) {
    await this.ensureSlide(id);
    const nextKind = dto.kind;
    const clearImage =
      nextKind !== undefined && nextKind !== SlideKind.VISUAL;
    const slide = await this.prisma.slide.update({
      where: { id },
      data: {
        ...(dto.sourceId !== undefined ? { sourceId: dto.sourceId } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        ...(dto.chapter !== undefined ? { chapter: dto.chapter } : {}),
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.goal !== undefined ? { goal: dto.goal } : {}),
        ...(dto.body !== undefined ? { body: dto.body } : {}),
        ...(dto.bullets !== undefined ? { bullets: dto.bullets } : {}),
        ...(dto.terms !== undefined
          ? { terms: dto.terms as unknown as Prisma.InputJsonValue }
          : {}),
        ...(dto.mistakes !== undefined ? { mistakes: dto.mistakes } : {}),
        ...(clearImage
          ? { imageHint: null, imageId: null }
          : {
              ...(dto.imageHint !== undefined
                ? { imageHint: dto.imageHint || null }
                : {}),
              ...(dto.imageId !== undefined
                ? { imageId: dto.imageId || null }
                : {}),
            }),
        ...(dto.funFact !== undefined ? { funFact: dto.funFact } : {}),
        ...(dto.kind !== undefined ? { kind: dto.kind } : {}),
      },
    });
    return this.mapSlide(slide);
  }


export async function deleteSlide(this: AdminCatalogService, id: string) {
    await this.ensureSlide(id);
    await this.prisma.slide.delete({ where: { id } });
    return { deleted: true };
  }


export async function reorderSlides(this: AdminCatalogService, sessionId: string, dto: ReorderSlidesDto) {
    await this.ensureSession(sessionId);
    await this.prisma.$transaction(
      dto.slideIds.map((slideId, index) =>
        this.prisma.slide.updateMany({
          where: { id: slideId, sessionId },
          data: { sortOrder: index + 1 },
        }),
      ),
    );
    return this.listSlides(sessionId);
  }


export async function listAttachments(this: AdminCatalogService, sessionId: string) {
    await this.ensureSession(sessionId);
    const attachments = await this.prisma.sessionAttachment.findMany({
      where: { sessionId },
      orderBy: { sortOrder: 'asc' },
    });
    return { attachments: attachments.map((a) => this.mapAttachment(a)) };
  }


// Concurrent uploads may finish encoding together. Allocate order inside the insert transaction.
async function nextAttachmentOrder(tx: Prisma.TransactionClient, sessionId: string) {
  await tx.$queryRaw`SELECT id FROM "CourseSession" WHERE id = ${sessionId}::uuid FOR UPDATE`;
  const result = await tx.sessionAttachment.aggregate({
    where: { sessionId },
    _max: { sortOrder: true },
  });
  return (result._max.sortOrder ?? 0) + 1;
}

export async function createAttachment(this: AdminCatalogService, 
    sessionId: string,
    file: Express.Multer.File,
    caption?: string,
    originalName?: string,
  ) {
    const session = await this.ensureSession(sessionId);
    const format = recordingFormat(file);
    if (format) {
      const parts = await encodeRecording(file.buffer, format);
      const id = randomUUID();
      const path = recordingPrefix(session.courseId, session.id) + id + '/' + (parts.length - 1) + '/';
      const attachment = await this.prisma.$transaction(async (tx) => {
        const row = await tx.sessionAttachment.create({
          data: {
            id, sessionId, path, mimeType: RECORDING_MIME,
            filename: sanitizeUploadOriginalName(originalName || file.originalname, `ضبط جلسه.${format}`),
            size: parts.reduce((sum, part) => sum + part.length, 0),
            caption: caption?.trim() || null,
            sortOrder: await nextAttachmentOrder(tx, session.id),
          },
        });
        for (let i = 0; i < parts.length; i += 16) {
          await tx.storedFile.createMany({
            data: parts.slice(i, i + 16).map((part, index) => ({
              key: path + (i + index), mimeType: RECORDING_MIME,
              size: part.length, data: new Uint8Array(part),
            })),
          });
        }
        return row;
      }, { timeout: 30000 });
      return this.mapAttachment(attachment);
    }
    if (file.buffer.toString('ascii', 4, 8) === 'ftyp' || file.buffer.toString('ascii', 0, 3) === 'ID3') {
      throw new BadRequestException('ضبط را با پسوند MP3، MP4 یا M4A ارسال کنید.');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException('حداکثر حجم تصویر ۱۰ مگابایت است.');
    }
    const stored = await this.uploads.save('attachments', file);
    try {
      const attachment = await this.prisma.$transaction(async (tx) => tx.sessionAttachment.create({
        data: {
          sessionId,
          path: stored.path,
          filename: sanitizeUploadOriginalName(
            originalName || file.originalname,
            stored.filename.endsWith('.pdf') ? 'پیوست.pdf' : 'پیوست.jpg',
          ),
          mimeType: stored.mimeType,
          size: stored.size,
          caption: caption?.trim() || null,
          sortOrder: await nextAttachmentOrder(tx, session.id),
        },
      }));
      return this.mapAttachment(attachment);
    } catch (error) {
      await this.uploads.remove(stored.path);
      throw error;
    }
  }


export async function updateAttachment(this: AdminCatalogService, id: string, dto: UpdateAttachmentDto) {
    await this.ensureAttachment(id);
    const attachment = await this.prisma.sessionAttachment.update({
      where: { id },
      data: {
        ...(dto.caption !== undefined
          ? { caption: dto.caption.trim() || null }
          : {}),
      },
    });
    return this.mapAttachment(attachment);
  }


export async function deleteAttachment(this: AdminCatalogService, id: string) {
    const existing = await this.ensureAttachment(id);
    if (existing.mimeType === RECORDING_MIME && existing.path.startsWith('recordings/')) {
      await this.prisma.$transaction([
        this.prisma.sessionAttachment.delete({ where: { id } }),
        this.prisma.storedFile.deleteMany({ where: { key: { startsWith: existing.path } } }),
      ]);
      return { deleted: true };
    }
    await this.prisma.sessionAttachment.delete({ where: { id } });
    await this.uploads.remove(existing.path);
    return { deleted: true };
  }


export async function reorderAttachments(this: AdminCatalogService, sessionId: string, dto: ReorderAttachmentsDto) {
    await this.ensureSession(sessionId);
    await this.prisma.$transaction(
      dto.attachmentIds.map((attachmentId, index) =>
        this.prisma.sessionAttachment.updateMany({
          where: { id: attachmentId, sessionId },
          data: { sortOrder: index + 1 },
        }),
      ),
    );
    return this.listAttachments(sessionId);
  }


export async function listExercises(this: AdminCatalogService, sessionId: string) {
    await this.ensureSession(sessionId);
    const exercises = await this.prisma.sessionExercise.findMany({
      where: { sessionId },
      orderBy: { sortOrder: 'asc' },
    });
    return { exercises: exercises.map((item) => this.mapExercise(item)) };
  }


export async function createExercise(this: AdminCatalogService, 
    sessionId: string,
    file: Express.Multer.File,
    caption?: string,
    originalName?: string,
  ) {
    await this.ensureSession(sessionId);
    const maxOrder = await this.prisma.sessionExercise.aggregate({
      where: { sessionId },
      _max: { sortOrder: true },
    });
    const stored = await this.uploads.savePublicMedia('exercises', file);
    try {
      const exercise = await this.prisma.sessionExercise.create({
        data: {
          sessionId,
          path: stored.path,
          filename: sanitizeUploadOriginalName(
            originalName || file.originalname,
            stored.filename.endsWith('.pdf') ? 'تمرین.pdf' : 'تمرین.jpg',
          ),
          mimeType: stored.mimeType,
          size: stored.size,
          caption: caption?.trim() || null,
          sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
        },
      });
      return this.mapExercise(exercise);
    } catch (error) {
      await this.uploads.remove(stored.path);
      throw error;
    }
  }


export async function updateExercise(this: AdminCatalogService, id: string, dto: UpdateExerciseDto) {
    await this.ensureExercise(id);
    const exercise = await this.prisma.sessionExercise.update({
      where: { id },
      data: {
        ...(dto.caption !== undefined
          ? { caption: dto.caption.trim() || null }
          : {}),
      },
    });
    return this.mapExercise(exercise);
  }


export async function deleteExercise(this: AdminCatalogService, id: string) {
    const existing = await this.ensureExercise(id);
    await this.prisma.sessionExercise.delete({ where: { id } });
    await this.uploads.remove(existing.path);
    return { deleted: true };
  }


export async function reorderExercises(this: AdminCatalogService, sessionId: string, dto: ReorderExercisesDto) {
    await this.ensureSession(sessionId);
    await this.prisma.$transaction(
      dto.exerciseIds.map((exerciseId, index) =>
        this.prisma.sessionExercise.updateMany({
          where: { id: exerciseId, sessionId },
          data: { sortOrder: index + 1 },
        }),
      ),
    );
    return this.listExercises(sessionId);
  }


export async function listSchedule(this: AdminCatalogService, courseId: string) {
    await this.ensureCourse(courseId);
    const lessons = await this.prisma.scheduleLesson.findMany({
      where: { courseId },
      orderBy: { sortOrder: 'asc' },
    });
    return { lessons: lessons.map((l) => this.mapLesson(l)) };
  }


export async function createSchedule(this: AdminCatalogService, courseId: string, dto: UpsertScheduleDto) {
    await this.ensureCourse(courseId);
    const maxOrder = await this.prisma.scheduleLesson.aggregate({
      where: { courseId },
      _max: { sortOrder: true },
    });
    const lesson = await this.prisma.scheduleLesson.create({
      data: {
        courseId,
        sessionId: dto.sessionId ?? null,
        title: dto.title,
        teacher: dto.teacher,
        day: dto.day,
        dateLabel: dto.dateLabel,
        time: dto.time,
        room: dto.room,
        type: dto.type ?? LessonType.THEORY,
        duration: dto.duration,
        note: dto.note,
        status: dto.status ?? LessonStatus.PLANNED,
        sortOrder: dto.sortOrder ?? (maxOrder._max.sortOrder ?? 0) + 1,
      },
    });
    return this.mapLesson(lesson);
  }


export async function updateSchedule(this: AdminCatalogService, id: string, dto: UpsertScheduleDto) {
    const existing = await this.prisma.scheduleLesson.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('آیتم برنامه یافت نشد.');
    const lesson = await this.prisma.scheduleLesson.update({
      where: { id },
      data: {
        ...(dto.sessionId !== undefined ? { sessionId: dto.sessionId } : {}),
        title: dto.title,
        teacher: dto.teacher,
        day: dto.day,
        dateLabel: dto.dateLabel,
        time: dto.time,
        room: dto.room,
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        duration: dto.duration,
        ...(dto.note !== undefined ? { note: dto.note } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
    return this.mapLesson(lesson);
  }


export async function deleteSchedule(this: AdminCatalogService, id: string) {
    const existing = await this.prisma.scheduleLesson.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('آیتم برنامه یافت نشد.');
    await this.prisma.scheduleLesson.delete({ where: { id } });
    return { deleted: true };
  }


export async function listTips(this: AdminCatalogService, courseId: string) {
    await this.ensureCourse(courseId);
    const tips = await this.prisma.practiceTip.findMany({
      where: { courseId },
      orderBy: { sortOrder: 'asc' },
    });
    return {
      tips: tips.map((t) => ({
        id: t.id,
        text: t.text,
        sortOrder: t.sortOrder,
      })),
    };
  }


export async function createTip(this: AdminCatalogService, courseId: string, dto: UpsertPracticeTipDto) {
    await this.ensureCourse(courseId);
    const maxOrder = await this.prisma.practiceTip.aggregate({
      where: { courseId },
      _max: { sortOrder: true },
    });
    const tip = await this.prisma.practiceTip.create({
      data: {
        courseId,
        text: dto.text,
        sortOrder: dto.sortOrder ?? (maxOrder._max.sortOrder ?? 0) + 1,
      },
    });
    return { id: tip.id, text: tip.text, sortOrder: tip.sortOrder };
  }


export async function updateTip(this: AdminCatalogService, id: string, dto: UpsertPracticeTipDto) {
    const existing = await this.prisma.practiceTip.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('نکته تمرین یافت نشد.');
    const tip = await this.prisma.practiceTip.update({
      where: { id },
      data: {
        text: dto.text,
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
    return { id: tip.id, text: tip.text, sortOrder: tip.sortOrder };
  }


export async function deleteTip(this: AdminCatalogService, id: string) {
    const existing = await this.prisma.practiceTip.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('نکته تمرین یافت نشد.');
    await this.prisma.practiceTip.delete({ where: { id } });
    return { deleted: true };
  }


export async function ensureSlide(this: AdminCatalogService, id: string) {
    const slide = await this.prisma.slide.findUnique({ where: { id } });
    if (!slide) throw new NotFoundException('اسلاید یافت نشد.');
    return slide;
  }


export async function ensureAttachment(this: AdminCatalogService, id: string) {
    const attachment = await this.prisma.sessionAttachment.findUnique({
      where: { id },
    });
    if (!attachment) throw new NotFoundException('فایل پیوست یافت نشد.');
    return attachment;
  }


export async function ensureExercise(this: AdminCatalogService, id: string) {
    const exercise = await this.prisma.sessionExercise.findUnique({
      where: { id },
    });
    if (!exercise) throw new NotFoundException('تمرین یافت نشد.');
    return exercise;
  }


export function mapAttachment(this: AdminCatalogService, attachment: {
    id: string;
    sessionId: string;
    path: string;
    filename: string;
    mimeType: string;
    size: number;
    caption: string | null;
    sortOrder: number;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: attachment.id,
      sessionId: attachment.sessionId,
      path: attachment.mimeType === RECORDING_MIME ? '' : attachment.path,
      filename: attachment.filename,
      mimeType: attachment.mimeType,
      size: attachment.size,
      caption: attachment.caption,
      sortOrder: attachment.sortOrder,
      createdAt: attachment.createdAt,
      updatedAt: attachment.updatedAt,
    };
  }


export function mapExercise(this: AdminCatalogService, exercise: {
    id: string;
    sessionId: string;
    path: string;
    filename: string;
    mimeType: string;
    size: number;
    caption: string | null;
    sortOrder: number;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return this.mapAttachment(exercise);
  }


export function mapSlide(this: AdminCatalogService, slide: {
    id: string;
    sessionId: string;
    sourceId: string;
    sortOrder: number;
    chapter: string;
    title: string;
    goal: string;
    body: string;
    bullets: string[];
    terms: Prisma.JsonValue;
    mistakes: string[];
    imageHint: string | null;
    imageId: string | null;
    funFact: string | null;
    kind: SlideKind;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: slide.id,
      sessionId: slide.sessionId,
      sourceId: slide.sourceId,
      sortOrder: slide.sortOrder,
      chapter: slide.chapter,
      title: slide.title,
      goal: slide.goal,
      body: slide.body,
      bullets: slide.bullets,
      terms: slide.terms,
      mistakes: slide.mistakes,
      imageHint: slide.imageHint,
      imageId: slide.imageId,
      funFact: slide.funFact,
      kind: slide.kind,
      createdAt: slide.createdAt,
      updatedAt: slide.updatedAt,
    };
  }


export function mapLesson(this: AdminCatalogService, lesson: {
    id: string;
    courseId: string;
    sessionId: string | null;
    title: string;
    teacher: string;
    day: string;
    dateLabel: string;
    time: string;
    room: string;
    type: LessonType;
    duration: string;
    note: string | null;
    status: LessonStatus;
    sortOrder: number;
  }) {
    return {
      id: lesson.id,
      courseId: lesson.courseId,
      sessionId: lesson.sessionId,
      title: lesson.title,
      teacher: lesson.teacher,
      day: lesson.day,
      dateLabel: lesson.dateLabel,
      time: lesson.time,
      room: lesson.room,
      type: lesson.type,
      duration: lesson.duration,
      note: lesson.note,
      status: lesson.status,
      sortOrder: lesson.sortOrder,
    };
  }
