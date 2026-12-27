import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  deletePushSubscriptionSchema,
  pushSubscriptionSchema,
  type DeletePushSubscriptionInput,
  type PushSubscriptionInput,
} from "@ig/shared";
import { CurrentUser, Public, type AuthContext } from "../../common/auth/auth-context";
import { ZodBody } from "../../common/validation/zod-decorators";
import { NotificationsService } from "./notifications.service";

@ApiTags("push")
@Controller("push")
export class PushController {
  constructor(private readonly notifications: NotificationsService) {}

  @Public()
  @Get("vapid-key")
  @ApiOperation({ summary: "Get Web Push VAPID public key if configured" })
  getVapidKey(): { publicKey: string | null } {
    return { publicKey: this.notifications.getVapidPublicKey() };
  }

  @Post("subscriptions")
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Register an Expo or Web Push subscription" })
  register(
    @CurrentUser() auth: AuthContext,
    @ZodBody(pushSubscriptionSchema) body: PushSubscriptionInput
  ): Promise<void> {
    return this.notifications.registerPushSubscription(auth.userId, body);
  }

  @Delete("subscriptions")
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Remove an Expo or Web Push subscription" })
  unregister(
    @CurrentUser() auth: AuthContext,
    @Body() raw: DeletePushSubscriptionInput
  ): Promise<void> {
    const parsed = deletePushSubscriptionSchema.parse(raw ?? {});
    return this.notifications.unregisterPushSubscription(auth.userId, parsed);
  }
}
