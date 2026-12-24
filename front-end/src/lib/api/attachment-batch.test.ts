import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  uploadAttachments,
  validateAttachment,
  type AttachmentStatus,
} from "./attachment-batch";
import { parseResponseData } from "./http";
import { audienceError } from "./errors";

describe("session attachment uploads", () => {
  it("uses separate limits for images and recordings", () => {
    const mb = 1024 * 1024;
    for (const ext of ["MP3", "mp4", "m4a"]) {
      const file = { name: "test." + ext, type: "", size: 64 * mb };
      assert.equal(validateAttachment(file), null);
      assert.equal(
        validateAttachment({ ...file, size: file.size + 1 }),
        "recording",
      );
    }
    const photo = { name: "test.png", type: "image/png", size: 10 * mb };
    assert.equal(validateAttachment(photo), null);
    assert.equal(
      validateAttachment({ ...photo, size: photo.size + 1 }),
      "image",
    );
    assert.equal(validateAttachment({ ...photo, size: 0 }), "empty");
  });

  it("shows a server limit error for HTML and JSON 413 responses", async () => {
    for (const body of [
      "<html>413</html>",
      '{"success":false,"error":{"code":"PAYLOAD_TOO_LARGE"}}',
    ]) {
      await assert.rejects(
        parseResponseData(new Response(body, { status: 413 })),
        (error) => {
          assert.match(audienceError(error), /سقف مجاز سرور/);
          assert.doesNotMatch(audienceError(error, "", "en"), /10 MB/);
          return true;
        },
      );
    }
  });

  it("queues four uploads, reports progress and isolates a failed request", async () => {
    const jobs = [1, 2, 3, 4].map((n) => ({
      file: new File(["test"], n + ".mp3"),
      caption: String(n),
    }));
    const events: AttachmentStatus[][] = jobs.map(() => []);
    let active = 0;
    let peak = 0;
    const count = await uploadAttachments(
      jobs,
      async (job, progress) => {
        active++;
        peak = Math.max(peak, active);
        progress(50);
        await Promise.resolve();
        active--;
        if (job.caption === "2") throw new Error("failed");
        progress(100);
      },
      (i, event) => events[i]!.push(event),
    );
    assert.equal(peak, 2);
    assert.equal(count, 3);
    assert.deepEqual(
      events.map((list) => list.at(-1)?.state),
      ["saved", "failed", "saved", "saved"],
    );
    assert.deepEqual(events[0]?.[0], { state: "sending", percent: 50 });
  });
});
