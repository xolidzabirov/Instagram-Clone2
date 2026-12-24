import { Skeleton } from "@/shared/ui";

export function CommentSkeleton() {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <Skeleton className="size-8 rounded-full shrink-0" />
      <div className="flex-1 space-y-1.5 pt-1">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-3 w-48" />
      </div>
    </div>
  );
}
