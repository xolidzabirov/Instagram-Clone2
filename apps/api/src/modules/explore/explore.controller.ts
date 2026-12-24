import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { exploreQuerySchema, type ExploreItem, type ExploreQuery } from "@ig/shared";
import { OptionalUser, Public, type AuthContext } from "../../common/auth/auth-context";
import { ZodQuery } from "../../common/validation/zod-decorators";
import { ExploreService } from "./explore.service";

@ApiTags("explore")
@Controller("explore")
export class ExploreController {
  constructor(private readonly explore: ExploreService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: "Explore mosaic recommendation grid" })
  getExplore(
    @OptionalUser() auth: AuthContext | null,
    @ZodQuery(exploreQuerySchema) query: ExploreQuery
  ): Promise<{ items: ExploreItem[]; nextCursor: string | null }> {
    return this.explore.getExplore(auth?.userId ?? null, query);
  }
}
