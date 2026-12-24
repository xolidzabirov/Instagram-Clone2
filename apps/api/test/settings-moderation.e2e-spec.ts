import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaService } from "../src/infra/prisma/prisma.service";
import { createTestApp } from "./create-test-app";
import { resetDatabase } from "./db";
import { publishPost } from "./factories";
import { registerUser, TEST_PASSWORD } from "./helpers";

const API = "/api/v1";

let app: INestApplication;
let prisma: PrismaService;

const http = () => request(app.getHttpServer());
const authed = (token: string) => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
  await resetDatabase(app);
});

afterAll(async () => {
  await app.close();
});

describe("Settings, Privacy and Moderation (BE-16)", () => {
  it("manages privacy settings, enforces allowMessages, and handles moderation reports", async () => {
    const owner = await registerUser(app, "priv_owner");
    const other = await registerUser(app, "priv_other");
    const admin = await registerUser(app, "mod_admin");

    await prisma.user.update({
      where: { id: admin.user.id },
      data: { role: "ADMIN" },
    });

    // 1. Default privacy settings
    const initial = await http()
      .get(`${API}/settings/privacy`)
      .set(authed(owner.token))
      .expect(200);
    expect(initial.body.allowComments).toBe("EVERYONE");
    expect(initial.body.allowMessages).toBe("EVERYONE");
    expect(initial.body.hiddenWords).toEqual([]);

    // 2. Update privacy settings: allowMessages OFF, add hidden word
    const updated = await http()
      .patch(`${API}/settings/privacy`)
      .set(authed(owner.token))
      .send({
        allowMessages: "OFF",
        hiddenWords: ["spam", "spam", "badword"],
        hideLikeCounts: true,
      })
      .expect(200);
    expect(updated.body.allowMessages).toBe("OFF");
    expect(updated.body.hiddenWords).toEqual(["spam", "badword"]);
    expect(updated.body.hideLikeCounts).toBe(true);

    // 3. Direct message attempt to owner is blocked (403)
    await http()
      .post(`${API}/conversations`)
      .set(authed(other.token))
      .send({ participantIds: [owner.user.id] })
      .expect(403);

    // 4. Other publishes a post, owner reports it
    const post = await publishPost(app, other, { caption: "Bad content" });

    const reportRes = await http()
      .post(`${API}/reports`)
      .set(authed(owner.token))
      .send({
        targetType: "POST",
        targetId: post.id,
        reason: "SPAM",
        details: "Looks like spam",
      })
      .expect(201);

    const reportId = reportRes.body.id;
    expect(reportRes.body.status).toBe("OPEN");

    // 5. Non-admin cannot view admin reports (403)
    await http()
      .get(`${API}/admin/reports`)
      .set(authed(owner.token))
      .expect(403);

    // 6. Admin lists reports & resolves with HIDE
    const listRes = await http()
      .get(`${API}/admin/reports?status=OPEN`)
      .set(authed(admin.token))
      .expect(200);
    expect(listRes.body.items.some((r: { id: string }) => r.id === reportId)).toBe(true);

    const resolveRes = await http()
      .post(`${API}/admin/reports/${reportId}/resolve`)
      .set(authed(admin.token))
      .send({ action: "HIDE" })
      .expect(201);
    expect(resolveRes.body.status).toBe("RESOLVED");

    const hiddenPost = await prisma.post.findUnique({
      where: { id: post.id },
      select: { isArchived: true },
    });
    expect(hiddenPost?.isArchived).toBe(true);

    // 7. Report user & resolve with BAN_USER -> revokes user sessions
    const userReport = await http()
      .post(`${API}/reports`)
      .set(authed(owner.token))
      .send({
        targetType: "USER",
        targetId: other.user.id,
        reason: "HARASSMENT",
      })
      .expect(201);

    await http()
      .post(`${API}/admin/reports/${userReport.body.id}/resolve`)
      .set(authed(admin.token))
      .send({ action: "BAN_USER" })
      .expect(201);

    await http()
      .get(`${API}/users/me`)
      .set(authed(other.token))
      .expect(401);

    // 8. Deactivate owner account -> revokes owner session
    await http()
      .post(`${API}/users/me/deactivate`)
      .set(authed(owner.token))
      .send({ password: TEST_PASSWORD })
      .expect(204);

    await http()
      .get(`${API}/users/me`)
      .set(authed(owner.token))
      .expect(401);
  });
});
