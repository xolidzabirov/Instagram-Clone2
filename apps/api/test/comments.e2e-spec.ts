import type { INestApplication } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DomainEvents } from "../src/common/events/events";
import { PrismaService } from "../src/infra/prisma/prisma.service";
import { createTestApp } from "./create-test-app";
import { resetDatabase } from "./db";
import { publishPost } from "./factories";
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

describe("comments", () => {
  it("creates root comments, replies (1 level deep) and increments counters", async () => {
    const [author, fan, friend] = [
      await registerUser(app, "c_author"),
      await registerUser(app, "c_fan"),
      await registerUser(app, "c_friend"),
    ];
    const post = await publishPost(app, author);

    const events: unknown[] = [];
    const emitter = app.get(EventEmitter2);
    const onCreated = (e: unknown) => events.push({ type: "created", event: e });
    const onReplied = (e: unknown) => events.push({ type: "replied", event: e });
    emitter.on(DomainEvents.CommentCreated, onCreated);
    emitter.on(DomainEvents.CommentReplied, onReplied);

    // 1. Root comment
    const rootRes = await http()
      .post(`${API}/posts/${post.id}/comments`)
      .set(authed(fan.token))
      .send({ text: "Awesome shot!" })
      .expect(201);

    const rootComment = rootRes.body;
    expect(rootComment.text).toBe("Awesome shot!");
    expect(rootComment.parentId).toBeNull();
    expect(rootComment.repliesCount).toBe(0);
    expect(rootComment.canDelete).toBe(true);

    // 2. Reply to root comment
    const replyRes = await http()
      .post(`${API}/posts/${post.id}/comments`)
      .set(authed(friend.token))
      .send({ text: "Totally agree!", parentId: rootComment.id })
      .expect(201);

    const reply = replyRes.body;
    expect(reply.parentId).toBe(rootComment.id);

    // 3. Nested reply attached to root comment (threads are 1 level deep)
    const nestedRes = await http()
      .post(`${API}/posts/${post.id}/comments`)
      .set(authed(fan.token))
      .send({ text: "Thanks friend!", parentId: reply.id })
      .expect(201);

    expect(nestedRes.body.parentId).toBe(rootComment.id);

    emitter.off(DomainEvents.CommentCreated, onCreated);
    emitter.off(DomainEvents.CommentReplied, onReplied);

    // Counters in database
    const postInDb = await prisma.post.findUniqueOrThrow({ where: { id: post.id }, select: { commentsCount: true } });
    expect(postInDb.commentsCount).toBe(3);

    const rootInDb = await prisma.comment.findUniqueOrThrow({ where: { id: rootComment.id }, select: { repliesCount: true } });
    expect(rootInDb.repliesCount).toBe(2);

    // Verify listing
    const listRes = await http().get(`${API}/posts/${post.id}/comments`).set(authed(author.token)).expect(200);
    expect(listRes.body.items).toHaveLength(1);
    expect(listRes.body.items[0].id).toBe(rootComment.id);

    const repliesRes = await http().get(`${API}/comments/${rootComment.id}/replies`).set(authed(author.token)).expect(200);
    expect(repliesRes.body.items).toHaveLength(2);
  });

  it("likes and unlikes comments idempotently", async () => {
    const [author, fan] = [await registerUser(app, "like_author"), await registerUser(app, "like_fan")];
    const post = await publishPost(app, author);

    const comment = (
      await http().post(`${API}/posts/${post.id}/comments`).set(authed(fan.token)).send({ text: "Nice!" }).expect(201)
    ).body;

    // Like
    const like1 = await http().put(`${API}/comments/${comment.id}/like`).set(authed(fan.token)).expect(200);
    expect(like1.body).toEqual({ liked: true, likesCount: 1 });

    // Idempotent like
    const like2 = await http().put(`${API}/comments/${comment.id}/like`).set(authed(fan.token)).expect(200);
    expect(like2.body).toEqual({ liked: true, likesCount: 1 });

    // Unlike
    const unlike = await http().delete(`${API}/comments/${comment.id}/like`).set(authed(fan.token)).expect(200);
    expect(unlike.body).toEqual({ liked: false, likesCount: 0 });
  });

  it("pins and unpins root comments (post author only, up to 3)", async () => {
    const [author, stranger] = [await registerUser(app, "pin_author"), await registerUser(app, "pin_stranger")];
    const post = await publishPost(app, author);

    const comment = (
      await http().post(`${API}/posts/${post.id}/comments`).set(authed(stranger.token)).send({ text: "Top comment" }).expect(201)
    ).body;

    // Stranger cannot pin
    await http().put(`${API}/comments/${comment.id}/pin`).set(authed(stranger.token)).expect(403);

    // Author pins
    await http().put(`${API}/comments/${comment.id}/pin`).set(authed(author.token)).expect(204);

    const updated = await prisma.comment.findUniqueOrThrow({ where: { id: comment.id }, select: { isPinned: true } });
    expect(updated.isPinned).toBe(true);

    // Author unpins
    await http().delete(`${API}/comments/${comment.id}/pin`).set(authed(author.token)).expect(204);

    const unpinned = await prisma.comment.findUniqueOrThrow({ where: { id: comment.id }, select: { isPinned: true } });
    expect(unpinned.isPinned).toBe(false);
  });

  it("deletes comments by author or post author, cascading to replies and updating counters", async () => {
    const [author, fan, stranger] = [
      await registerUser(app, "del_author"),
      await registerUser(app, "del_fan"),
      await registerUser(app, "del_stranger"),
    ];
    const post = await publishPost(app, author);

    const root = (
      await http().post(`${API}/posts/${post.id}/comments`).set(authed(fan.token)).send({ text: "Root" }).expect(201)
    ).body;
    const reply = (
      await http().post(`${API}/posts/${post.id}/comments`).set(authed(stranger.token)).send({ text: "Reply", parentId: root.id }).expect(201)
    ).body;

    // Stranger cannot delete fan's root comment
    await http().delete(`${API}/comments/${root.id}`).set(authed(stranger.token)).expect(403);

    // Stranger deletes own reply
    await http().delete(`${API}/comments/${reply.id}`).set(authed(stranger.token)).expect(204);

    let postInDb = await prisma.post.findUniqueOrThrow({ where: { id: post.id }, select: { commentsCount: true } });
    expect(postInDb.commentsCount).toBe(1);

    // Author deletes root comment
    await http().delete(`${API}/comments/${root.id}`).set(authed(author.token)).expect(204);

    postInDb = await prisma.post.findUniqueOrThrow({ where: { id: post.id }, select: { commentsCount: true } });
    expect(postInDb.commentsCount).toBe(0);
  });

  it("respects privacy: commentsDisabled and hiddenWords", async () => {
    const [author, fan] = [await registerUser(app, "priv_author"), await registerUser(app, "priv_fan")];
    const post = await publishPost(app, author, { commentsDisabled: true });

    // Stranger cannot comment when disabled
    await http().post(`${API}/posts/${post.id}/comments`).set(authed(fan.token)).send({ text: "Hello" }).expect(403);

    // Author can still comment
    await http().post(`${API}/posts/${post.id}/comments`).set(authed(author.token)).send({ text: "Author note" }).expect(201);

    // Hidden words test
    const openPost = await publishPost(app, author, { commentsDisabled: false });
    await prisma.privacySettings.update({
      where: { userId: author.user.id },
      data: { hiddenWords: ["casino", "crypto"] },
    });

    const hiddenRes = await http()
      .post(`${API}/posts/${openPost.id}/comments`)
      .set(authed(fan.token))
      .send({ text: "Check this best casino online" })
      .expect(201);

    expect(hiddenRes.body.isHidden).toBe(true);

    // Stranger does not see hidden comment in list
    const stranger = await registerUser(app, "priv_stranger");
    const listRes = await http().get(`${API}/posts/${openPost.id}/comments`).set(authed(stranger.token)).expect(200);
    expect(listRes.body.items).toHaveLength(0);

    // Commenter sees their own comment marked as hidden
    const ownList = await http().get(`${API}/posts/${openPost.id}/comments`).set(authed(fan.token)).expect(200);
    expect(ownList.body.items).toHaveLength(1);
    expect(ownList.body.items[0].isHidden).toBe(true);
  });
});
