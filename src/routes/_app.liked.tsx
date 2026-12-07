import { createFileRoute } from "@tanstack/react-router";
import { LikedPage } from "@/pages/liked";

export const Route = createFileRoute("/_app/liked")({
  component: LikedPage,
});
