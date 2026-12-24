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

describe("Reels and Audio (BE-13)", () => {
  it("serves Reels feed and Friends feed containing a reel liked by a followed user", async () => {
    const creator = await registerUser(app, "reel_creator");
    const friend = await registerUser(app, "reel_friend");
    const viewer = await registerUser(app, "reel_viewer");

    // Viewer follows friend
    await prisma.follow.create({
      data: {
        followerId: viewer.user.id,
        followingId: friend.user.id,
        status: "ACCEPTED",
      },
    });

    // 1. Create Audio track
    const audioMediaId = await readyMedia(app, creator.user.id);
    const audio = await prisma.audio.create({
      data: {
        title: "Sunset Vibes Original",
        artist: "DJ Creator",
        mediaId: audioMediaId,
      },
    });

    // 2. Creator publishes a REEL with this audio
    const reelMediaId = await readyMedia(app, creator.user.id, "VIDEO", "REEL");
    const reelRes = await http()
      .post(`${API}/posts`)
      .set(authed(creator.token))
      .send({
        type: "REEL",
        mediaIds: [reelMediaId],
        aspectRatio: "VERTICAL_9_16",
        caption: "Amazing sunset vibes #sunset #vibes",
        audioId: audio.id,
      })
      .expect(201);

    const reelId = reelRes.body.id;
    expect(reelId).toBeDefined();

    // 3. For You feed contains this reel
    const forYouRes = await http()
      .get(`${API}/reels?type=for_you`)
      .set(authed(viewer.token))
      .expect(200);

    const foundForYou = (forYouRes.body.items as Array<{ id: string; type: string; audio?: { title: string } }>).find(
      (r) => r.id === reelId
    );
    expect(foundForYou).toBeDefined();
    expect(foundForYou?.type).toBe("REEL");
    expect(foundForYou?.audio).toBeDefined();
    expect(foundForYou?.audio?.title).toBe("Sunset Vibes Original");

    // 4. Record a view on reel
    await http()
      .post(`${API}/reels/${reelId}/view`)
      .set(authed(viewer.token))
      .expect(204);

    const updatedPost = await prisma.post.findUnique({
      where: { id: reelId },
      select: { viewsCount: true },
    });
    expect(updatedPost?.viewsCount).toBe(1);

    // 5. Friends feed before friend liked it: empty
    const friendsRes1 = await http()
      .get(`${API}/reels?type=friends`)
      .set(authed(viewer.token))
      .expect(200);

    expect((friendsRes1.body.items as Array<{ id: string }>).some((r) => r.id === reelId)).toBe(false);

    // 6. Friend likes this reel
    await http()
      .put(`${API}/posts/${reelId}/like`)
      .set(authed(friend.token))
      .expect(200);

    // 7. Friends feed now CONTAINS this reel (BE-13 acceptance criteria!)
    const friendsRes2 = await http()
      .get(`${API}/reels?type=friends`)
      .set(authed(viewer.token))
      .expect(200);

    const foundInFriends = (friendsRes2.body.items as Array<{ id: string }>).find((r) => r.id === reelId);
    expect(foundInFriends).toBeDefined();
    expect(foundInFriends?.id).toBe(reelId);

    // 8. Audio endpoints: get detail, search, and posts using audio
    const audioRes = await http()
      .get(`${API}/audio/${audio.id}`)
      .expect(200);

    expect(audioRes.body.title).toBe("Sunset Vibes Original");
    expect(audioRes.body.artist).toBe("DJ Creator");

    const searchAudioRes = await http()
      .get(`${API}/audio/search?q=Sunset`)
      .expect(200);

    expect(searchAudioRes.body.length).toBeGreaterThanOrEqual(1);
    expect(searchAudioRes.body[0].title).toContain("Sunset");

    const audioPostsRes = await http()
      .get(`${API}/audio/${audio.id}/posts`)
      .expect(200);

    expect(audioPostsRes.body.items.length).toBeGreaterThanOrEqual(1);
  });
});
