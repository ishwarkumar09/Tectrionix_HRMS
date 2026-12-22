"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleProjectFavoriteAction } from "@/actions/projects/projects";
import { Button } from "@/components/ui/button";

export function ProjectFavoriteButton({
  projectId,
  favorite,
}: {
  projectId: string;
  favorite: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      loading={pending}
      aria-pressed={favorite}
      onClick={() => {
        startTransition(async () => {
          await toggleProjectFavoriteAction(projectId);
          router.refresh();
        });
      }}
    >
      {favorite ? "Favorited" : "Favorite"}
    </Button>
  );
}
