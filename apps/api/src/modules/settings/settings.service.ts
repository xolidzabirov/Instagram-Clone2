import { HttpStatus, Injectable } from "@nestjs/common";
import { verify } from "@node-rs/argon2";
import type { PrivacySettings, UpdatePrivacySettingsInput } from "@ig/shared";
import { AppError } from "../../common/errors/app-error";
import { PrismaService } from "../../infra/prisma/prisma.service";

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getPrivacy(userId: string): Promise<PrivacySettings> {
    const row = await this.prisma.privacySettings.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });
    return this.toDto(row);
  }

  async updatePrivacy(userId: string, input: UpdatePrivacySettingsInput): Promise<PrivacySettings> {
    const hiddenWords =
      input.hiddenWords !== undefined
        ? [...new Set(input.hiddenWords.map((w) => w.trim()).filter(Boolean))]
        : undefined;

    const row = await this.prisma.privacySettings.upsert({
      where: { userId },
      create: {
        userId,
        ...(input.allowComments !== undefined && { allowComments: input.allowComments }),
        ...(input.allowMentions !== undefined && { allowMentions: input.allowMentions }),
        ...(input.allowMessages !== undefined && { allowMessages: input.allowMessages }),
        ...(hiddenWords !== undefined && { hiddenWords }),
        ...(input.hideLikeCounts !== undefined && { hideLikeCounts: input.hideLikeCounts }),
      },
      update: {
        ...(input.allowComments !== undefined && { allowComments: input.allowComments }),
        ...(input.allowMentions !== undefined && { allowMentions: input.allowMentions }),
        ...(input.allowMessages !== undefined && { allowMessages: input.allowMessages }),
        ...(hiddenWords !== undefined && { hiddenWords }),
        ...(input.hideLikeCounts !== undefined && { hideLikeCounts: input.hideLikeCounts }),
      },
    });
    return this.toDto(row);
  }

  async deactivateAccount(userId: string, password: string): Promise<void> {
    await this.assertPassword(userId, password);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { status: "DEACTIVATED" },
      }),
      this.prisma.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  async deleteAccount(userId: string, password: string): Promise<void> {
    await this.assertPassword(userId, password);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { status: "DEACTIVATED", deletedAt: new Date() },
      }),
      this.prisma.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  private async assertPassword(userId: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true, deletedAt: true },
    });
    if (!user || user.deletedAt || !(await verify(user.passwordHash, password))) {
      throw new AppError("INVALID_PASSWORD", "Неверный пароль", HttpStatus.BAD_REQUEST);
    }
  }

  private toDto(row: {
    allowComments: PrivacySettings["allowComments"];
    allowMentions: PrivacySettings["allowMentions"];
    allowMessages: PrivacySettings["allowMessages"];
    hiddenWords: string[];
    hideLikeCounts: boolean;
  }): PrivacySettings {
    return {
      allowComments: row.allowComments,
      allowMentions: row.allowMentions,
      allowMessages: row.allowMessages,
      hiddenWords: row.hiddenWords,
      hideLikeCounts: row.hideLikeCounts,
    };
  }
}
