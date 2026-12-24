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

describe("stories and highlights", () => {
  it("creates a story, appears in tray, records view and reaction", async () => {
    const [author, fan] = [await registerUser(app, "st_author"), await registerUser(app, "st_fan")];

    // Fan follows author
    await http()
      .post(`${API}/users/${author.user.id}/follow`)
      .set(authed(fan.token))
      .expect(200);

    // Author creates a story
    const mediaId = await readyMedia(app, author.user.id);
    const storyRes = await http()
      .post(`${API}/stories`)
      .set(authed(author.token))
      .send({ mediaId, audience: "ALL" })
      .expect(201);

    const story = storyRes.body;
    expect(story.id).toBeDefined();
    expect(story.author.username).toBe(author.user.username);
    expect(story.audience).toBe("ALL");
    expect(story.viewsCount).toBe(0);

    // Fan's tray contains author with hasUnseen: true
    const trayRes = await http().get(`${API}/stories/tray`).set(authed(fan.token)).expect(200);
    const trayItem = (trayRes.body as Array<{ user: { id: string }; hasUnseen: boolean }>).find(
      (item) => item.user.id === author.user.id
    );
    expect(trayItem).toBeDefined();
    expect(trayItem?.hasUnseen).toBe(true);

    // Fan views story
    await http().post(`${API}/stories/${story.id}/view`).set(authed(fan.token)).expect(204);

    // Tray now hasUnseen: false
    const trayRes2 = await http().get(`${API}/stories/tray`).set(authed(fan.token)).expect(200);
    const trayItem2 = (trayRes2.body as Array<{ user: { id: string }; hasUnseen: boolean }>).find(
      (item) => item.user.id === author.user.id
    );
    expect(trayItem2?.hasUnseen).toBe(false);

    // Fan reacts with 🔥
    await http()
      .put(`${API}/stories/${story.id}/reaction`)
      .set(authed(fan.token))
      .send({ emoji: "🔥" })
      .expect(204);

    // Author checks viewers
    const viewersRes = await http()
      .get(`${API}/stories/${story.id}/viewers`)
      .set(authed(author.token))
      .expect(200);
    expect(viewersRes.body).toHaveLength(1);
    expect(viewersRes.body[0].user.id).toBe(fan.user.id);
    expect(viewersRes.body[0].reaction).toBe("🔥");
  });

  it("respects Close Friends audience", async () => {
    const [author, friend, stranger] = [
      await registerUser(app, "cf_author"),
      await registerUser(app, "cf_friend"),
      await registerUser(app, "cf_stranger"),
    ];

    // Add friend to Close Friends
    await prisma.closeFriend.create({
      data: { ownerId: author.user.id, friendId: friend.user.id },
    });

    // Author creates a close friends story
    const mediaId = await readyMedia(app, author.user.id);
    const storyRes = await http()
      .post(`${API}/stories`)
      .set(authed(author.token))
      .send({ mediaId, audience: "CLOSE_FRIENDS" })
      .expect(201);
    const cfStory = storyRes.body;

    // Friend can see stories
    const friendStories = await http()
      .get(`${API}/stories/users/${author.user.id}`)
      .set(authed(friend.token))
      .expect(200);
    expect((friendStories.body as Array<{ id: string }>).some((s) => s.id === cfStory.id)).toBe(true);

    // Stranger cannot see the close friends story
    const strangerStories = await http()
      .get(`${API}/stories/users/${author.user.id}`)
      .set(authed(stranger.token))
      .expect(200);
    expect((strangerStories.body as Array<{ id: string }>).some((s) => s.id === cfStory.id)).toBe(false);
  });

  it("creates, updates, and deletes highlights", async () => {
    const author = await registerUser(app, "hl_author");
    const mediaId = await readyMedia(app, author.user.id);
    const story = (
      await http()
        .post(`${API}/stories`)
        .set(authed(author.token))
        .send({ mediaId, audience: "ALL" })
        .expect(201)
    ).body;

    // Create highlight
    const hlRes = await http()
      .post(`${API}/highlights`)
      .set(authed(author.token))
      .send({ title: "Summer", storyIds: [story.id] })
      .expect(201);

    const highlight = hlRes.body;
    expect(highlight.title).toBe("Summer");
    expect(highlight.storiesCount).toBe(1);

    // List highlights
    const listRes = await http()
      .get(`${API}/users/${author.user.id}/highlights`)
      .expect(200);
    expect(listRes.body).toHaveLength(1);

    // Detail highlight
    const detailRes = await http()
      .get(`${API}/highlights/${highlight.id}`)
      .expect(200);
    expect(detailRes.body.stories).toHaveLength(1);
    expect(detailRes.body.stories[0].id).toBe(story.id);

    // Update highlight
    const updatedRes = await http()
      .patch(`${API}/highlights/${highlight.id}`)
      .set(authed(author.token))
      .send({ title: "Summer 2026" })
      .expect(200);
    expect(updatedRes.body.title).toBe("Summer 2026");

    // Delete highlight
    await http()
      .delete(`${API}/highlights/${highlight.id}`)
      .set(authed(author.token))
      .expect(204);

    const emptyList = await http()
      .get(`${API}/users/${author.user.id}/highlights`)
      .expect(200);
    expect(emptyList.body).toHaveLength(0);
  });
});
