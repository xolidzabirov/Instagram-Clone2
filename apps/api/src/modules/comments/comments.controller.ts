import { Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { createCommentSchema, paginationSchema, type CreateCommentInput, type PaginationInput } from "@ig/shared";
import { CurrentUser, OptionalUser, Public, type AuthContext } from "../../common/auth/auth-context";
import { ZodBody, ZodQuery } from "../../common/validation/zod-decorators";
import { CommentsService } from "./comments.service";

const uuid = () => new ParseUUIDPipe();

@ApiTags("comments")
@Controller()
export class CommentsController {
  constructor(private readonly comments: CommentsService) {}

  @Public()
  @Get("posts/:id/comments")
  @ApiOperation({ summary: "Root comments: pinned first, then newest" })
  list(
    @Param("id", uuid()) postId: string,
    @OptionalUser() auth: AuthContext | null,
    @ZodQuery(paginationSchema) page: PaginationInput
  ) {
    return this.comments.list(postId, auth?.userId ?? null, page);
  }

  @Public()
  @Get("comments/:id/replies")
  @ApiOperation({ summary: "Replies of a comment, oldest first" })
  replies(
    @Param("id", uuid()) commentId: string,
    @OptionalUser() auth: AuthContext | null,
    @ZodQuery(paginationSchema) page: PaginationInput
  ) {
    return this.comments.replies(commentId, auth?.userId ?? null, page);
  }

  @Post("posts/:id/comments")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Comment, or reply with parentId (threads are one level deep)" })
  create(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) postId: string,
    @ZodBody(createCommentSchema) body: CreateCommentInput
  ) {
    return this.comments.create(auth.userId, postId, body);
  }

  @Delete("comments/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Delete: the commenter or the post author" })
  remove(@CurrentUser() auth: AuthContext, @Param("id", uuid()) commentId: string) {
    return this.comments.remove(auth.userId, commentId);
  }

  @Put("comments/:id/like")
  @ApiBearerAuth()
  like(@CurrentUser() auth: AuthContext, @Param("id", uuid()) commentId: string) {
    return this.comments.like(auth.userId, commentId);
  }

  @Delete("comments/:id/like")
  @ApiBearerAuth()
  unlike(@CurrentUser() auth: AuthContext, @Param("id", uuid()) commentId: string) {
    return this.comments.unlike(auth.userId, commentId);
  }

  @Put("comments/:id/pin")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Pin (post author only, up to 3)" })
  pin(@CurrentUser() auth: AuthContext, @Param("id", uuid()) commentId: string) {
    return this.comments.pin(auth.userId, commentId, true);
  }

  @Delete("comments/:id/pin")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  unpin(@CurrentUser() auth: AuthContext, @Param("id", uuid()) commentId: string) {
    return this.comments.pin(auth.userId, commentId, false);
  }
}
