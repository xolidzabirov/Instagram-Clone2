import { Module } from "@nestjs/common";
import { UsersModule } from "../users/users.module";
import { MapController } from "./map.controller";
import { MapService } from "./map.service";

@Module({
  imports: [UsersModule],
  controllers: [MapController],
  providers: [MapService],
})
export class MapModule {}
