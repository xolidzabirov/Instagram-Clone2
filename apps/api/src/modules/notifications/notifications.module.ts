import { Module } from "@nestjs/common";
import { UsersModule } from "../users/users.module";
import { NotificationPresenter } from "./notification.presenter";
import { NotificationsController } from "./notifications.controller";
import { NotificationsService } from "./notifications.service";
import { PushController } from "./push.controller";

@Module({
  imports: [UsersModule],
  controllers: [NotificationsController, PushController],
  providers: [NotificationsService, NotificationPresenter],
  exports: [NotificationsService, NotificationPresenter],
})
export class NotificationsModule {}
