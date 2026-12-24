import { Controller, Get, Param, ParseUUIDPipe } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  audioPostsQuerySchema,
  audioSearchQuerySchema,
  type AudioDetail,
  type AudioPostsQuery,
  type AudioSearchQuery,
  type AudioSummary,
  type Paginated,
  type PostPreview,
} from "@ig/shared";
import { OptionalUser, Public, type AuthContext } from "../../common/auth/auth-context";
import { ZodQuery } from "../../common/validation/zod-decorators";
import { AudioService } from "./audio.service";

const uuid = () => new ParseUUIDPipe();

@ApiTags("audio")
@Controller("audio")
export class AudioController {
  constructor(private readonly audioService: AudioService) {}

  @Public()
  @Get("search")
  @ApiOperation({ summary: "Search audio tracks" })
  search(@ZodQuery(audioSearchQuerySchema) query: AudioSearchQuery): Promise<AudioSummary[]> {
    return this.audioService.search(query);
  }

  @Public()
  @Get(":id")
  @ApiOperation({ summary: "Get audio details" })
  getById(@Param("id", uuid()) id: string): Promise<AudioDetail> {
    return this.audioService.getById(id);
  }

  @Public()
  @Get(":id/posts")
  @ApiOperation({ summary: "Get top posts using this audio" })
  getPosts(
    @Param("id", uuid()) id: string,
    @OptionalUser() auth: AuthContext | null,
    @ZodQuery(audioPostsQuerySchema) query: AudioPostsQuery
  ): Promise<Paginated<PostPreview>> {
    return this.audioService.getPosts(id, auth?.userId ?? null, query);
  }
}
