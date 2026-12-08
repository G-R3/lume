import { toast } from "@/components/ui/toast";

export function showInFolderLabel(isMac = window.lume.isMac) {
  return isMac ? "Show in Finder" : "Show in folder";
}

export async function showTrackInFolder(track: { id: number; title: string }) {
  try {
    if ((await window.lume.showTrackInFolder(track.id)) === "unavailable") {
      toast.add({ title: `${track.title}’s file is missing`, type: "error" });
    }
  } catch (error) {
    toast.add({
      description: error instanceof Error ? error.message : undefined,
      title: "Couldn’t open the folder",
      type: "error",
    });
  }
}
