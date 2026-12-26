import { Controller, Get, Param, ParseUUIDPipe, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  createLocationSchema,
  locationPostsQuerySchema,
  locationSearchQuerySchema,
  type CreateLocationInput,
  type LocationDetail,
  type LocationPostsQuery,
  type LocationSearchQuery,
  type LocationSummary,
  type Paginated,
  type PostPreview,
} from "@ig/shared";
import { OptionalUser, Public, type AuthContext } from "../../common/auth/auth-context";
import { ZodBody, ZodQuery } from "../../common/validation/zod-decorators";
import { LocationsService } from "./locations.service";

const uuid = () => new ParseUUIDPipe();

@ApiTags("locations")
@Controller("locations")
export class LocationsController {
  constructor(private readonly locationsService: LocationsService) {}

  @Public()
  @Get("search")
  @ApiOperation({ summary: "Search locations for tagging" })
  search(@ZodQuery(locationSearchQuerySchema) query: LocationSearchQuery): Promise<LocationSummary[]> {
    return this.locationsService.search(query);
  }

  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: "Find or create a location for tagging" })
  create(@ZodBody(createLocationSchema) body: CreateLocationInput): Promise<LocationSummary> {
    return this.locationsService.create(body);
  }

  @Public()
  @Get(":id")
  @ApiOperation({ summary: "Get location detail" })
  getById(@Param("id", uuid()) id: string): Promise<LocationDetail> {
    return this.locationsService.getById(id);
  }

  @Public()
  @Get(":id/posts")
  @ApiOperation({ summary: "Get top or recent posts for a location" })
  getPosts(
    @Param("id", uuid()) id: string,
    @OptionalUser() auth: AuthContext | null,
    @ZodQuery(locationPostsQuerySchema) query: LocationPostsQuery
  ): Promise<Paginated<PostPreview>> {
    return this.locationsService.getPosts(id, auth?.userId ?? null, query);
  }
}
