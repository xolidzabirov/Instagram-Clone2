import { Module } from "@nestjs/common";
import { PostsModule } from "../posts/posts.module";
import { ExploreController } from "./explore.controller";
import { ExploreService } from "./explore.service";

@Module({
  imports: [PostsModule],
  controllers: [ExploreController],
  providers: [ExploreService],
  exports: [ExploreService],
})
export class ExploreModule {}
