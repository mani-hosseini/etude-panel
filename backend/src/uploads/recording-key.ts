export const RECORDING_MIME = 'audio/mp4';

export function recordingPrefix(courseId: string, sessionId?: string) {
  return 'recordings/' + courseId + '/' + (sessionId ? sessionId + '/' : '');
}
