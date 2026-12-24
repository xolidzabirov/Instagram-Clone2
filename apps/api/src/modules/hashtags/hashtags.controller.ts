import { Controller, Get, Param } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  hashtagPostsQuerySchema,
  type HashtagPostsQuery,
  type HashtagSummary,
  type Paginated,
  type PostPreview,
} from "@ig/shared";
import { OptionalUser, Public, type AuthContext } from "../../common/auth/auth-context";
import { ZodQuery } from "../../common/validation/zod-decorators";
import { HashtagsService } from "./hashtags.service";

@ApiTags("hashtags")
@Controller("hashtags")
export class HashtagsController {
  constructor(private readonly hashtagsService: HashtagsService) {}

  @Public()
  @Get(":name")
  @ApiOperation({ summary: "Get hashtag summary and posts count" })
  getByName(@Param("name") name: string): Promise<HashtagSummary> {
    return this.hashtagsService.getByName(name);
  }

  @Public()
  @Get(":name/posts")
  @ApiOperation({ summary: "Get top or recent posts for a hashtag" })
  getPosts(
    @Param("name") name: string,
    @OptionalUser() auth: AuthContext | null,
    @ZodQuery(hashtagPostsQuerySchema) query: HashtagPostsQuery
  ): Promise<Paginated<PostPreview>> {
    return this.hashtagsService.getPosts(name, auth?.userId ?? null, query);
  }
}
