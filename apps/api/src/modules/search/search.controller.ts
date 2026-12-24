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
  createSearchHistorySchema,
  searchQuerySchema,
  type CreateSearchHistoryInput,
  type SearchHistoryItem,
  type SearchQuery,
  type SearchResult,
} from "@ig/shared";
import { CurrentUser, OptionalUser, Public, type AuthContext } from "../../common/auth/auth-context";
import { ZodBody, ZodQuery } from "../../common/validation/zod-decorators";
import { SearchService } from "./search.service";

const uuid = () => new ParseUUIDPipe();

@ApiTags("search")
@Controller("search")
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: "Search users, hashtags, and locations" })
  search(
    @OptionalUser() auth: AuthContext | null,
    @ZodQuery(searchQuerySchema) query: SearchQuery
  ): Promise<SearchResult> {
    return this.searchService.search(auth?.userId ?? null, query);
  }

  @Get("history")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get recent search history" })
  getHistory(@CurrentUser() auth: AuthContext): Promise<SearchHistoryItem[]> {
    return this.searchService.getHistory(auth.userId);
  }

  @Post("history")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Record a search history entry" })
  addHistory(
    @CurrentUser() auth: AuthContext,
    @ZodBody(createSearchHistorySchema) body: CreateSearchHistoryInput
  ): Promise<SearchHistoryItem> {
    return this.searchService.addHistory(auth.userId, body);
  }

  @Delete("history/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Delete a single search history item" })
  removeHistory(
    @CurrentUser() auth: AuthContext,
    @Param("id", uuid()) id: string
  ): Promise<void> {
    return this.searchService.removeHistory(auth.userId, id);
  }

  @Delete("history")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Clear entire search history" })
  clearHistory(@CurrentUser() auth: AuthContext): Promise<void> {
    return this.searchService.clearHistory(auth.userId);
  }
}
