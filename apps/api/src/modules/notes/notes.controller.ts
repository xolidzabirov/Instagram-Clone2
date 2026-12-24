import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  createNoteSchema,
  type CreateNoteInput,
  type NoteItem,
} from "@ig/shared";
import { CurrentUser, type AuthContext } from "../../common/auth/auth-context";
import { ZodBody } from "../../common/validation/zod-decorators";
import { NotesService } from "./notes.service";

const uuid = () => new ParseUUIDPipe();

@ApiTags("notes")
@ApiBearerAuth()
@Controller("notes")
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  @Get()
  @ApiOperation({ summary: "Get friends notes and own note" })
  getNotes(@CurrentUser() auth: AuthContext): Promise<NoteItem[]> {
    return this.notesService.getNotes(auth.userId);
  }

  @Post()
  @ApiOperation({ summary: "Create or replace own note (valid for 24 hours)" })
  createNote(
    @CurrentUser() auth: AuthContext,
    @ZodBody(createNoteSchema) body: CreateNoteInput
  ): Promise<NoteItem> {
    return this.notesService.createNote(auth.userId, body);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete own note" })
  async deleteOwnNote(@CurrentUser() auth: AuthContext): Promise<void> {
    await this.notesService.deleteNote(auth.userId);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete note by id" })
  async deleteNote(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string
  ): Promise<void> {
    await this.notesService.deleteNote(auth.userId, id);
  }
}
