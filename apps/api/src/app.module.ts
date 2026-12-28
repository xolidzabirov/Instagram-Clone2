import { type ExecutionContext, Injectable, Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { LoggerModule } from "nestjs-pino";
import { randomUUID } from "node:crypto";
import { HttpExceptionFilter } from "./common/filters/http-exception.filter";
import { ConfigModule, ENV } from "./config/config.module";
import type { Env } from "./config/env";
import { MailModule } from "./infra/mail/mail.module";
import { PrismaModule } from "./infra/prisma/prisma.module";
import { QueueModule } from "./infra/queue/queue.module";
import { StorageModule } from "./infra/storage/storage.module";
import { RealtimeModule } from "./infra/realtime/realtime.module";
import { AuthModule } from "./modules/auth/auth.module";
import { HealthModule } from "./modules/health/health.module";
import { MediaModule } from "./modules/media/media.module";
import { PostsModule } from "./modules/posts/posts.module";
import { CommentsModule } from "./modules/comments/comments.module";
import { StoriesModule } from "./modules/stories/stories.module";
import { HighlightsModule } from "./modules/highlights/highlights.module";
import { EngagementModule } from "./modules/engagement/engagement.module";
import { FeedModule } from "./modules/feed/feed.module";
import { TopicsModule } from "./modules/topics/topics.module";
import { ExploreModule } from "./modules/explore/explore.module";
import { SearchModule } from "./modules/search/search.module";
import { HashtagsModule } from "./modules/hashtags/hashtags.module";
import { LocationsModule } from "./modules/locations/locations.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { DirectModule } from "./modules/direct/direct.module";
import { NotesModule } from "./modules/notes/notes.module";
import { AudioModule } from "./modules/audio/audio.module";
import { ReelsModule } from "./modules/reels/reels.module";
import { SettingsModule } from "./modules/settings/settings.module";
import { ModerationModule } from "./modules/moderation/moderation.module";
import { MapModule } from "./modules/map/map.module";
import { SocialModule } from "./modules/social/social.module";
import { UsersModule } from "./modules/users/users.module";

@Injectable()
class HttpThrottlerGuard extends ThrottlerGuard {
  override canActivate(context: ExecutionContext) {
    if (context.getType() !== "http") return Promise.resolve(true);
    return super.canActivate(context);
  }
}

@Module({
  imports: [
    ConfigModule,
    LoggerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        pinoHttp: {
          level: env.LOG_LEVEL,
          genReqId: (req, res) => {
            const id = (req.headers["x-request-id"] as string | undefined) ?? randomUUID();
            res.setHeader("x-request-id", id);
            return id;
          },
          redact: ["req.headers.authorization", "req.headers.cookie", 'res.headers["set-cookie"]'],
          transport:
            env.NODE_ENV === "development"
              ? { target: "pino-pretty", options: { singleLine: true } }
              : undefined,
        },
      }),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        throttlers: [{ name: "default", ttl: 60_000, limit: 300 }],
        // e2e tests create many accounts from one IP
        skipIf: () => env.NODE_ENV === "test",
      }),
    }),
    EventEmitterModule.forRoot(),
    PrismaModule,
    MailModule,
    StorageModule,
    QueueModule,
    RealtimeModule,
    HealthModule,
    AuthModule,
    UsersModule,
    SocialModule,
    MediaModule,
    PostsModule,
    EngagementModule,
    CommentsModule,
    StoriesModule,
    HighlightsModule,
    TopicsModule,
    ExploreModule,
    SearchModule,
    HashtagsModule,
    LocationsModule,
    NotificationsModule,
    DirectModule,
    NotesModule,
    AudioModule,
    ReelsModule,
    SettingsModule,
    ModerationModule,
    MapModule,
    FeedModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: HttpThrottlerGuard },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})
export class AppModule {}
