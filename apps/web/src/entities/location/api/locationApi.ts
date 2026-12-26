import type {
  CreateLocationInput,
  LocationDetail,
  LocationPostsQueryInput,
  LocationSearchQueryInput,
  LocationSummary,
  Paginated,
  PostPreview,
} from "@ig/shared";
import { http } from "@/shared/api";

export const locationApi = {
  get: (id: string) => http.get<LocationDetail>(`/locations/${id}`).then((res) => res.data),

  posts: (id: string, query?: LocationPostsQueryInput) =>
    http.get<Paginated<PostPreview>>(`/locations/${id}/posts`, { params: query }).then((res) => res.data),

  search: (query: LocationSearchQueryInput) =>
    http.get<LocationSummary[]>("/locations/search", { params: query }).then((res) => res.data),

  create: (body: CreateLocationInput) =>
    http.post<LocationSummary>("/locations", body).then((res) => res.data),
};
