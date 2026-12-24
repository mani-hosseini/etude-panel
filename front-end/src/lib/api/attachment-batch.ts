export type AttachmentJob = {
  file: File;
  caption: string;
};

export type AttachmentStatus =
  | { state: "queued" }
  | { state: "sending"; percent: number }
  | { state: "saved" }
  | { state: "failed"; error: unknown };

export function validateAttachment(file: Pick<File, "name" | "size" | "type">) {
  if (!file.size) return "empty";
  if (/\.(mp3|mp4|m4a)$/i.test(file.name)) {
    return file.size > 64 * 1024 * 1024 ? "recording" : null;
  }
  if (!/^image\/(jpeg|png|gif|webp)$/.test(file.type)) return "format";
  return file.size > 10 * 1024 * 1024 ? "image" : null;
}

export async function uploadAttachments(
  jobs: AttachmentJob[],
  send: (
    job: AttachmentJob,
    progress: (percent: number) => void,
  ) => Promise<unknown>,
  update: (index: number, status: AttachmentStatus) => void,
) {
  let next = 0;
  let saved = 0;
  async function worker() {
    while (next < jobs.length) {
      const index = next++;
      try {
        await send(jobs[index]!, (percent) =>
          update(index, { state: "sending", percent }),
        );
        update(index, { state: "saved" });
        saved++;
      } catch (error) {
        update(index, { state: "failed", error });
      }
    }
  }
  await Promise.all([worker(), worker()]);
  return saved;
}
