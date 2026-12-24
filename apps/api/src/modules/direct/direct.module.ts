import { Module } from "@nestjs/common";
import { RealtimeModule } from "../../infra/realtime/realtime.module";
import { PostsModule } from "../posts/posts.module";
import { UsersModule } from "../users/users.module";
import { ConversationsController, MessagesController } from "./direct.controller";
import { DirectPresenter } from "./direct.presenter";
import { DirectService } from "./direct.service";

@Module({
  imports: [UsersModule, PostsModule, RealtimeModule],
  controllers: [ConversationsController, MessagesController],
  providers: [DirectService, DirectPresenter],
  exports: [DirectService, DirectPresenter],
})
export class DirectModule {}
