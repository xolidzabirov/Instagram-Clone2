import type { Post } from "./post";

export type ExploreLayout = "SMALL" | "LARGE";

export interface ExploreItem {
  post: Post;
  layout: ExploreLayout;
}
