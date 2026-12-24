import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  createHighlightSchema,
  updateHighlightSchema,
  type CreateHighlightInput,
  type UpdateHighlightInput,
} from "@ig/shared";
import { CurrentUser, OptionalUser, Public, type AuthContext } from "../../common/auth/auth-context";
import { ZodBody } from "../../common/validation/zod-decorators";
import { HighlightsService } from "./highlights.service";

const uuid = () => new ParseUUIDPipe();

@ApiTags("highlights")
@Controller()
export class HighlightsController {
  constructor(private readonly highlights: HighlightsService) {}

  @Public()
  @Get("users/:userId/highlights")
  @ApiOperation({ summary: "List user's highlights" })
  list(@Param("userId", uuid()) userId: string, @OptionalUser() auth: AuthContext | null) {
    return this.highlights.list(userId, auth?.userId ?? null);
  }

  @Public()
  @Get("highlights/:id")
  @ApiOperation({ summary: "Get highlight details and stories" })
  detail(@Param("id", uuid()) id: string, @OptionalUser() auth: AuthContext | null) {
    return this.highlights.detail(id, auth?.userId ?? null);
  }

  @Post("highlights")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Create a highlight from your stories" })
  create(@CurrentUser() auth: AuthContext, @ZodBody(createHighlightSchema) body: CreateHighlightInput) {
    return this.highlights.create(auth.userId, body);
  }

  @Patch("highlights/:id")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Update a highlight (title, cover, stories)" })
  update(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string,
    @ZodBody(updateHighlightSchema) body: UpdateHighlightInput
  ) {
    return this.highlights.update(auth.userId, id, body);
  }

  @Delete("highlights/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Delete a highlight" })
  remove(@CurrentUser() auth: AuthContext, @Param("id", uuid()) id: string) {
    return this.highlights.remove(auth.userId, id);
  }
}
