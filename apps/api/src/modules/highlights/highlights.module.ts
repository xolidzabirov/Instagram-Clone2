import { Module } from "@nestjs/common";
import { StoriesModule } from "../stories/stories.module";
import { UsersModule } from "../users/users.module";
import { HighlightPresenter } from "./highlight.presenter";
import { HighlightsController } from "./highlights.controller";
import { HighlightsService } from "./highlights.service";

@Module({
  imports: [UsersModule, StoriesModule],
  controllers: [HighlightsController],
  providers: [HighlightsService, HighlightPresenter],
  exports: [HighlightsService, HighlightPresenter],
})
export class HighlightsModule {}
