import type { SetTracksLikedInput } from "@shared/library";
import { toast } from "@/components/ui/toast";
import { useSetTracksLiked } from "@/lib/library-query";

export function useSetTracksLikedWithToast() {
  const { mutateAsync: setTracksLiked } = useSetTracksLiked();

  return async (input: SetTracksLikedInput) => {
    try {
      await setTracksLiked(input);
    } catch (error) {
      toast.add({
        description: error instanceof Error ? error.message : String(error),
        priority: "high",
        title: "Could not update like",
        type: "error",
      });
    }
  };
}
