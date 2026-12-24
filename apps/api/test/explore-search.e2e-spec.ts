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

describe("explore and search (BE-11)", () => {
  it("searches users, hashtags, and locations", async () => {
    const user1 = await registerUser(app, "alex_dev");
    const user2 = await registerUser(app, "sam_tester");

    // Create a hashtag directly in DB
    await prisma.hashtag.create({
      data: { name: "javascript", postsCount: 5 },
    });

    // Create a location directly in DB
    await prisma.location.create({
      data: {
        name: "Central Park",
        city: "New York",
        country: "USA",
        lat: 40.785091,
        lng: -73.968285,
        postsCount: 12,
      },
    });

    // Search query 'ale' finds alex_dev
    const searchRes = await http()
      .get(`${API}/search?q=ale&type=all`)
      .set(authed(user2.token))
      .expect(200);

    expect((searchRes.body.users as Array<{ username: string }>).some((u) => u.username === user1.user.username)).toBe(true);

    // Search hashtag 'java' finds javascript
    const tagRes = await http()
      .get(`${API}/search?q=java&type=hashtags`)
      .expect(200);

    expect((tagRes.body.hashtags as Array<{ name: string }>).some((h) => h.name === "javascript")).toBe(true);

    // Search location 'Central'
    const locRes = await http()
      .get(`${API}/search?q=Central&type=locations`)
      .expect(200);

    expect((locRes.body.locations as Array<{ name: string }>).some((l) => l.name === "Central Park")).toBe(true);

    // Search history recording
    const historyRes = await http()
      .post(`${API}/search/history`)
      .set(authed(user2.token))
      .send({ type: "USER", targetId: user1.user.id })
      .expect(201);

    expect(historyRes.body.targetUser.username).toBe(user1.user.username);

    const listHistory = await http()
      .get(`${API}/search/history`)
      .set(authed(user2.token))
      .expect(200);

    expect(listHistory.body.length).toBeGreaterThan(0);
    expect(listHistory.body[0].targetUser.username).toBe(user1.user.username);

    // Clear history
    await http()
      .delete(`${API}/search/history`)
      .set(authed(user2.token))
      .expect(204);

    const clearedHistory = await http()
      .get(`${API}/search/history`)
      .set(authed(user2.token))
      .expect(200);

    expect(clearedHistory.body.length).toBe(0);
  });

  it("explore respects privacy and returns layout tiles", async () => {
    const publicUser = await registerUser(app, "ex_public");
    const privateUser = await registerUser(app, "ex_private");
    const viewer = await registerUser(app, "ex_viewer");

    // Make privateUser private
    await prisma.user.update({
      where: { id: privateUser.user.id },
      data: { isPrivate: true },
    });

    // Public user creates a post
    const media1 = await readyMedia(app, publicUser.user.id);
    const pubPostRes = await http()
      .post(`${API}/posts`)
      .set(authed(publicUser.token))
      .send({
        type: "POST",
        mediaIds: [media1],
        aspectRatio: "SQUARE",
        caption: "Public post for explore",
      })
      .expect(201);

    // Private user creates a post
    const media2 = await readyMedia(app, privateUser.user.id);
    const privPostRes = await http()
      .post(`${API}/posts`)
      .set(authed(privateUser.token))
      .send({
        type: "POST",
        mediaIds: [media2],
        aspectRatio: "SQUARE",
        caption: "Private post should not be in explore",
      })
      .expect(201);

    // Explore as viewer
    const exploreRes = await http()
      .get(`${API}/explore`)
      .set(authed(viewer.token))
      .expect(200);

    const items = exploreRes.body.items as Array<{ layout: string; post: { id: string } }>;
    expect(Array.isArray(items)).toBe(true);
    expect(items.some((i) => i.post.id === pubPostRes.body.id)).toBe(true);
    expect(items.some((i) => i.post.id === privPostRes.body.id)).toBe(false);
    expect(items[0].layout).toBeDefined();
  });

  it("gets hashtag details and posts", async () => {
    const author = await registerUser(app, "tag_author");
    await prisma.hashtag.create({
      data: { name: "typescript", postsCount: 1 },
    });

    const mediaId = await readyMedia(app, author.user.id);
    const postRes = await http()
      .post(`${API}/posts`)
      .set(authed(author.token))
      .send({
        type: "POST",
        mediaIds: [mediaId],
        aspectRatio: "SQUARE",
        caption: "Learning #typescript is awesome",
      })
      .expect(201);

    // Get hashtag info
    const tagInfo = await http().get(`${API}/hashtags/typescript`).expect(200);
    expect(tagInfo.body.name).toBe("typescript");

    // Get hashtag posts
    const tagPosts = await http().get(`${API}/hashtags/typescript/posts`).expect(200);
    expect(tagPosts.body.items.length).toBeGreaterThan(0);
    expect((tagPosts.body.items as Array<{ id: string }>).some((p) => p.id === postRes.body.id)).toBe(true);
  });

  it("gets location details and posts", async () => {
    const author = await registerUser(app, "loc_author");
    const loc = await prisma.location.create({
      data: {
        name: "Eiffel Tower",
        city: "Paris",
        country: "France",
        lat: 48.8584,
        lng: 2.2945,
        postsCount: 1,
      },
    });

    const mediaId = await readyMedia(app, author.user.id);
    const postRes = await http()
      .post(`${API}/posts`)
      .set(authed(author.token))
      .send({
        type: "POST",
        mediaIds: [mediaId],
        locationId: loc.id,
        aspectRatio: "SQUARE",
        caption: "Greetings from Paris!",
      })
      .expect(201);

    // Location detail
    const detail = await http().get(`${API}/locations/${loc.id}`).expect(200);
    expect(detail.body.name).toBe("Eiffel Tower");
    expect(detail.body.city).toBe("Paris");

    // Location posts
    const locPosts = await http().get(`${API}/locations/${loc.id}/posts`).expect(200);
    expect(locPosts.body.items.length).toBeGreaterThan(0);
    expect((locPosts.body.items as Array<{ id: string }>).some((p) => p.id === postRes.body.id)).toBe(true);

    // Location search
    const locSearch = await http().get(`${API}/locations/search?q=Eiffel`).expect(200);
    expect((locSearch.body as Array<{ name: string }>).some((l) => l.name === "Eiffel Tower")).toBe(true);
  });
});
