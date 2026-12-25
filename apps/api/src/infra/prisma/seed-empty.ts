import { hash } from "@node-rs/argon2";
import { v7 as uuidv7 } from "uuid";
import {
  AspectRatio,
  ConversationType,
  FollowStatus,
  MediaPurpose,
  MediaStatus,
  MediaType,
  MessageType,
  NotificationType,
  PostType,
  PrismaClient,
  StoryAudience,
  type Prisma,
} from "../../generated/prisma/client";

const TOPICS = [
  { slug: "travel", nameRu: "Путешествия", nameEn: "Travel", tags: ["travel", "wanderlust", "mountains", "explore"] },
  { slug: "food", nameRu: "Еда", nameEn: "Food", tags: ["food", "foodie", "coffee", "breakfast"] },
  { slug: "code", nameRu: "Программирование", nameEn: "Coding", tags: ["coding", "javascript", "nextjs", "webdev"] },
  { slug: "design", nameRu: "Дизайн", nameEn: "Design", tags: ["design", "uiux", "typography", "minimal"] },
  { slug: "nature", nameRu: "Природа", nameEn: "Nature", tags: ["nature", "sunset", "forest", "ocean"] },
  { slug: "architecture", nameRu: "Архитектура", nameEn: "Architecture", tags: ["architecture", "city", "interior"] },
  { slug: "art", nameRu: "Искусство", nameEn: "Art", tags: ["art", "illustration", "painting"] },
  { slug: "fitness", nameRu: "Спорт", nameEn: "Fitness", tags: ["fitness", "running", "workout"] },
  { slug: "music", nameRu: "Музыка", nameEn: "Music", tags: ["music", "guitar", "concert"] },
  { slug: "fashion", nameRu: "Мода", nameEn: "Fashion", tags: ["fashion", "style", "ootd"] },
  { slug: "cars", nameRu: "Авто", nameEn: "Cars", tags: ["cars", "roadtrip"] },
  { slug: "pets", nameRu: "Питомцы", nameEn: "Pets", tags: ["pets", "cats", "dogs"] },
] as const;

const PHOTOS: Record<(typeof TOPICS)[number]["slug"], string[]> = {
  travel: [
    "1506744038136-46273834b3fb",
    "1469474968028-56623f02e42e",
    "1476514525535-07fb3b4ae5f1",
    "1464822759023-fed622ff2c3b",
    "1501785888041-af3ef285b470",
    "1519681393784-d120267933ba",
  ],
  food: [
    "1504674900247-0877df9cc836",
    "1512621776951-a57141f2eefd",
    "1493770348161-369560ae357d",
    "1495474472287-4d71bcdd2085",
    "1540189549336-e6e99c3679fe",
    "1565299624946-b28f40a0ae38",
    "1414235077428-338989a2e8c0",
  ],
  code: [
    "1498050108023-c5249f4df085",
    "1517694712202-14dd9538aa97",
    "1555066931-4365d14bab8c",
    "1461749280684-dccba630e2f6",
    "1515879218367-8466d910aaa4",
  ],
  design: [
    "1561070791-2526d30994b5",
    "1558655146-9f40138edfeb",
    "1586717791821-3f44a563fa4c",
    "1618005182384-a83a8bd57fbe",
  ],
  nature: [
    "1470071459604-3b5ec3a7fe05",
    "1441974231531-c6227db76b6e",
    "1472214103451-9374bd1c798e",
    "1500530855697-b586d89ba3ee",
    "1507525428034-b723cf961d3e",
    "1433086966358-54859d0ed716",
  ],
  architecture: [
    "1487958449943-2429e8be8625",
    "1486406146926-c627a92ad1ab",
    "1449824913935-59a10b8d2000",
    "1519501025264-65ba15a82390",
    "1618221195710-dd6b41faaea6",
  ],
  art: [
    "1541961017774-22349e4a1262",
    "1579783902614-a3fb3927b6a5",
    "1513364776144-60967b0f800f",
  ],
  fitness: [
    "1476480862126-209bfaa8edc8",
    "1574629810360-7efbbe195018",
    "1542291026-7eec264c27ff",
  ],
  music: [
    "1511379938547-c1f69419868d",
    "1510915361894-db8b60106cb1",
    "1505740420928-5e560c06d30e",
  ],
  fashion: [
    "1523275335684-37898b6baf30",
    "1526170375885-4d8ecf77b99f",
    "1542291026-7eec264c27ff",
  ],
  cars: [
    "1494976388531-d1058494cdd8",
    "1503376780353-7e6692767b70",
    "1492144534655-ae79c964c9d7",
  ],
  pets: [
    "1514888286974-6c03e2ca1dba",
    "1543466835-00a7907e9de1",
    "1518791841217-8f162f1e1131",
    "1587300003388-59208cc962cb",
  ],
};

const LOCATIONS = [
  { name: "Душанбе", city: "Душанбе", country: "Таджикистан", lat: 38.5598, lng: 68.787 },
  { name: "Памир", city: "Хорог", country: "Таджикистан", lat: 37.4897, lng: 71.5531 },
  { name: "Искандеркуль", city: "Согдийская область", country: "Таджикистан", lat: 39.0767, lng: 68.3714 },
  { name: "Самарканд", city: "Самарканд", country: "Узбекистан", lat: 39.6542, lng: 66.9597 },
  { name: "Алматы", city: "Алматы", country: "Казахстан", lat: 43.2389, lng: 76.8897 },
  { name: "Москва-Сити", city: "Москва", country: "Россия", lat: 55.7494, lng: 37.5376 },
  { name: "Стамбул, Галатская башня", city: "Стамбул", country: "Турция", lat: 41.0256, lng: 28.9742 },
  { name: "Дубай Марина", city: "Дубай", country: "ОАЭ", lat: 25.0805, lng: 55.1403 },
  { name: "Тбилиси", city: "Тбилиси", country: "Грузия", lat: 41.7151, lng: 44.8271 },
  { name: "Баку, Старый город", city: "Баку", country: "Азербайджан", lat: 40.3667, lng: 49.8352 },
];

const FIRST_NAMES = [
  "Алекс", "Сара", "Камила", "Фаррух", "Мадина", "Джон", "Елена", "Тимур", "Нигина", "Рустам",
  "Зарина", "Давид", "Амир", "Лейла", "Иван", "Мария", "Сухроб", "Анна", "Бехруз", "Дилноза",
  "Максим", "Сабина", "Шахзод", "Вера", "Азиз", "Ольга", "Комрон", "Алия", "Умед", "Сора",
  "Далер", "Гульнора", "Парвиз", "Малика", "Карим", "Тахмина", "Джавид", "Ситора", "Нозанин", "Шерзод",
];
const HANDLES = [
  "alex_dev", "sarah_design", "kamila.travels", "farrukh.codes", "madina_art", "john_doe",
  "elena.photo", "timur_fit", "nigina.food", "rustam.cars", "zarina_style", "david.music",
  "amir.arch", "leila.pets", "ivan_nature", "maria.ui", "suhrob.dev", "anna.coffee",
  "behruz_runs", "dilnoza.design", "max_shots", "sabina.ootd", "shahzod.trip", "vera.paints",
  "aziz.beats", "olga_minimal", "komron.city", "aliya.sunset", "umed_tj", "sora.travel",
  "daler.tech", "gulnora.art", "parviz.shots", "malika.design", "karim.auto", "tahmina.reads",
  "javid.sport", "sitora.nature", "nozanin.cook", "sherzod.dev",
];
const REEL_VIDEOS = [
  { url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4", durationMs: 6000, title: "Spring Breeze", artist: "Ambient Sound" },
  { url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/friday.mp4", durationMs: 8000, title: "City Lights", artist: "Lo-Fi Studio" },
  { url: "https://www.w3schools.com/html/mov_bbb.mp4", durationMs: 10000, title: "Sunny Morning", artist: "Acoustic Waves" },
  { url: "https://media.w3.org/2010/05/bunny/trailer.mp4", durationMs: 12000, title: "Golden Horizon", artist: "Chillhop Beats" },
] as const;

const BIOS = [
  "📍 Душанбе • Делюсь моментами",
  "Fullstack developer ⚡ React • Node • TypeScript",
  "Путешествую и снимаю ✈️📸",
  "UI/UX дизайнер • Минимализм — это стиль жизни",
  "Кофе, книги и хорошая музыка ☕🎧",
  "Спорт каждый день 💪",
  "Рисую то, что вижу 🎨",
  "",
];
const CAPTION_STARTS = [
  "Отличный день!",
  "Не мог(-ла) пройти мимо этого вида",
  "Новый проект готов 🚀",
  "Тот самый момент ✨",
  "Выходные удались",
  "Просто оставлю это здесь",
  "Вдохновение повсюду",
  "Сохраняйте, чтобы не потерять 📌",
  "Golden hour 🌅",
  "Маленькие радости",
];
const COMMENTS = [
  "Очень красиво! 😍", "Вау 🔥🔥🔥", "Где это?", "Шикарный кадр 👏", "Хочу туда!",
  "Супер 👍", "Вдохновляет ✨", "Это просто огонь", "Класс!", "Какая камера?",
  "Обожаю такие места", "❤️❤️❤️", "Очень стильно", "Сохранил(-а) себе", "Красота!",
];
const REPLIES = ["Спасибо! ❤️", "Согласен(-на) 😄", "Да, очень!", "Спасибо, рад(-а) что понравилось 🙏"];
const MESSAGES = [
  "Привет! Как дела?", "Видел(-а) твой последний пост 🔥", "Где это снимал(-а)?",
  "Давай встретимся на выходных", "Отправь, пожалуйста, ту фотку", "Ахах, точно 😂",
  "Ок, договорились 👍", "Спасибо!",
];
const CLEAN_AVATAR_IDS = [
  "1506744038136-46273834b3fb",
  "1464822759023-fed622ff2c3b",
  "1618005182384-a83a8bd57fbe",
  "1470071459604-3b5ec3a7fe05",
  "1555066931-4365d14bab8c",
  "1514888286974-6c03e2ca1dba",
  "1523275335684-37898b6baf30",
  "1505740420928-5e560c06d30e",
  "1494976388531-d1058494cdd8",
  "1541961017774-22349e4a1262",
  "1486406146926-c627a92ad1ab",
  "1507525428034-b723cf961d3e",
];

function createRng() {
  let rngState = 20261028;
  const random = () => {
    rngState |= 0;
    rngState = (rngState + 0x6d2b79f5) | 0;
    let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => Math.floor(random() * (max - min + 1)) + min;
  const pick = <T>(items: readonly T[]): T => items[int(0, items.length - 1)]!;
  const sample = <T>(items: readonly T[], count: number): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = int(0, i);
      [copy[i], copy[j]] = [copy[j]!, copy[i]!];
    }
    return copy.slice(0, Math.min(count, copy.length));
  };
  const chance = (probability: number) => random() < probability;
  return { int, pick, sample, chance };
}

function imageMedia(
  ownerId: string,
  photoId: string,
  width: number,
  height: number,
  createdAt: Date,
  purpose: MediaPurpose = MediaPurpose.POST
): Prisma.MediaCreateManyInput {
  const url = (w: number) =>
    `https://images.unsplash.com/photo-${photoId}?w=${w}&h=${Math.round((w * height) / width)}&fit=crop&auto=format&q=80`;
  return {
    id: uuidv7({ msecs: createdAt.getTime() }),
    ownerId,
    type: MediaType.IMAGE,
    purpose,
    status: MediaStatus.READY,
    originalKey: `seed/${photoId}/${createdAt.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    variants: { "1080": url(1080), "640": url(640), "320": url(320) },
    width,
    height,
    mime: "image/jpeg",
    sizeBytes: 250_000,
    createdAt,
  };
}

function videoMedia(
  ownerId: string,
  videoUrl: string,
  durationMs: number,
  posterPhotoId: string,
  createdAt: Date,
  purpose: MediaPurpose = MediaPurpose.REEL
): Prisma.MediaCreateManyInput {
  const poster = (w: number) =>
    `https://images.unsplash.com/photo-${posterPhotoId}?w=${w}&h=${Math.round((w * 16) / 9)}&fit=crop&auto=format&q=80`;
  return {
    id: uuidv7({ msecs: createdAt.getTime() }),
    ownerId,
    type: MediaType.VIDEO,
    purpose,
    status: MediaStatus.READY,
    originalKey: `seed/video/${posterPhotoId}/${createdAt.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    variants: { mp4: videoUrl, poster: poster(1080), poster640: poster(640), poster320: poster(320) },
    width: 1080,
    height: 1920,
    durationMs,
    mime: "video/mp4",
    sizeBytes: 1_200_000,
    createdAt,
  };
}

async function insertBatches<T>(rows: T[], size: number, fn: (chunk: T[]) => Promise<unknown>) {
  for (let i = 0; i < rows.length; i += size) {
    await fn(rows.slice(i, i + size));
  }
}

async function wipeDatabase(prisma: PrismaClient) {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} CASCADE`);
}

async function recomputeCounters(prisma: PrismaClient) {
  await prisma.$executeRaw`
    UPDATE users u SET
      "postsCount"     = (SELECT count(*) FROM posts p WHERE p."authorId" = u.id AND p."deletedAt" IS NULL AND NOT p."isArchived"),
      "followersCount" = (SELECT count(*) FROM follows f WHERE f."followingId" = u.id AND f.status = 'ACCEPTED'),
      "followingCount" = (SELECT count(*) FROM follows f WHERE f."followerId" = u.id AND f.status = 'ACCEPTED')`;
  await prisma.$executeRaw`
    UPDATE posts p SET
      "likesCount"    = (SELECT count(*) FROM post_likes l WHERE l."postId" = p.id),
      "commentsCount" = (SELECT count(*) FROM comments c WHERE c."postId" = p.id AND c."deletedAt" IS NULL),
      "savesCount"    = (SELECT count(*) FROM saved_posts s WHERE s."postId" = p.id),
      "repostsCount"  = (SELECT count(*) FROM reposts r WHERE r."postId" = p.id)`;
  await prisma.$executeRaw`
    UPDATE comments c SET
      "likesCount"   = (SELECT count(*) FROM comment_likes l WHERE l."commentId" = c.id),
      "repliesCount" = (SELECT count(*) FROM comments r WHERE r."parentId" = c.id AND r."deletedAt" IS NULL)`;
  await prisma.$executeRaw`
    UPDATE hashtags h SET "postsCount" = (SELECT count(*) FROM post_hashtags ph WHERE ph."hashtagId" = h.id)`;
  await prisma.$executeRaw`
    UPDATE locations l SET "postsCount" = (SELECT count(*) FROM posts p WHERE p."locationId" = l.id)`;
  await prisma.$executeRaw`
    UPDATE collections c SET "coverPostId" = (
      SELECT s."postId" FROM saved_posts s WHERE s."collectionId" = c.id ORDER BY s."createdAt" DESC LIMIT 1
    )`;
}

export async function seedDatabase(prisma: PrismaClient, options: { wipe: boolean }) {
  if (!options.wipe) {
    const existingPosts = await prisma.post.count();
    if (existingPosts > 0) return null;
  } else {
    await wipeDatabase(prisma);
  }

  const { int, pick, sample, chance } = createRng();
  const NOW = Date.now();
  const HOUR = 60 * 60 * 1000;
  const DAY = 24 * HOUR;
  const ago = (ms: number) => new Date(NOW - ms);
  const idAt = (date: Date) => uuidv7({ msecs: date.getTime() });

  const preExistingUsers = options.wipe
    ? []
    : await prisma.user.findMany({ select: { id: true, username: true } });

  await prisma.topic.createMany({
    data: TOPICS.map(({ slug, nameRu, nameEn }) => ({ id: uuidv7(), slug, nameRu, nameEn })),
    skipDuplicates: true,
  });
  const dbTopics = await prisma.topic.findMany({ select: { id: true, slug: true } });
  const topicIdBySlug = new Map(dbTopics.map((t) => [t.slug, t.id]));

  const allTagNames = TOPICS.flatMap((t) => [...t.tags]);
  await prisma.hashtag.createMany({
    data: allTagNames.map((name) => ({ id: uuidv7(), name })),
    skipDuplicates: true,
  });
  const dbHashtags = await prisma.hashtag.findMany({
    where: { name: { in: allTagNames } },
    select: { id: true, name: true },
  });
  const hashtagIdByName = new Map(dbHashtags.map((h) => [h.name, h.id]));

  const hashtagTopics: Prisma.HashtagTopicCreateManyInput[] = [];
  for (const topic of TOPICS) {
    const topicId = topicIdBySlug.get(topic.slug)!;
    for (const tag of topic.tags) {
      const hashtagId = hashtagIdByName.get(tag);
      if (hashtagId) hashtagTopics.push({ hashtagId, topicId });
    }
  }
  await prisma.hashtagTopic.createMany({ data: hashtagTopics, skipDuplicates: true });

  let locations = await prisma.location.findMany({ select: { id: true } });
  if (locations.length === 0) {
    locations = LOCATIONS.map((l) => ({ id: uuidv7(), ...l }));
    await prisma.location.createMany({
      data: LOCATIONS.map((l, idx) => ({ id: locations[idx]!.id, ...l })),
    });
  }

  const [demoHash, adminHash, userHash] = await Promise.all([
    hash("Demo1234"),
    hash("Admin1234"),
    hash("Password1"),
  ]);

  type SeedUser = { id: string; username: string; topics: string[]; isPrivate: boolean };
  const users: SeedUser[] = [];
  const userRows: Prisma.UserCreateManyInput[] = [];
  const avatarRows: Prisma.MediaCreateManyInput[] = [];

  const planUser = (
    username: string,
    fullName: string,
    passwordHash: string,
    extra: Partial<Prisma.UserCreateManyInput> = {}
  ) => {
    const createdAt = ago(int(90, 400) * DAY);
    const id = idAt(createdAt);
    const avatarId = uuidv7({ msecs: createdAt.getTime() + 1 });
    const avatarPhoto = CLEAN_AVATAR_IDS[users.length % CLEAN_AVATAR_IDS.length]!;
    const avatarUrl = `https://images.unsplash.com/photo-${avatarPhoto}?w=320&h=320&fit=crop&auto=format&q=80`;
    avatarRows.push({
      id: avatarId,
      ownerId: id,
      type: MediaType.IMAGE,
      purpose: MediaPurpose.AVATAR,
      status: MediaStatus.READY,
      originalKey: `seed/avatar/${username}-${avatarId}`,
      variants: {
        "320": avatarUrl,
        "150": `https://images.unsplash.com/photo-${avatarPhoto}?w=150&h=150&fit=crop&auto=format&q=80`,
      },
      width: 320,
      height: 320,
      mime: "image/jpeg",
      sizeBytes: 30_000,
      createdAt,
    });
    userRows.push({
      id,
      username,
      email: `${username.replace(/\./g, "_")}@instagram.local`,
      emailVerifiedAt: createdAt,
      passwordHash,
      fullName,
      bio: pick(BIOS),
      avatarMediaId: avatarId,
      isVerified: chance(0.15),
      createdAt,
      ...extra,
    });
    const user: SeedUser = {
      id,
      username,
      topics: sample(TOPICS.map((t) => t.slug), int(2, 4)),
      isPrivate: Boolean(extra.isPrivate),
    };
    users.push(user);
    return user;
  };

  const demo = planUser("demo", "Demo User", demoHash, {
    bio: "Тестовый аккаунт Instagram Clone 👋",
    isVerified: true,
  });
  const admin = planUser("admin", "Administrator", adminHash, { role: "ADMIN" });
  HANDLES.forEach((handle, i) =>
    planUser(handle, FIRST_NAMES[i % FIRST_NAMES.length]!, userHash, { isPrivate: i % 9 === 4 })
  );

  await prisma.user.createMany({
    data: userRows.map((u) => ({ ...u, avatarMediaId: null })),
    skipDuplicates: true,
  });
  const dbUsers = await prisma.user.findMany({
    where: { username: { in: users.map((u) => u.username) } },
    select: { id: true, username: true },
  });
  const idByUsername = new Map(dbUsers.map((u) => [u.username, u.id]));
  const plannedIdToActual = new Map<string, string>();
  for (const u of users) {
    const actual = idByUsername.get(u.username) ?? u.id;
    plannedIdToActual.set(u.id, actual);
    u.id = actual;
  }

  const createdUserSet = new Set(userRows.filter((u) => idByUsername.get(u.username!) === u.id).map((u) => u.id!));
  const newAvatars = avatarRows.filter((a) => createdUserSet.has(a.ownerId));
  if (newAvatars.length > 0) {
    await prisma.media.createMany({ data: newAvatars });
    await prisma.$transaction(
      userRows
        .filter((u) => createdUserSet.has(u.id!))
        .map((u) => prisma.user.update({ where: { id: u.id! }, data: { avatarMediaId: u.avatarMediaId } }))
    );
  }
  await prisma.privacySettings.createMany({
    data: users.map((u) => ({ userId: u.id })),
    skipDuplicates: true,
  });
  await prisma.notificationSettings.createMany({
    data: users.map((u) => ({ userId: u.id })),
    skipDuplicates: true,
  });

  const regularUsers = users.filter((u) => u.id !== admin.id);

  const follows: Prisma.FollowCreateManyInput[] = [];
  const followSet = new Set<string>();
  const addFollow = (followerId: string, followingId: string, status: FollowStatus = FollowStatus.ACCEPTED) => {
    const key = `${followerId}:${followingId}`;
    if (followerId === followingId || followSet.has(key)) return;
    followSet.add(key);
    follows.push({
      followerId,
      followingId,
      status,
      isFavorite: status === FollowStatus.ACCEPTED && chance(0.08),
      createdAt: ago(int(1, 80) * DAY),
    });
  };
  for (const user of regularUsers) {
    for (const target of sample(regularUsers, int(16, 26))) {
      addFollow(user.id, target.id, target.isPrivate && chance(0.2) ? FollowStatus.PENDING : FollowStatus.ACCEPTED);
    }
  }
  for (const target of sample(regularUsers, 30)) addFollow(demo.id, target.id);
  for (const follower of sample(regularUsers, 28)) addFollow(follower.id, demo.id);
  for (const pre of preExistingUsers) {
    for (const target of sample(regularUsers, 30)) addFollow(pre.id, target.id);
    for (const follower of sample(regularUsers, 25)) addFollow(follower.id, pre.id);
  }
  await insertBatches(follows, 500, (chunk) => prisma.follow.createMany({ data: chunk, skipDuplicates: true }));

  const acceptedFollowersOf = (userId: string) =>
    follows.filter((f) => f.followingId === userId && f.status === FollowStatus.ACCEPTED).map((f) => f.followerId);

  await prisma.closeFriend.createMany({
    data: sample(acceptedFollowersOf(demo.id), 6).map((friendId) => ({ ownerId: demo.id, friendId })),
    skipDuplicates: true,
  });

  const media: Prisma.MediaCreateManyInput[] = [];
  const posts: Prisma.PostCreateManyInput[] = [];
  const postMedia: Prisma.PostMediaCreateManyInput[] = [];
  const postHashtags: Prisma.PostHashtagCreateManyInput[] = [];
  const postTopics: Prisma.PostTopicCreateManyInput[] = [];
  const postsByAuthor = new Map<string, string[]>();

  const audioTracks: { id: string; mediaId: string; videoUrl: string; durationMs: number }[] = [];
  for (let a = 0; a < REEL_VIDEOS.length; a++) {
    const vid = REEL_VIDEOS[a]!;
    const createdAt = ago(90 * DAY + a * HOUR);
    const m = videoMedia(demo.id, vid.url, vid.durationMs, CLEAN_AVATAR_IDS[a % CLEAN_AVATAR_IDS.length]!, createdAt);
    media.push(m);
    audioTracks.push({ id: idAt(createdAt), mediaId: m.id!, videoUrl: vid.url, durationMs: vid.durationMs });
  }
  await insertBatches(media.splice(0, media.length), 500, (chunk) => prisma.media.createMany({ data: chunk }));
  await prisma.audio.createMany({
    data: audioTracks.map((a, idx) => ({
      id: a.id,
      title: REEL_VIDEOS[idx]!.title,
      artist: REEL_VIDEOS[idx]!.artist,
      mediaId: a.mediaId,
      usesCount: Math.floor(500 / REEL_VIDEOS.length),
    })),
  });

  const TARGET_POSTS = 1000;
  const TARGET_REELS = 500;
  for (let idx = 0; idx < TARGET_POSTS + TARGET_REELS; idx++) {
    const isReel = idx >= TARGET_POSTS;
    const author = idx < 24 ? demo : regularUsers[idx % regularUsers.length]!;
    const createdAt = ago(int(1, 90 * 24) * HOUR + int(0, 3599) * 1000);
    const postId = idAt(createdAt);
    const topicSlug = pick(author.topics);
    const topic = TOPICS.find((t) => t.slug === topicSlug)!;
    const tags = sample(topic.tags, int(1, 3));

    let audioId: string | null = null;
    if (isReel) {
      const track = audioTracks[idx % REEL_VIDEOS.length]!;
      audioId = track.id;
      const m = videoMedia(author.id, track.videoUrl, track.durationMs, pick(PHOTOS[topic.slug]), createdAt, MediaPurpose.REEL);
      media.push(m);
      postMedia.push({ postId, mediaId: m.id!, position: 0 });
    } else {
      const slides = chance(0.22) ? int(2, 4) : 1;
      for (let position = 0; position < slides; position++) {
        const m = imageMedia(author.id, pick(PHOTOS[topic.slug]), 1080, 1440, createdAt);
        media.push(m);
        postMedia.push({ postId, mediaId: m.id!, position });
      }
    }

    const authorPosts = postsByAuthor.get(author.id) ?? [];
    posts.push({
      id: postId,
      authorId: author.id,
      type: isReel ? PostType.REEL : PostType.POST,
      caption: `${pick(CAPTION_STARTS)} ${tags.map((t) => `#${t}`).join(" ")}`,
      locationId: chance(0.5) ? pick(locations).id : null,
      aspectRatio: isReel ? AspectRatio.VERTICAL_9_16 : AspectRatio.PORTRAIT_3_4,
      audioId,
      viewsCount: isReel ? int(120, 15_000) : 0,
      score: isReel ? int(10, 500) : int(1, 100),
      createdAt,
      pinnedAt: author.id === demo.id && authorPosts.length === 0 ? createdAt : null,
    });
    for (const tag of tags) {
      const hid = hashtagIdByName.get(tag);
      if (hid) postHashtags.push({ postId, hashtagId: hid });
    }
    const tid = topicIdBySlug.get(topicSlug);
    if (tid) postTopics.push({ postId, topicId: tid });
    postsByAuthor.set(author.id, [...authorPosts, postId]);
  }
  await insertBatches(media, 500, (chunk) => prisma.media.createMany({ data: chunk }));
  await insertBatches(posts, 500, (chunk) => prisma.post.createMany({ data: chunk }));
  await insertBatches(postMedia, 500, (chunk) => prisma.postMedia.createMany({ data: chunk }));
  await insertBatches(postHashtags, 500, (chunk) => prisma.postHashtag.createMany({ data: chunk, skipDuplicates: true }));
  await insertBatches(postTopics, 500, (chunk) => prisma.postTopic.createMany({ data: chunk, skipDuplicates: true }));

  const likes: Prisma.PostLikeCreateManyInput[] = [];
  const saves: Prisma.SavedPostCreateManyInput[] = [];
  const reposts: Prisma.RepostCreateManyInput[] = [];
  const comments: Prisma.CommentCreateManyInput[] = [];
  const commentLikes: Prisma.CommentLikeCreateManyInput[] = [];

  for (const post of posts) {
    const postCreated = (post.createdAt as Date).getTime();
    const since = (offset: number) => new Date(Math.min(NOW, postCreated + offset));
    const audience = regularUsers.filter((u) => u.id !== post.authorId);

    for (const liker of sample(audience, int(2, 10))) {
      likes.push({ userId: liker.id, postId: post.id!, createdAt: since(int(1, 48) * HOUR) });
    }
    for (const saver of sample(audience, int(0, 2))) {
      saves.push({ userId: saver.id, postId: post.id!, createdAt: since(int(1, 72) * HOUR) });
    }
    if (chance(0.06)) {
      reposts.push({ userId: pick(audience).id, postId: post.id!, createdAt: since(int(2, 72) * HOUR) });
    }

    for (let c = 0; c < int(0, 2); c++) {
      const createdAt = since(int(5, 60 * 24) * 60_000);
      const commentId = idAt(createdAt);
      comments.push({ id: commentId, postId: post.id!, authorId: pick(audience).id, text: pick(COMMENTS), createdAt });
      for (const liker of sample(audience, int(0, 2))) {
        commentLikes.push({ userId: liker.id, commentId });
      }
      if (chance(0.2)) {
        const replyAt = new Date(Math.min(NOW, createdAt.getTime() + int(10, 600) * 60_000));
        comments.push({
          id: idAt(replyAt),
          postId: post.id!,
          authorId: post.authorId,
          parentId: commentId,
          text: pick(REPLIES),
          createdAt: replyAt,
        });
      }
    }
  }
  await insertBatches(likes, 500, (chunk) => prisma.postLike.createMany({ data: chunk, skipDuplicates: true }));
  await insertBatches(saves, 500, (chunk) => prisma.savedPost.createMany({ data: chunk, skipDuplicates: true }));
  await insertBatches(reposts, 500, (chunk) => prisma.repost.createMany({ data: chunk, skipDuplicates: true }));
  await insertBatches(comments.filter((c) => !c.parentId), 500, (chunk) => prisma.comment.createMany({ data: chunk }));
  await insertBatches(comments.filter((c) => c.parentId), 500, (chunk) => prisma.comment.createMany({ data: chunk }));
  await insertBatches(commentLikes, 500, (chunk) => prisma.commentLike.createMany({ data: chunk, skipDuplicates: true }));

  const demoCollection = await prisma.collection.create({ data: { userId: demo.id, name: "Вдохновение" } });
  const demoSaves = await prisma.savedPost.findMany({ where: { userId: demo.id }, take: 3 });
  for (const save of demoSaves) {
    await prisma.savedPost.update({
      where: { userId_postId: { userId: demo.id, postId: save.postId } },
      data: { collectionId: demoCollection.id },
    });
  }

  const storyMedia: Prisma.MediaCreateManyInput[] = [];
  const stories: Prisma.StoryCreateManyInput[] = [];
  const storyViews: Prisma.StoryViewCreateManyInput[] = [];
  const storyAuthors = [...new Set([...sample(regularUsers.filter((u) => u.id !== demo.id), 34), demo])];
  for (const author of storyAuthors) {
    for (let s = 0; s < int(1, 3); s++) {
      const createdAt = ago(int(10, 20 * 60) * 60_000);
      const m = imageMedia(author.id, pick(PHOTOS[pick(author.topics) as keyof typeof PHOTOS]), 1080, 1920, createdAt, MediaPurpose.STORY);
      storyMedia.push(m);
      const storyId = uuidv7({ msecs: createdAt.getTime() + 1 });
      stories.push({
        id: storyId,
        authorId: author.id,
        mediaId: m.id!,
        audience: author.id === demo.id && s === 0 ? StoryAudience.CLOSE_FRIENDS : StoryAudience.ALL,
        createdAt,
        expiresAt: new Date(createdAt.getTime() + DAY),
      });
      for (const viewer of sample(acceptedFollowersOf(author.id), int(0, 8))) {
        storyViews.push({ storyId, viewerId: viewer, reaction: chance(0.1) ? "🔥" : null });
      }
    }
  }
  await insertBatches(storyMedia, 500, (chunk) => prisma.media.createMany({ data: chunk }));
  await insertBatches(stories, 500, (chunk) => prisma.story.createMany({ data: chunk }));
  await insertBatches(storyViews, 500, (chunk) => prisma.storyView.createMany({ data: chunk, skipDuplicates: true }));

  const demoStory = stories.find((s) => s.authorId === demo.id)!;
  await prisma.highlight.create({
    data: {
      ownerId: demo.id,
      title: "Поездки",
      coverMediaId: demoStory.mediaId,
      items: { create: [{ storyId: demoStory.id!, position: 0 }] },
    },
  });

  const demoFollowing = follows.filter((f) => f.followerId === demo.id).map((f) => f.followingId);
  for (const partnerId of demoFollowing.slice(0, 4)) {
    const [a, b] = [demo.id, partnerId].sort();
    const startedAt = ago(int(1, 10) * DAY);
    const conversation = await prisma.conversation.create({
      data: {
        id: idAt(startedAt),
        type: ConversationType.DIRECT,
        directKey: `${a}:${b}`,
        createdById: demo.id,
        createdAt: startedAt,
        members: { create: [{ userId: demo.id }, { userId: partnerId }] },
      },
    });
    let lastAt = startedAt.getTime();
    let lastId = "";
    for (let m = 0; m < int(2, 7); m++) {
      lastAt = Math.min(NOW - 60_000, lastAt + int(1, 180) * 60_000);
      const message = await prisma.message.create({
        data: {
          id: uuidv7({ msecs: lastAt }),
          conversationId: conversation.id,
          senderId: chance(0.5) ? demo.id : partnerId,
          type: MessageType.TEXT,
          text: pick(MESSAGES),
          clientId: `seed-${conversation.id}-${m}`,
          createdAt: new Date(lastAt),
        },
      });
      lastId = message.id;
    }
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { lastMessageId: lastId, lastMessageAt: new Date(lastAt) },
    });
  }
  await prisma.note.create({
    data: {
      authorId: demoFollowing[0]!,
      text: "Кто на концерт в субботу? 🎶",
      expiresAt: new Date(NOW + 20 * HOUR),
    },
  });

  const demoPostIds = new Set(postsByAuthor.get(demo.id));
  const notifications: Prisma.NotificationCreateManyInput[] = [
    ...likes
      .filter((l) => demoPostIds.has(l.postId))
      .slice(0, 25)
      .map((l) => ({
        recipientId: demo.id,
        actorId: l.userId,
        type: NotificationType.LIKE,
        postId: l.postId,
        groupKey: `LIKE:post:${l.postId}`,
        createdAt: l.createdAt as Date,
        readAt: chance(0.6) ? new Date() : null,
      })),
    ...comments
      .filter((c) => demoPostIds.has(c.postId) && c.authorId !== demo.id && !c.parentId)
      .slice(0, 10)
      .map((c) => ({
        recipientId: demo.id,
        actorId: c.authorId,
        type: NotificationType.COMMENT,
        postId: c.postId,
        commentId: c.id,
        groupKey: `COMMENT:${c.id}`,
        createdAt: c.createdAt as Date,
      })),
    ...follows
      .filter((f) => f.followingId === demo.id)
      .map((f) => ({
        recipientId: demo.id,
        actorId: f.followerId,
        type: NotificationType.FOLLOW,
        groupKey: `FOLLOW:${f.followerId}`,
        createdAt: f.createdAt as Date,
      })),
  ];
  await insertBatches(notifications, 500, (chunk) => prisma.notification.createMany({ data: chunk }));

  await prisma.userTopicWeight.createMany({
    data: demo.topics.map((slug) => ({ userId: demo.id, topicId: topicIdBySlug.get(slug)!, weight: 0.6 })),
    skipDuplicates: true,
  });

  await recomputeCounters(prisma);

  return {
    users: users.length,
    follows: follows.length,
    totalPosts: posts.length,
    postsOnly: posts.filter((p) => p.type === PostType.POST).length,
    reelsOnly: posts.filter((p) => p.type === PostType.REEL).length,
    media: media.length + newAvatars.length + storyMedia.length + audioTracks.length,
    likes: likes.length,
    comments: comments.length,
    stories: stories.length,
    notifications: notifications.length,
  };
}
