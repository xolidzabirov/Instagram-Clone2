import { Module } from "@nestjs/common";
import { UsersModule } from "../users/users.module";
import { StoriesController } from "./stories.controller";
import { StoriesService } from "./stories.service";
import { StoryPresenter } from "./story.presenter";

@Module({
  imports: [UsersModule],
  controllers: [StoriesController],
  providers: [StoriesService, StoryPresenter],
  exports: [StoriesService, StoryPresenter],
})
export class StoriesModule {}
