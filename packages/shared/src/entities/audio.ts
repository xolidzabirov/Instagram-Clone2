/**
 * Audio entity — shared domain model
 */

export interface AudioSummary {
  id: string;
  title: string;
  artist: string;
  audioUrl: string | null;
  coverUrl: string | null;
  durationMs: number | null;
  usesCount: number;
  originalPostId: string | null;
}

export interface AudioDetail extends AudioSummary {
  createdAt: string;
}
