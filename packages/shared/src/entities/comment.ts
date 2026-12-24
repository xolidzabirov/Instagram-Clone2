/**
 * Comment entity — shared domain model
 */

import type { UserPreview } from "./user";

/** A comment or a reply (replies are one level deep, like Instagram) */
export interface Comment {
  id: string;
  postId: string;
  /** The root comment for replies, null for root comments */
  parentId: string | null;
  author: UserPreview;
  text: string;
  likesCount: number;
  repliesCount: number;
  isLiked: boolean;
  /** Pinned by the post author; pinned comments come first */
  isPinned: boolean;
  /**
   * Hidden by the author's hidden words or because the post author restricted the commenter:
   * only the commenter sees it (shown as "only visible to you").
   */
  isHidden: boolean;
  /** The viewer wrote the comment or the post */
  canDelete: boolean;
  /** The viewer is the post author and this is a root comment */
  canPin: boolean;
  createdAt: string;
}

/** PUT / DELETE /comments/:id/like */
export interface CommentLikeState {
  liked: boolean;
  likesCount: number;
}
