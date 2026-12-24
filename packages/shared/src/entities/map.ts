import type { UserPreview } from "./user";

export interface MapPostMarker {
  id: string;
  type: "POST" | "REEL";
  thumbnail: string | null;
  caption: string;
  author: UserPreview;
  location: {
    id: string;
    name: string;
    city: string | null;
    country: string | null;
    lat: number;
    lng: number;
  };
  createdAt: string;
}
