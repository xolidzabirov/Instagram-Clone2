import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";
import { ReconcileService } from "./reconcile.service";

@Module({
  controllers: [HealthController],
  providers: [ReconcileService],
})
export class HealthModule {}
