import { createContext, useContext } from "react";
import type { TrackDetailsRequest } from "@/lib/track-details";

type TrackDetailsContextValue = {
  request: TrackDetailsRequest | null;
  showTrackDetails: (trackId: number) => void;
};

export const TrackDetailsContext = createContext<TrackDetailsContextValue | null>(null);

export function useTrackDetails() {
  const value = useContext(TrackDetailsContext);

  if (!value) throw new Error("useTrackDetails must be used within TrackDetailsContext");

  return value;
}
