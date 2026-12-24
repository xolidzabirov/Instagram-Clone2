import { Module } from "@nestjs/common";
import { PostsModule } from "../posts/posts.module";
import { AudioController } from "./audio.controller";
import { AudioPresenter } from "./audio.presenter";
import { AudioService } from "./audio.service";

@Module({
  imports: [PostsModule],
  controllers: [AudioController],
  providers: [AudioService, AudioPresenter],
  exports: [AudioService, AudioPresenter],
})
export class AudioModule {}
