import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  reelsFeedQuerySchema,
  type Paginated,
  type Post as PostEntity,
  type ReelsFeedQuery,
} from "@ig/shared";
import { OptionalUser, Public, type AuthContext } from "../../common/auth/auth-context";
import { ZodQuery } from "../../common/validation/zod-decorators";
import { ReelsService } from "./reels.service";

const uuid = () => new ParseUUIDPipe();

@ApiTags("reels")
@Controller("reels")
export class ReelsController {
  constructor(private readonly reelsService: ReelsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: "Get Reels feed (for_you or friends)" })
  getFeed(
    @OptionalUser() auth: AuthContext | null,
    @ZodQuery(reelsFeedQuerySchema) query: ReelsFeedQuery
  ): Promise<Paginated<PostEntity>> {
    return this.reelsService.getFeed(auth?.userId ?? null, query);
  }

  @Public()
  @Post(":id/view")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Record a view on a Reel" })
  async recordView(
    @Param("id", uuid()) id: string,
    @OptionalUser() auth: AuthContext | null
  ): Promise<void> {
    await this.reelsService.recordView(id, auth?.userId ?? null);
  }
}
