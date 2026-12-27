import type {
  AuthResponse,
  Comment,
  ConversationPreview,
  CreatePostInput,
  CreateStoryInput,
  CurrentUser,
  ExploreItem,
  FeedItem,
  FeedMode,
  LoginInput,
  MessageItem,
  NoteItem,
  Notification,
  Paginated,
  Post,
  PostPreview,
  RegisterRequest,
  SearchResult,
  Story,
  StoryTrayItem,
  UserProfile,
} from "@ig/shared";
import { mobileHttp } from "./http";

export const mobileApi = {
  // Auth
  login: (body: LoginInput) => mobileHttp.post<AuthResponse>("/auth/login", body).then((r) => r.data),
  register: (body: RegisterRequest) =>
    mobileHttp.post<AuthResponse>("/auth/register", body).then((r) => r.data),
  refresh: (refreshToken: string) =>
    mobileHttp.post<AuthResponse>("/auth/refresh", { refreshToken }).then((r) => r.data),
  logout: () => mobileHttp.post("/auth/logout").then(() => undefined),
  getMe: () => mobileHttp.get<CurrentUser>("/users/me").then((r) => r.data),

  // Feed & Posts
  getFeed: (mode: FeedMode, cursor?: string) =>
    mobileHttp.get<Paginated<FeedItem>>("/feed", { params: { mode, cursor, limit: 10 } }).then((r) => r.data),
  getPost: (id: string) => mobileHttp.get<Post>(`/posts/${id}`).then((r) => r.data),
  createPost: (body: CreatePostInput) => mobileHttp.post<Post>("/posts", body).then((r) => r.data),
  likePost: (id: string, value: boolean) =>
    (value ? mobileHttp.put(`/posts/${id}/like`) : mobileHttp.delete(`/posts/${id}/like`)).then(
      (r) => r.data as { liked: boolean; likesCount: number | null }
    ),
  savePost: (id: string, value: boolean) =>
    (value ? mobileHttp.put(`/posts/${id}/save`) : mobileHttp.delete(`/posts/${id}/save`)).then(() => undefined),
  getComments: (postId: string, cursor?: string) =>
    mobileHttp.get<Paginated<Comment>>(`/posts/${postId}/comments`, { params: { cursor, limit: 20 } }).then((r) => r.data),
  addComment: (postId: string, text: string) =>
    mobileHttp.post<Comment>(`/posts/${postId}/comments`, { text }).then((r) => r.data),

  // Stories
  getStoryTray: () => mobileHttp.get<StoryTrayItem[]>("/stories/tray").then((r) => r.data),
  getUserStories: (userId: string) => mobileHttp.get<Story[]>(`/stories/users/${userId}`).then((r) => r.data),
  createStory: (body: CreateStoryInput) => mobileHttp.post<Story>("/stories", body).then((r) => r.data),
  viewStory: (storyId: string) => mobileHttp.post(`/stories/${storyId}/view`).then(() => undefined),
  reactStory: (storyId: string, emoji: string) =>
    mobileHttp.put(`/stories/${storyId}/reaction`, { emoji }).then(() => undefined),

  // Reels
  getReels: (type: "for_you" | "friends" = "for_you", cursor?: string) =>
    mobileHttp.get<Paginated<Post>>("/reels", { params: { type, cursor, limit: 10 } }).then((r) => r.data),
  recordReelView: (id: string) => mobileHttp.post(`/reels/${id}/view`).then(() => undefined),

  // Explore, Search & Profile
  getExplore: (cursor?: string) =>
    mobileHttp.get<Paginated<ExploreItem>>("/explore", { params: { cursor, limit: 18 } }).then((r) => r.data),
  search: (q: string) =>
    mobileHttp.get<SearchResult>("/search", { params: { q, type: "all" } }).then((r) => r.data),
  getProfile: (username: string) =>
    mobileHttp.get<UserProfile>(`/users/${encodeURIComponent(username)}`).then((r) => r.data),
  getProfilePosts: (username: string, tab: "posts" | "reels" | "saved" = "posts", cursor?: string) => {
    const url = tab === "saved" ? "/users/me/saved" : `/users/${encodeURIComponent(username)}/${tab}`;
    return mobileHttp.get<Paginated<PostPreview>>(url, { params: { cursor, limit: 24 } }).then((r) => r.data);
  },
  followUser: (userId: string, follow: boolean) =>
    (follow ? mobileHttp.post(`/users/${userId}/follow`) : mobileHttp.delete(`/users/${userId}/follow`)).then(
      () => undefined
    ),

  // Direct & Notes
  getNotes: () => mobileHttp.get<NoteItem[]>("/notes").then((r) => r.data),
  getConversations: (folder: "primary" | "requests" = "primary", cursor?: string) =>
    mobileHttp
      .get<Paginated<ConversationPreview>>("/conversations", { params: { folder, cursor, limit: 20 } })
      .then((r) => r.data),
  getMessages: (conversationId: string, cursor?: string) =>
    mobileHttp
      .get<Paginated<MessageItem>>(`/conversations/${conversationId}/messages`, { params: { cursor, limit: 30 } })
      .then((r) => r.data),
  sendMessage: (conversationId: string, text: string, clientId: string) =>
    mobileHttp
      .post<MessageItem>(`/conversations/${conversationId}/messages`, {
        clientId,
        type: "TEXT",
        text,
      })
      .then((r) => r.data),

  // Notifications & Push
  getNotifications: (cursor?: string) =>
    mobileHttp.get<Paginated<Notification>>("/notifications", { params: { cursor, limit: 30 } }).then((r) => r.data),
  getNotificationSettings: () =>
    mobileHttp.get<{ pushEnabled: boolean; likes: string; comments: string; follows: string; mentions: string; messages: string }>("/notifications/settings").then((r) => r.data),
  updateNotificationSettings: (body: { pushEnabled?: boolean }) =>
    mobileHttp.patch<{ pushEnabled: boolean }>("/notifications/settings", body).then((r) => r.data),
  registerExpoPushToken: (expoToken: string) =>
    mobileHttp.post("/push/subscriptions", { platform: "EXPO", expoToken }).then(() => undefined),

  // Settings & Privacy
  updatePrivacy: (isPrivate: boolean) =>
    mobileHttp.patch("/users/me", { isPrivate }).then((r) => r.data),
  getMyTopics: () =>
    mobileHttp.get<Array<{ id: string; name: string; slug: string; weight: number }>>("/topics/me").then((r) => r.data),

  // Media Upload (presign -> PUT -> confirm)
  presignUpload: (body: { purpose: "POST" | "REEL" | "STORY" | "AVATAR"; type: "IMAGE" | "VIDEO"; mime: string; sizeBytes: number }) =>
    mobileHttp.post<{ mediaId: string; uploadUrl: string }>("/media/presign", body).then((r) => r.data),
  confirmUpload: (mediaId: string) =>
    mobileHttp.post<{ id: string; status: string }>(`/media/${mediaId}/confirm`).then((r) => r.data),
  getMediaStatus: (mediaId: string) =>
    mobileHttp.get<{ id: string; status: string }>(`/media/${mediaId}`).then((r) => r.data),
};
