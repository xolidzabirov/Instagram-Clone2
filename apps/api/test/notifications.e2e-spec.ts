import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { io, Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp } from "./create-test-app";
import { resetDatabase } from "./db";
import { readyMedia } from "./factories";
import { registerUser } from "./helpers";

const API = "/api/v1";

let app: INestApplication;
let serverPort: number;

const http = () => request(app.getHttpServer());
const authed = (token: string) => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  app = await createTestApp();
  await resetDatabase(app);

  const address = app.getHttpServer().listen().address();
  serverPort = typeof address === "object" && address ? address.port : 3003;
});

afterAll(async () => {
  await app.close();
});

describe("realtime and notifications (BE-14)", () => {
  it("delivers realtime notification on post like and groups multiple likes", async () => {
    const author = await registerUser(app, "notif_author");
    const fan1 = await registerUser(app, "notif_fan1");
    const fan2 = await registerUser(app, "notif_fan2");

    // Author creates a post
    const mediaId = await readyMedia(app, author.user.id);
    const postRes = await http()
      .post(`${API}/posts`)
      .set(authed(author.token))
      .send({
        type: "POST",
        mediaIds: [mediaId],
        aspectRatio: "SQUARE",
        caption: "Realtime notification post",
      })
      .expect(201);

    const postId = postRes.body.id;

    // Connect author to WebSocket
    const clientSocket: Socket = io(`http://localhost:${serverPort}/ws`, {
      transports: ["websocket"],
      auth: { token: author.token },
    });

    const receivedNotifications: Array<{ type: string; actor: { username: string } }> = [];
    clientSocket.on("notification:new", (notif) => {
      receivedNotifications.push(notif);
    });

    await new Promise<void>((resolve) => {
      clientSocket.on("connect", () => resolve());
    });

    // Fan1 likes author's post
    await http()
      .put(`${API}/posts/${postId}/like`)
      .set(authed(fan1.token))
      .expect(200);

    // Wait for socket delivery
    await new Promise((r) => setTimeout(r, 400));

    expect(receivedNotifications.length).toBe(1);
    expect(receivedNotifications[0].type).toBe("LIKE");
    expect(receivedNotifications[0].actor.username).toBe(fan1.user.username);

    // Check unread count
    const unreadRes = await http()
      .get(`${API}/notifications/unread-count`)
      .set(authed(author.token))
      .expect(200);

    expect(unreadRes.body.notifications).toBe(1);

    // Fan2 also likes the same post (grouping test)
    await http()
      .put(`${API}/posts/${postId}/like`)
      .set(authed(fan2.token))
      .expect(200);

    // Wait for event handler to persist grouped notification
    await new Promise((r) => setTimeout(r, 200));

    // Check list of notifications -> grouped
    const listRes = await http()
      .get(`${API}/notifications`)
      .set(authed(author.token))
      .expect(200);

    expect(listRes.body.items.length).toBe(1);
    expect(listRes.body.items[0].otherActorsCount).toBe(1); // 1 other actor (fan1 + fan2)

    // Mark read
    await http()
      .post(`${API}/notifications/read`)
      .set(authed(author.token))
      .expect(204);

    const afterReadUnread = await http()
      .get(`${API}/notifications/unread-count`)
      .set(authed(author.token))
      .expect(200);

    expect(afterReadUnread.body.notifications).toBe(0);

    clientSocket.disconnect();
  });

  it("handles notification settings", async () => {
    const user = await registerUser(app, "notif_settings_user");

    // Get settings
    const getRes = await http()
      .get(`${API}/notifications/settings`)
      .set(authed(user.token))
      .expect(200);

    expect(getRes.body.likes).toBe("EVERYONE");

    // Update settings: turn off likes
    const patchRes = await http()
      .patch(`${API}/notifications/settings`)
      .set(authed(user.token))
      .send({ likes: "OFF" })
      .expect(200);

    expect(patchRes.body.likes).toBe("OFF");
  });

  it("registers/removes push subscriptions and counts unread direct messages", async () => {
    const sender = await registerUser(app, "push_sender");
    const recipient = await registerUser(app, "push_recipient");

    const vapidRes = await http().get(`${API}/push/vapid-key`).expect(200);
    expect(vapidRes.body).toHaveProperty("publicKey");

    await http()
      .post(`${API}/push/subscriptions`)
      .set(authed(recipient.token))
      .send({ platform: "EXPO", expoToken: "ExponentPushToken[test-token-12345]" })
      .expect(204);

    await http()
      .delete(`${API}/push/subscriptions`)
      .set(authed(recipient.token))
      .send({ expoToken: "ExponentPushToken[test-token-12345]" })
      .expect(204);

    // Mutual follow so conversation is ACTIVE immediately
    await http().post(`${API}/users/${recipient.user.id}/follow`).set(authed(sender.token)).expect(200);
    await http().post(`${API}/users/${sender.user.id}/follow`).set(authed(recipient.token)).expect(200);

    // Sender creates direct conversation & sends message to recipient
    const convRes = await http()
      .post(`${API}/conversations`)
      .set(authed(sender.token))
      .send({ participantIds: [recipient.user.id] })
      .expect(201);

    await http()
      .post(`${API}/conversations/${convRes.body.id}/messages`)
      .set(authed(sender.token))
      .send({ clientId: `cid_${Date.now()}`, type: "TEXT", text: "Unread ping" })
      .expect(201);

    const unreadRes = await http()
      .get(`${API}/notifications/unread-count`)
      .set(authed(recipient.token))
      .expect(200);

    expect(unreadRes.body.messages).toBeGreaterThanOrEqual(1);
  });
});
