import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaService } from "../src/infra/prisma/prisma.service";
import { createTestApp } from "./create-test-app";
import { resetDatabase } from "./db";
import { readyMedia } from "./factories";
import { registerUser } from "./helpers";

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

describe("P2 Features (Map, Drafts, Reorder, Slide Captions, Scheduled/Translated DM)", () => {
  it("supports drafts, slide captions, profile grid reordering, map bounding box, and scheduled/translated DM", async () => {
    const author = await registerUser(app, "p2_author");
    const friend = await registerUser(app, "p2_friend");

    const loc = await prisma.location.create({
      data: {
        name: "Dushanbe Flagpole",
        city: "Dushanbe",
        country: "Tajikistan",
        lat: 38.5792,
        lng: 68.7787,
      },
    });

    // 1. Draft post with slide captions
    const m1 = await readyMedia(app, author.user.id);
    const m2 = await readyMedia(app, author.user.id);
    const draftRes = await http()
      .post(`${API}/posts`)
      .set(authed(author.token))
      .send({
        type: "POST",
        mediaIds: [m1, m2],
        caption: "Draft carousel",
        locationId: loc.id,
        slideCaptions: { [m1]: "First slide view", [m2]: "Second slide detail" },
        isDraft: true,
      })
      .expect(201);

    expect(draftRes.body.isDraft).toBe(true);
    expect(draftRes.body.media[0].caption).toBe("First slide view");
    expect(draftRes.body.media[1].caption).toBe("Second slide detail");

    // Draft hidden from public profile grid and map
    const gridWhileDraft = await http().get(`${API}/users/${author.user.username}/posts`).expect(200);
    expect(gridWhileDraft.body.items).toHaveLength(0);

    const draftsList = await http()
      .get(`${API}/posts/drafts`)
      .set(authed(author.token))
      .expect(200);
    expect(draftsList.body.items).toHaveLength(1);
    expect(draftsList.body.items[0].id).toBe(draftRes.body.id);

    // 2. Publish draft
    const pubRes = await http()
      .post(`${API}/posts/${draftRes.body.id}/publish`)
      .set(authed(author.token))
      .expect(201);
    expect(pubRes.body.isDraft).toBe(false);

    // 3. Map bounding box query returns the published post
    const mapRes = await http()
      .get(`${API}/map/posts?swLat=38.0&swLng=68.0&neLat=39.0&neLng=69.5`)
      .set(authed(friend.token))
      .expect(200);
    expect(mapRes.body.some((p: { id: string }) => p.id === draftRes.body.id)).toBe(true);

    // 4. Reorder profile grid
    const m3 = await readyMedia(app, author.user.id);
    const post2 = await http()
      .post(`${API}/posts`)
      .set(authed(author.token))
      .send({ type: "POST", mediaIds: [m3], caption: "Second published" })
      .expect(201);

    await http()
      .patch(`${API}/posts/reorder`)
      .set(authed(author.token))
      .send({ postIds: [draftRes.body.id, post2.body.id] })
      .expect(204);

    const reorderedGrid = await http().get(`${API}/users/${author.user.username}/posts`).expect(200);
    expect(reorderedGrid.body.items[0].id).toBe(draftRes.body.id);
    expect(reorderedGrid.body.items[1].id).toBe(post2.body.id);

    // 5. Scheduled DM & Translate DM
    const convRes = await http()
      .post(`${API}/conversations`)
      .set(authed(author.token))
      .send({ participantIds: [friend.user.id] })
      .expect(201);

    const futureIso = new Date(Date.now() + 60 * 60_000).toISOString();
    const schedMsg = await http()
      .post(`${API}/conversations/${convRes.body.id}/messages`)
      .set(authed(author.token))
      .send({ clientId: "sched-1", type: "TEXT", text: "Hello", scheduledAt: futureIso })
      .expect(201);
    expect(schedMsg.body.scheduledAt).not.toBeNull();

    // Friend cannot see future-scheduled message yet, author can
    const friendMsgs = await http()
      .get(`${API}/conversations/${convRes.body.id}/messages`)
      .set(authed(friend.token))
      .expect(200);
    expect(friendMsgs.body.items).toHaveLength(0);

    const authorMsgs = await http()
      .get(`${API}/conversations/${convRes.body.id}/messages`)
      .set(authed(author.token))
      .expect(200);
    expect(authorMsgs.body.items).toHaveLength(1);

    // Immediate message translation
    const instantMsg = await http()
      .post(`${API}/conversations/${convRes.body.id}/messages`)
      .set(authed(author.token))
      .send({ clientId: "tr-1", type: "TEXT", text: "Hello" })
      .expect(201);

    const trRes = await http()
      .post(`${API}/messages/${instantMsg.body.id}/translate`)
      .set(authed(friend.token))
      .send({ targetLang: "ru" })
      .expect(201);
    expect(trRes.body.translatedText).toBe("привет");
  });
});
