import { Global, Module } from "@nestjs/common";
import { ENV } from "../../config/config.module";
import type { Env } from "../../config/env";
import { LocalStorageDriver } from "./local-storage.driver";
import { MediaUrlService } from "./media-url.service";
import { S3StorageDriver } from "./s3-storage.driver";
import { StorageDriver } from "./storage.driver";

@Global()
@Module({
  providers: [
    MediaUrlService,
    LocalStorageDriver,
    S3StorageDriver,
    {
      provide: StorageDriver,
      inject: [ENV, LocalStorageDriver, S3StorageDriver],
      useFactory: (env: Env, local: LocalStorageDriver, s3: S3StorageDriver) =>
        env.STORAGE_DRIVER === "s3" ? s3 : local,
    },
  ],
  exports: [MediaUrlService, StorageDriver, LocalStorageDriver],
})
export class StorageModule {}
