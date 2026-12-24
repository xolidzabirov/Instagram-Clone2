import { Controller, Get, Param, ParseUUIDPipe, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  adminReportsQuerySchema,
  createReportSchema,
  resolveReportSchema,
  type AdminReportsQuery,
  type CreateReportInput,
  type Paginated,
  type ReportItem,
  type ResolveReportInput,
} from "@ig/shared";
import { CurrentUser, type AuthContext } from "../../common/auth/auth-context";
import { ZodBody, ZodQuery } from "../../common/validation/zod-decorators";
import { ModerationService } from "./moderation.service";

@ApiTags("moderation")
@ApiBearerAuth()
@Controller()
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @Post("reports")
  @ApiOperation({ summary: "Report a post, comment, user, message, or story" })
  create(
    @CurrentUser() auth: AuthContext,
    @ZodBody(createReportSchema) body: CreateReportInput
  ): Promise<ReportItem> {
    return this.moderation.createReport(auth.userId, body);
  }

  @Get("admin/reports")
  @ApiOperation({ summary: "List moderation reports (ADMIN only)" })
  list(
    @CurrentUser() auth: AuthContext,
    @ZodQuery(adminReportsQuerySchema) query: AdminReportsQuery
  ): Promise<Paginated<ReportItem>> {
    return this.moderation.listReports(auth.userId, query);
  }

  @Post("admin/reports/:id/resolve")
  @ApiOperation({ summary: "Resolve a report with HIDE, BAN_USER, or REJECT (ADMIN only)" })
  resolve(
    @CurrentUser() auth: AuthContext,
    @Param("id", new ParseUUIDPipe()) id: string,
    @ZodBody(resolveReportSchema) body: ResolveReportInput
  ): Promise<ReportItem> {
    return this.moderation.resolveReport(auth.userId, id, body);
  }
}
