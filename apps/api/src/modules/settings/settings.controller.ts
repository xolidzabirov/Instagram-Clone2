import { Controller, Delete, Get, HttpCode, HttpStatus, Patch, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  confirmAccountActionSchema,
  updatePrivacySettingsSchema,
  type ConfirmAccountActionInput,
  type PrivacySettings,
  type UpdatePrivacySettingsInput,
} from "@ig/shared";
import { CurrentUser, type AuthContext } from "../../common/auth/auth-context";
import { ZodBody } from "../../common/validation/zod-decorators";
import { SettingsService } from "./settings.service";

@ApiTags("settings")
@ApiBearerAuth()
@Controller()
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get("settings/privacy")
  @ApiOperation({ summary: "Get caller privacy settings" })
  getPrivacy(@CurrentUser() auth: AuthContext): Promise<PrivacySettings> {
    return this.settings.getPrivacy(auth.userId);
  }

  @Patch("settings/privacy")
  @ApiOperation({ summary: "Update caller privacy settings" })
  updatePrivacy(
    @CurrentUser() auth: AuthContext,
    @ZodBody(updatePrivacySettingsSchema) body: UpdatePrivacySettingsInput
  ): Promise<PrivacySettings> {
    return this.settings.updatePrivacy(auth.userId, body);
  }

  @Post("users/me/deactivate")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Deactivate account and revoke all sessions" })
  deactivate(
    @CurrentUser() auth: AuthContext,
    @ZodBody(confirmAccountActionSchema) body: ConfirmAccountActionInput
  ): Promise<void> {
    return this.settings.deactivateAccount(auth.userId, body.password);
  }

  @Delete("users/me")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Soft-delete account and revoke all sessions" })
  remove(
    @CurrentUser() auth: AuthContext,
    @ZodBody(confirmAccountActionSchema) body: ConfirmAccountActionInput
  ): Promise<void> {
    return this.settings.deleteAccount(auth.userId, body.password);
  }
}
