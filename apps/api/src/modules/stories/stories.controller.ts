import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  createStorySchema,
  paginationSchema,
  storyReactionSchema,
  storyReplySchema,
  type CreateStoryInput,
  type PaginationInput,
  type StoryReactionInput,
  type StoryReplyInput,
} from "@ig/shared";
import { CurrentUser, type AuthContext } from "../../common/auth/auth-context";
import { ZodBody, ZodQuery } from "../../common/validation/zod-decorators";
import { StoriesService } from "./stories.service";

const uuid = () => new ParseUUIDPipe();

@ApiTags("stories")
@ApiBearerAuth()
@Controller("stories")
export class StoriesController {
  constructor(private readonly stories: StoriesService) {}

  @Get("tray")
  @ApiOperation({ summary: "Story tray for the signed-in user" })
  tray(@CurrentUser() auth: AuthContext) {
    return this.stories.tray(auth.userId);
  }

  @Get("archive")
  @ApiOperation({ summary: "Your expired and active stories archive" })
  archive(@CurrentUser() auth: AuthContext, @ZodQuery(paginationSchema) page: PaginationInput) {
    return this.stories.archive(auth.userId, page);
  }

  @Get("users/:userId")
  @ApiOperation({ summary: "Active stories of a user" })
  userStories(@CurrentUser() auth: AuthContext, @Param("userId", uuid()) userId: string) {
    return this.stories.userStories(userId, auth.userId);
  }

  @Post()
  @ApiOperation({ summary: "Create a story" })
  create(@CurrentUser() auth: AuthContext, @ZodBody(createStorySchema) body: CreateStoryInput) {
    return this.stories.create(auth.userId, body);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete a story (author only)" })
  remove(@CurrentUser() auth: AuthContext, @Param("id", uuid()) storyId: string) {
    return this.stories.remove(auth.userId, storyId);
  }

  @Post(":id/view")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Mark a story as viewed" })
  view(@CurrentUser() auth: AuthContext, @Param("id", uuid()) storyId: string) {
    return this.stories.recordView(auth.userId, storyId);
  }

  @Put(":id/reaction")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "React to a story" })
  react(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) storyId: string,
    @ZodBody(storyReactionSchema) body: StoryReactionInput
  ) {
    return this.stories.react(auth.userId, storyId, body.emoji);
  }

  @Post(":id/reply")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Reply to a story" })
  reply(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) storyId: string,
    @ZodBody(storyReplySchema) body: StoryReplyInput
  ) {
    return this.stories.reply(auth.userId, storyId, body.text);
  }

  @Get(":id/viewers")
  @ApiOperation({ summary: "List viewers of your story" })
  viewers(@CurrentUser() auth: AuthContext, @Param("id", uuid()) storyId: string) {
    return this.stories.viewers(auth.userId, storyId);
  }
}
