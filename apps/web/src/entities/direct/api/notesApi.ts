import type { CreateNoteInput, NoteItem } from "@ig/shared";
import { http } from "@/shared/api";

export const notesApi = {
  list: () => http.get<NoteItem[]>("/notes").then((res) => res.data),

  create: (body: CreateNoteInput) =>
    http.post<NoteItem>("/notes", body).then((res) => res.data),

  delete: (id?: string) =>
    http.delete(id ? `/notes/${id}` : "/notes").then(() => undefined),
};
