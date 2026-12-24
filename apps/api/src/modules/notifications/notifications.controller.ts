import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  paginationSchema,
  updateNotificationSettingsSchema,
  type Notification,
  type NotificationSettings,
  type Paginated,
  type PaginationInput,
  type UnreadCounts,
  type UpdateNotificationSettingsInput,
} from "@ig/shared";
import { CurrentUser, type AuthContext } from "../../common/auth/auth-context";
import { ZodBody, ZodQuery } from "../../common/validation/zod-decorators";
import { NotificationsService } from "./notifications.service";

@ApiTags("notifications")
@ApiBearerAuth()
@Controller("notifications")
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: "List notifications" })
  list(
    @CurrentUser() auth: AuthContext,
    @ZodQuery(paginationSchema) page: PaginationInput
  ): Promise<Paginated<Notification>> {
    return this.notifications.list(auth.userId, page);
  }

  @Get("unread-count")
  @ApiOperation({ summary: "Get count of unread notifications and messages" })
  unreadCount(@CurrentUser() auth: AuthContext): Promise<UnreadCounts> {
    return this.notifications.getUnreadCount(auth.userId);
  }

  @Post("read")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Mark all notifications as read" })
  markRead(@CurrentUser() auth: AuthContext): Promise<void> {
    return this.notifications.markAllRead(auth.userId);
  }

  @Get("settings")
  @ApiOperation({ summary: "Get notification preferences" })
  getSettings(@CurrentUser() auth: AuthContext): Promise<NotificationSettings> {
    return this.notifications.getSettings(auth.userId);
  }

  @Patch("settings")
  @ApiOperation({ summary: "Update notification preferences" })
  updateSettings(
    @CurrentUser() auth: AuthContext,
    @ZodBody(updateNotificationSettingsSchema) body: UpdateNotificationSettingsInput
  ): Promise<NotificationSettings> {
    return this.notifications.updateSettings(auth.userId, body);
  }
}
