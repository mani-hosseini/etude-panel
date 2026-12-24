import { recordingFormat } from '../admin-catalog/attachment-upload';
import { NotFoundException } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { encodeRecording } from '../admin-catalog/recording';
import { UploadsService } from '../uploads/uploads.service';

describe('private session recordings', () => {
  const path = 'recordings/course/session/attachment/2/';
  const read = jest.fn();
  const attachment = jest.fn();
  const catalog = new CatalogService({
    sessionAttachment: { findFirst: attachment },
    storedFile: { findUnique: read },
  } as never);
  const play = () =>
    catalog.getRecordingPart('student', 'session', 'attachment', 1, 2);

  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(catalog, {
      findCourseForSession: jest
        .fn()
        .mockResolvedValue({ id: 'course', isActive: true }),
      findSession: jest.fn().mockResolvedValue({ id: 'session' }),
      resolveCourseTerm: jest.fn().mockResolvedValue(2),
      sessionAttendanceForStudent: jest
        .fn()
        .mockResolvedValue(new Map([['session', { status: 'PRESENT' }]])),
    });
    attachment.mockResolvedValue({ path });
    read.mockResolvedValue({ data: new Uint8Array([1, 2]) });
  });

  it('only serves an inline audio part for the requested session and term', async () => {
    const file = await play();
    expect(catalog.sessionAttendanceForStudent).toHaveBeenCalledWith(
      'student',
      ['session'],
      2,
    );
    expect(attachment).toHaveBeenCalledWith({
      where: { id: 'attachment', sessionId: 'session', mimeType: 'audio/mp4' },
      select: { path: true },
    });
    expect(read).toHaveBeenCalledWith({
      where: { key: path + '1' },
      select: { data: true },
    });
    expect(file.getHeaders()).toMatchObject({
      type: 'audio/mp4',
      disposition: 'inline',
    });
  });

  it.each(['ABSENT', undefined])(
    'denies practical sessions with attendance %s',
    async (status) => {
      Object.assign(catalog, {
        sessionAttendanceForStudent: async () =>
          new Map([['session', { status }]]),
      });
      await expect(play()).rejects.toThrow(NotFoundException);
      expect(read).not.toHaveBeenCalled();
    },
  );

  it('rejects a mismatched storage prefix before reading bytes', async () => {
    attachment.mockResolvedValue({
      path: 'recordings/other/session/attachment/2/',
    });
    await expect(play()).rejects.toThrow(NotFoundException);
    expect(read).not.toHaveBeenCalled();
  });

  it('never exposes a recording via the public uploads resolver', async () => {
    const uploads = new UploadsService({} as never, {} as never);
    await expect(uploads.resolve(path + '1')).resolves.toBeNull();
  });

  it('rejects renamed non-MP4 input', async () => {
    await expect(encodeRecording(Buffer.from('invalid'))).rejects.toMatchObject(
      { status: 400 },
    );
  });
});

describe('MP3 attachments', () => {
  it.each([
    'audio/mpeg',
    'audio/mp3',
    'audio/x-mp3',
    'application/octet-stream',
  ])('accepts MP3 uploads with %s', (mimetype) => {
    expect(recordingFormat({ originalname: 'take.MP3', mimetype })).toBe('mp3');
  });

  it('rejects mismatched extensions and media types', () => {
    expect(
      recordingFormat({ originalname: 'take.mp4', mimetype: 'audio/mpeg' }),
    ).toBeNull();
    expect(
      recordingFormat({ originalname: 'take.mp3', mimetype: 'image/png' }),
    ).toBeNull();
  });
});
