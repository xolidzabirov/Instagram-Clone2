import "dotenv/config";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { Logger } from "nestjs-pino";
import { AppModule } from "./app.module";
import { setupApp, API_PREFIX } from "./app.setup";
import { ENV } from "./config/config.module";
import type { Env } from "./config/env";
import { PrismaService } from "./infra/prisma/prisma.service";
import { seedDatabase } from "./infra/prisma/seed-empty";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const logger = app.get(Logger);
  app.useLogger(logger);
  app.enableShutdownHooks();
  setupApp(app);

  const { PORT, SEED_ON_EMPTY } = app.get<Env>(ENV);
  await app.listen(PORT);
  logger.log(`API ready on http://localhost:${PORT}/${API_PREFIX} (docs: /api/docs)`);

  if (SEED_ON_EMPTY) {
    const prisma = app.get(PrismaService);
    void seedDatabase(prisma, { wipe: false })
      .then((summary) => {
        if (summary) logger.log(`Seeded empty database: ${JSON.stringify(summary)}`);
      })
      .catch((error) => {
        logger.error({ err: error }, "Failed to auto-seed empty database");
      });
  }
}

void bootstrap();
