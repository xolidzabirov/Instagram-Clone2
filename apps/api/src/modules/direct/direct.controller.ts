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
  Put,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  addConversationMembersSchema,
  createConversationSchema,
  editMessageSchema,
  getConversationsQuerySchema,
  getMessagesQuerySchema,
  markReadSchema,
  messageReactionSchema,
  sendMessageSchema,
  translateMessageSchema,
  updateConversationSchema,
  type AddConversationMembersInput,
  type ConversationDetail,
  type ConversationPreview,
  type CreateConversationInput,
  type EditMessageInput,
  type GetConversationsQuery,
  type GetMessagesQuery,
  type MarkReadInput,
  type MessageItem,
  type MessageReactionInput,
  type Paginated,
  type SendMessageInput,
  type TranslateMessageInput,
  type UpdateConversationInput,
} from "@ig/shared";
import { CurrentUser, type AuthContext } from "../../common/auth/auth-context";
import { ZodBody, ZodQuery } from "../../common/validation/zod-decorators";
import { DirectService } from "./direct.service";

const uuid = () => new ParseUUIDPipe();

@ApiTags("conversations")
@ApiBearerAuth()
@Controller("conversations")
export class ConversationsController {
  constructor(private readonly directService: DirectService) {}

  @Get()
  @ApiOperation({ summary: "List user conversations" })
  list(
    @CurrentUser() auth: AuthContext,
    @ZodQuery(getConversationsQuerySchema) query: GetConversationsQuery
  ): Promise<Paginated<ConversationPreview>> {
    return this.directService.listConversations(auth.userId, query);
  }

  @Post()
  @ApiOperation({ summary: "Create or get 1-on-1 direct or create group conversation" })
  create(
    @CurrentUser() auth: AuthContext,
    @ZodBody(createConversationSchema) body: CreateConversationInput
  ): Promise<ConversationPreview> {
    return this.directService.createConversation(auth.userId, body);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get conversation detail" })
  get(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string
  ): Promise<ConversationDetail> {
    return this.directService.getConversation(auth.userId, id);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update conversation or member preferences" })
  update(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string,
    @ZodBody(updateConversationSchema) body: UpdateConversationInput
  ): Promise<ConversationPreview> {
    return this.directService.updateConversation(auth.userId, id, body);
  }

  @Post(":id/members")
  @ApiOperation({ summary: "Add members to group conversation" })
  addMembers(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string,
    @ZodBody(addConversationMembersSchema) body: AddConversationMembersInput
  ): Promise<ConversationDetail> {
    return this.directService.addMembers(auth.userId, id, body);
  }

  @Delete(":id/members/me")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Leave group conversation" })
  async leave(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string
  ): Promise<void> {
    await this.directService.leaveConversation(auth.userId, id);
  }

  @Post(":id/accept")
  @ApiOperation({ summary: "Accept message request" })
  accept(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string
  ): Promise<ConversationPreview> {
    return this.directService.acceptRequest(auth.userId, id);
  }

  @Get(":id/messages")
  @ApiOperation({ summary: "Get conversation messages backward in time" })
  getMessages(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string,
    @ZodQuery(getMessagesQuerySchema) query: GetMessagesQuery
  ): Promise<Paginated<MessageItem>> {
    return this.directService.getMessages(auth.userId, id, query);
  }

  @Post(":id/messages")
  @ApiOperation({ summary: "Send a message to conversation" })
  sendMessage(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string,
    @ZodBody(sendMessageSchema) body: SendMessageInput
  ): Promise<MessageItem> {
    return this.directService.sendMessage(auth.userId, id, body);
  }

  @Post(":id/read")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Mark conversation messages read up to messageId" })
  async markRead(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string,
    @ZodBody(markReadSchema) body: MarkReadInput
  ): Promise<void> {
    await this.directService.markRead(auth.userId, id, body.messageId);
  }
}

@ApiTags("messages")
@ApiBearerAuth()
@Controller("messages")
export class MessagesController {
  constructor(private readonly directService: DirectService) {}

  @Patch(":id")
  @ApiOperation({ summary: "Edit message within 15 minutes" })
  edit(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string,
    @ZodBody(editMessageSchema) body: EditMessageInput
  ): Promise<MessageItem> {
    return this.directService.editMessage(auth.userId, id, body.text);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Unsend message" })
  delete(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string
  ): Promise<MessageItem> {
    return this.directService.deleteMessage(auth.userId, id);
  }

  @Put(":id/reaction")
  @ApiOperation({ summary: "Add or update emoji reaction on message" })
  react(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string,
    @ZodBody(messageReactionSchema) body: MessageReactionInput
  ): Promise<MessageItem> {
    return this.directService.reactToMessage(auth.userId, id, body.emoji);
  }

  @Delete(":id/reaction")
  @ApiOperation({ summary: "Remove reaction from message" })
  removeReaction(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string
  ): Promise<MessageItem> {
    return this.directService.removeReaction(auth.userId, id);
  }

  @Post(":id/translate")
  @ApiOperation({ summary: "Translate a Direct message" })
  translate(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string,
    @ZodBody(translateMessageSchema) body: TranslateMessageInput
  ) {
    return this.directService.translateMessage(auth.userId, id, body.targetLang);
  }
}
