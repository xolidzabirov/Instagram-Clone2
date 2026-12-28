import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { io, Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaService } from "../src/infra/prisma/prisma.service";
import { createTestApp } from "./create-test-app";
import { resetDatabase } from "./db";
import { registerUser } from "./helpers";

const API = "/api/v1";

let app: INestApplication;
let prisma: PrismaService;
let serverPort: number;

const http = () => request(app.getHttpServer());
const authed = (token: string) => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
  await resetDatabase(app);

  const address = app.getHttpServer().listen().address();
  serverPort = typeof address === "object" && address ? address.port : 3003;
});

afterAll(async () => {
  await app.close();
});

describe("Direct messaging and Notes (BE-15)", () => {
  it("creates conversation, sends message, deduplicates by clientId, and delivers via websocket", async () => {
    const userA = await registerUser(app, "direct_user_a");
    const userB = await registerUser(app, "direct_user_b");

    // Mutual follows so conversation is ACTIVE immediately
    await prisma.follow.createMany({
      data: [
        { followerId: userA.user.id, followingId: userB.user.id },
        { followerId: userB.user.id, followingId: userA.user.id },
      ],
    });

    // Connect userB to WebSocket
    const clientSocket: Socket = io(`http://localhost:${serverPort}/ws`, {
      transports: ["websocket"],
      auth: { token: userB.token },
    });

    const receivedMessages: Array<{ text?: string | null; conversationId?: string }> = [];
    clientSocket.on("message:new", (msg) => {
      receivedMessages.push(msg);
    });

    await new Promise<void>((resolve) => {
      clientSocket.on("connect", () => resolve());
    });

    // 1. Create or get conversation from userA with userB
    const convRes = await http()
      .post(`${API}/conversations`)
      .set(authed(userA.token))
      .send({ participantIds: [userB.user.id] })
      .expect(201);

    const convId = convRes.body.id;
    expect(convId).toBeDefined();
    expect(convRes.body.type).toBe("DIRECT");

    // 2. UserA sends message to userB
    const clientId = `test_cid_${Date.now()}`;
    const msgRes = await http()
      .post(`${API}/conversations/${convId}/messages`)
      .set(authed(userA.token))
      .send({
        clientId,
        type: "TEXT",
        text: "Hello from User A!",
      })
      .expect(201);

    expect(msgRes.body.text).toBe("Hello from User A!");
    expect(msgRes.body.clientId).toBe(clientId);

    // 3. Idempotency test: sending same clientId again does not duplicate
    const dupeRes = await http()
      .post(`${API}/conversations/${convId}/messages`)
      .set(authed(userA.token))
      .send({
        clientId,
        type: "TEXT",
        text: "Hello again with same clientId!",
      })
      .expect(201);

    expect(dupeRes.body.id).toBe(msgRes.body.id);
    expect(dupeRes.body.text).toBe("Hello from User A!");

    // Wait for websocket delivery to User B
    await new Promise((r) => setTimeout(r, 600));
    expect(receivedMessages.length).toBeGreaterThanOrEqual(1);
    expect(receivedMessages[0].text).toBe("Hello from User A!");

    // 4. Reactions: User B reacts with heart emoji
    const reactRes = await http()
      .put(`${API}/messages/${msgRes.body.id}/reaction`)
      .set(authed(userB.token))
      .send({ emoji: "❤️" })
      .expect(200);

    expect(reactRes.body.reactions).toHaveLength(1);
    expect(reactRes.body.reactions[0].emoji).toBe("❤️");

    // 5. Edit message within 15 minutes by sender
    const editRes = await http()
      .patch(`${API}/messages/${msgRes.body.id}`)
      .set(authed(userA.token))
      .send({ text: "Edited message!" })
      .expect(200);

    expect(editRes.body.text).toBe("Edited message!");
    expect(editRes.body.editedAt).not.toBeNull();

    // 6. User B marks message read
    await http()
      .post(`${API}/conversations/${convId}/read`)
      .set(authed(userB.token))
      .send({ messageId: msgRes.body.id })
      .expect(204);

    // 7. Unsend message by sender
    const delRes = await http()
      .delete(`${API}/messages/${msgRes.body.id}`)
      .set(authed(userA.token))
      .expect(200);

    expect(delRes.body.text).toBeNull();
    expect(delRes.body.deletedAt).not.toBeNull();

    clientSocket.disconnect();
  });

  it("blocks communication when users are blocked", async () => {
    const blocker = await registerUser(app, "direct_blocker");
    const blocked = await registerUser(app, "direct_blocked");

    // Blocker blocks blocked user
    await prisma.block.create({
      data: {
        blockerId: blocker.user.id,
        blockedId: blocked.user.id,
      },
    });

    // Blocked attempts to create conversation with blocker -> 403 Forbidden
    await http()
      .post(`${API}/conversations`)
      .set(authed(blocked.token))
      .send({ participantIds: [blocker.user.id] })
      .expect(403);
  });

  it("creates, reads and deletes 24h notes with audience filtering", async () => {
    const noteAuthor = await registerUser(app, "note_author");
    const noteFriend = await registerUser(app, "note_friend");
    const noteStranger = await registerUser(app, "note_stranger");

    // Mutual follow between author and friend
    await prisma.follow.createMany({
      data: [
        { followerId: noteAuthor.user.id, followingId: noteFriend.user.id },
        { followerId: noteFriend.user.id, followingId: noteAuthor.user.id },
      ],
    });

    // Stranger only follows author (not mutual)
    await prisma.follow.create({
      data: {
        followerId: noteStranger.user.id,
        followingId: noteAuthor.user.id,
      },
    });

    // 1. Author posts note
    const noteRes = await http()
      .post(`${API}/notes`)
      .set(authed(noteAuthor.token))
      .send({
        text: "Listening to lo-fi beats",
        audience: "MUTUAL_FOLLOWERS",
      })
      .expect(201);

    expect(noteRes.body.text).toBe("Listening to lo-fi beats");
    expect(noteRes.body.author.id).toBe(noteAuthor.user.id);

    // 2. Friend can see note in /notes
    const friendNotes = await http()
      .get(`${API}/notes`)
      .set(authed(noteFriend.token))
      .expect(200);

    const foundForFriend = (friendNotes.body as Array<{ id: string }>).find((n) => n.id === noteRes.body.id);
    expect(foundForFriend).toBeDefined();

    // 3. Stranger CANNOT see note because not mutual follower
    const strangerNotes = await http()
      .get(`${API}/notes`)
      .set(authed(noteStranger.token))
      .expect(200);

    const foundForStranger = (strangerNotes.body as Array<{ id: string }>).find((n) => n.id === noteRes.body.id);
    expect(foundForStranger).toBeUndefined();

    // 4. Author deletes note
    await http()
      .delete(`${API}/notes/${noteRes.body.id}`)
      .set(authed(noteAuthor.token))
      .expect(204);

    const authorNotesAfter = await http()
      .get(`${API}/notes`)
      .set(authed(noteAuthor.token))
      .expect(200);

    expect(authorNotesAfter.body.length).toBe(0);
  });

  it("relays WebRTC call signaling (offer, answer, end) between connected users", async () => {
    const caller = await registerUser(app, "call_user_a");
    const callee = await registerUser(app, "call_user_b");

    const sA: Socket = io(`http://localhost:${serverPort}/ws`, {
      transports: ["websocket"],
      auth: { token: caller.token },
    });
    const sB: Socket = io(`http://localhost:${serverPort}/ws`, {
      transports: ["websocket"],
      auth: { token: callee.token },
    });

    const withTimeout = <T>(p: Promise<T>, label: string, ms = 3000): Promise<T> =>
      Promise.race([
        p,
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error(`Timeout waiting for ${label}`)), ms)),
      ]);

    await withTimeout(
      Promise.all([
        new Promise<void>((r, j) => {
          sA.on("connect", () => r());
          sA.on("connect_error", (err) => j(err));
        }),
        new Promise<void>((r, j) => {
          sB.on("connect", () => r());
          sB.on("connect_error", (err) => j(err));
        }),
      ]),
      "socket connect"
    );
    // Give async handleConnection JWT verify + room join a moment to complete
    await new Promise((r) => setTimeout(r, 200));

    const incomingPromise = withTimeout(
      new Promise<{ callerId: string; callType: string }>((resolve, reject) => {
        sB.on("call:incoming", resolve);
        sA.on("call:ended", (d: { reason: string }) => {
          if (d.reason === "offline") reject(new Error("Callee reported offline unexpectedly"));
        });
      }),
      "call:incoming"
    );
    const answeredPromise = withTimeout(
      new Promise<{ responderId: string }>((resolve) => {
        sA.on("call:answered", resolve);
      }),
      "call:answered"
    );
    const endedPromise = withTimeout(
      new Promise<{ reason: string }>((resolve) => {
        sB.on("call:ended", resolve);
      }),
      "call:ended"
    );

    sA.emit("call:offer", {
      targetUserId: callee.user.id,
      conversationId: "conv-call-1",
      callType: "video",
      sdp: { type: "offer", sdp: "v=0-fake" },
    });

    const incoming = await incomingPromise;
    expect(incoming.callerId).toBe(caller.user.id);
    expect(incoming.callType).toBe("video");

    sB.emit("call:answer", {
      targetUserId: caller.user.id,
      conversationId: "conv-call-1",
      sdp: { type: "answer", sdp: "v=0-answer" },
    });

    const answered = await answeredPromise;
    expect(answered.responderId).toBe(callee.user.id);

    sA.emit("call:end", {
      targetUserId: callee.user.id,
      conversationId: "conv-call-1",
      reason: "hangup",
    });

    const ended = await endedPromise;
    expect(ended.reason).toBe("hangup");

    sA.disconnect();
    sB.disconnect();
  });
});
