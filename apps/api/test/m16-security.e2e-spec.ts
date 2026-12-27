import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { S3StorageDriver } from "../src/infra/storage/s3-storage.driver";
import { generateTotpCode } from "../src/modules/auth/totp.util";
import { createTestApp } from "./create-test-app";
import { resetDatabase } from "./db";
import { registerUser, TEST_PASSWORD } from "./helpers";

const API = "/api/v1";
let app: INestApplication;

const http = () => request(app.getHttpServer());
const authed = (token: string) => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  app = await createTestApp();
  await resetDatabase(app);
});

afterAll(async () => {
  await app.close();
});

describe("M16: 2FA (TOTP) & S3 Storage Driver", () => {
  it("enables TOTP 2FA, requires code on login, verifies valid TOTP, and disables 2FA", async () => {
    const account = await registerUser(app, "totpuser");

    // Setup 2FA
    const setupRes = await http().post(`${API}/auth/2fa/setup`).set(authed(account.token)).expect(201);
    const { secret, otpauthUrl } = setupRes.body as { secret: string; otpauthUrl: string };
    expect(secret.length).toBeGreaterThanOrEqual(16);
    expect(otpauthUrl).toContain("otpauth://totp/");

    // Reject invalid code on enable
    await http().post(`${API}/auth/2fa/enable`).set(authed(account.token)).send({ code: "000000" }).expect(400);

    // Enable with valid TOTP
    const code = generateTotpCode(secret);
    const enabledRes = await http().post(`${API}/auth/2fa/enable`).set(authed(account.token)).send({ code }).expect(200);
    expect(enabledRes.body.totpEnabled).toBe(true);

    // Login without TOTP fails with TOTP_REQUIRED
    const missingCodeRes = await http()
      .post(`${API}/auth/login`)
      .send({ login: account.user.username, password: TEST_PASSWORD })
      .expect(401);
    expect(missingCodeRes.body.code).toBe("TOTP_REQUIRED");

    // Login with valid TOTP succeeds
    const validLoginRes = await http()
      .post(`${API}/auth/login`)
      .send({ login: account.user.username, password: TEST_PASSWORD, totpCode: generateTotpCode(secret) })
      .expect(200);
    expect(validLoginRes.body.accessToken).toBeTypeOf("string");

    // Disable 2FA
    const disabledRes = await http()
      .post(`${API}/auth/2fa/disable`)
      .set(authed(account.token))
      .send({ code: generateTotpCode(secret) })
      .expect(200);
    expect(disabledRes.body.totpEnabled).toBe(false);

    // Login without code works again
    await http().post(`${API}/auth/login`).send({ login: account.user.username, password: TEST_PASSWORD }).expect(200);
  });

  it("constructs S3StorageDriver upload targets cleanly", () => {
    const driver = new S3StorageDriver({
      NODE_ENV: "test",
      PORT: 3003,
      CORS_ORIGINS: [],
      DATABASE_URL: "postgresql://test:test@localhost:5432/test",
      LOG_LEVEL: "silent",
      JWT_ACCESS_SECRET: "x".repeat(32),
      ACCESS_TOKEN_TTL_SECONDS: 900,
      REFRESH_TOKEN_TTL_DAYS: 30,
      MAIL_FROM: "test@local",
      API_PUBLIC_URL: "https://api.example.com",
      STORAGE_DRIVER: "s3",
      STORAGE_LOCAL_DIR: "/tmp",
      MEDIA_PUBLIC_URL: "https://cdn.example.com",
      S3_REGION: "auto",
      VAPID_SUBJECT: "mailto:test@local",
      SEED_ON_EMPTY: false,
    });

    const target = driver.createUploadTarget("media-1", "media/u/media-1/original", "image/jpeg");
    expect(target.url).toBe("https://api.example.com/api/v1/media/media-1/upload");
    expect(target.method).toBe("PUT");
  });
});
