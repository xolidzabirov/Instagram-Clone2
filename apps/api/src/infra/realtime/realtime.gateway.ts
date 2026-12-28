import {
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";
import { Injectable, Logger } from "@nestjs/common";
import { TokenService } from "../../modules/auth/token.service";

interface CallOfferPayload {
  targetUserId: string;
  conversationId: string;
  callType: "audio" | "video";
  sdp: unknown;
  caller?: { id: string; username: string; fullName: string; avatar: string | null };
}

@Injectable()
@WebSocketGateway({
  namespace: "/ws",
  cors: {
    origin: "*",
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly userConnections = new Map<string, number>();

  constructor(private readonly tokens: TokenService) {}

  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token ||
        (client.handshake.headers.authorization?.startsWith("Bearer ")
          ? client.handshake.headers.authorization.slice(7)
          : null) ||
        (client.handshake.query?.token as string | undefined);

      if (!token) {
        client.disconnect(true);
        return;
      }

      const check = await this.tokens.verifyAccessToken(token);
      if (!check.valid) {
        client.disconnect(true);
        return;
      }

      const userId = check.auth.userId;
      client.data.userId = userId;
      client.data.sessionId = check.auth.sessionId;

      await client.join(`user:${userId}`);
      this.attachClientHandlers(client, userId);

      const current = this.userConnections.get(userId) ?? 0;
      this.userConnections.set(userId, current + 1);

      if (current === 0) {
        this.broadcast("presence", { userId, online: true, lastSeenAt: new Date().toISOString() });
      }

      this.logger.debug(`User ${userId} connected via WebSocket`);
    } catch (err) {
      this.logger.error("WebSocket auth error", err);
      client.disconnect(true);
    }
  }

  private attachClientHandlers(client: Socket, userId: string) {
    client.on("conversation:join", (payload: { conversationId?: string }) => {
      if (payload?.conversationId) void client.join(`conv:${payload.conversationId}`);
    });

    client.on("conversation:leave", (payload: { conversationId?: string }) => {
      if (payload?.conversationId) void client.leave(`conv:${payload.conversationId}`);
    });

    client.on("typing", (payload: { conversationId?: string; isTyping?: boolean }) => {
      if (!payload?.conversationId) return;
      this.server.to(`conv:${payload.conversationId}`).emit("typing", {
        conversationId: payload.conversationId,
        userId,
        isTyping: Boolean(payload.isTyping),
      });
    });

    client.on("call:offer", (payload: CallOfferPayload) => {
      if (!payload?.targetUserId || !payload?.conversationId) return;
      if (!this.isOnline(payload.targetUserId)) {
        this.sendToUser(userId, "call:ended", {
          fromUserId: payload.targetUserId,
          conversationId: payload.conversationId,
          reason: "offline",
        });
        return;
      }
      this.sendToUser(payload.targetUserId, "call:incoming", {
        callerId: userId,
        caller: payload.caller ?? null,
        conversationId: payload.conversationId,
        callType: payload.callType === "video" ? "video" : "audio",
        sdp: payload.sdp,
      });
    });

    client.on("call:answer", (payload: { targetUserId?: string; conversationId?: string; sdp?: unknown }) => {
      if (!payload?.targetUserId || !payload?.conversationId) return;
      this.sendToUser(payload.targetUserId, "call:answered", {
        responderId: userId,
        conversationId: payload.conversationId,
        sdp: payload.sdp,
      });
    });

    client.on("call:ice-candidate", (payload: { targetUserId?: string; conversationId?: string; candidate?: unknown }) => {
      if (!payload?.targetUserId || !payload?.conversationId) return;
      this.sendToUser(payload.targetUserId, "call:ice-candidate", {
        fromUserId: userId,
        conversationId: payload.conversationId,
        candidate: payload.candidate,
      });
    });

    client.on("call:end", (payload: { targetUserId?: string; conversationId?: string; reason?: string }) => {
      if (!payload?.targetUserId || !payload?.conversationId) return;
      this.sendToUser(payload.targetUserId, "call:ended", {
        fromUserId: userId,
        conversationId: payload.conversationId,
        reason: payload.reason ?? "hangup",
      });
    });
  }

  handleDisconnect(client: Socket) {
    const userId = client.data?.userId as string | undefined;
    if (!userId) return;

    const current = this.userConnections.get(userId) ?? 1;
    if (current <= 1) {
      this.userConnections.delete(userId);
      this.broadcast("presence", { userId, online: false, lastSeenAt: new Date().toISOString() });
    } else {
      this.userConnections.set(userId, current - 1);
    }

    this.logger.debug(`User ${userId} disconnected from WebSocket`);
  }

  sendToUser(userId: string, event: string, payload: unknown) {
    if (!this.server) return;
    this.server.to(`user:${userId}`).emit(event, payload);
  }

  sendToConversation(conversationId: string, event: string, payload: unknown) {
    if (!this.server) return;
    this.server.to(`conv:${conversationId}`).emit(event, payload);
  }

  broadcast(event: string, payload: unknown) {
    if (!this.server) return;
    this.server.emit(event, payload);
  }

  sendUnread(userId: string, unread: { notifications: number; messages: number }) {
    this.sendToUser(userId, "notification:unread", unread);
  }

  isOnline(userId: string): boolean {
    return (this.userConnections.get(userId) ?? 0) > 0;
  }
}
