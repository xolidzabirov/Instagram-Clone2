import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { mapPostsQuerySchema, type MapPostMarker, type MapPostsQuery } from "@ig/shared";
import { OptionalUser, Public, type AuthContext } from "../../common/auth/auth-context";
import { ZodQuery } from "../../common/validation/zod-decorators";
import { MapService } from "./map.service";

@ApiTags("map")
@Controller("map")
export class MapController {
  constructor(private readonly mapService: MapService) {}

  @Public()
  @Get("posts")
  @ApiOperation({ summary: "Posts with locations inside bounding box" })
  posts(
    @OptionalUser() auth: AuthContext | null,
    @ZodQuery(mapPostsQuerySchema) query: MapPostsQuery
  ): Promise<MapPostMarker[]> {
    return this.mapService.getPosts(auth?.userId ?? null, query);
  }
}
