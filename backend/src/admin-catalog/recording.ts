import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

// 375 AAC frames at 48 kHz per segment. Keep timestamps for seeking.
export async function encodeRecording(
  input: Buffer,
  format: 'mp3' | 'mp4' = 'mp4',
) {
  if (format === 'mp4' && input.toString('ascii', 4, 8) !== 'ftyp') {
    throw new BadRequestException('ساختار فایل MP4 معتبر نیست.');
  }
  const filename = 'input.' + format;
  const cwd = await mkdtemp(join(tmpdir(), 'etude-recording-'));
  try {
    await writeFile(join(cwd, filename), input);
    try {
      await run(
        'ffmpeg',
        [
          '-nostdin',
          '-v',
          'error',
          '-xerror',
          '-protocol_whitelist',
          'file',
          '-f',
          ...(format === 'mp3' ? ['mp3'] : ['mov', '-enable_drefs', '0']),
          '-i',
          filename,
          '-map',
          '0:a:0',
          '-map_metadata',
          '-1',
          '-vn',
          '-t',
          '1801',
          '-af',
          'asetpts=N/SR/TB',
          '-c:a',
          'aac',
          '-ar',
          '48000',
          '-ac',
          '2',
          '-b:a',
          '128k',
          '-f',
          'dash',
          '-seg_duration',
          '8',
          '-init_seg_name',
          '0.mp4',
          '-media_seg_name',
          '$Number$.m4s',
          'manifest.mpd',
        ],
        { cwd, timeout: 120000, killSignal: 'SIGKILL' },
      );
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new ServiceUnavailableException('پردازش صدا روی سرور فعال نیست.');
      }
      throw new BadRequestException('فایل خراب است یا صدای قابل پخش ندارد.');
    }
    const names = (await readdir(cwd)).filter((name) =>
      /^\d+\.m4s$/.test(name),
    );
    if (!names.length || names.length > 225) {
      throw new BadRequestException(
        'ضبط باید صدا داشته باشد و کوتاه‌تر از ۳۰ دقیقه باشد.',
      );
    }
    const parts = [await readFile(join(cwd, '0.mp4'))];
    for (let i = 1; i <= names.length; i++) {
      parts.push(await readFile(join(cwd, i + '.m4s')));
    }
    return parts;
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}
