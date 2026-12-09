import { CircleNotchIcon } from "@phosphor-icons/react";
import { AUDIO_FORMATS } from "@shared/audio-formats";
import { Button } from "@/components/ui/button";
import type { LibraryEmpty } from "@/lib/source-presentation";
import { cn } from "@/lib/utils";

const GROOVE_RADII = Array.from({ length: 21 }, (_, index) => 230 + index * 30);

const GROOVE_SHEET_HEIGHT = 884;

const GROOVE_FADE =
  "repeating-conic-gradient(rgb(0 0 0 / 0.22), rgb(0 0 0 / 0.78) 30deg, #000 60deg, rgb(0 0 0 / 0.53) 90deg, rgb(0 0 0 / 0.14) 120deg, rgb(0 0 0 / 0.1) 150deg, rgb(0 0 0 / 0.22) 180deg)";

const AUDIO_FORMAT_LABELS = AUDIO_FORMATS.map(({ label }) => label);

const AUDIO_FORMATS_TEXT = `${AUDIO_FORMAT_LABELS.slice(0, -1).join(", ")} and ${AUDIO_FORMAT_LABELS.at(-1)}`;

function DottedGrooves() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full stroke-primary/70"
      data-slot="onboarding-grooves"
      fill="none"
      style={{ maskImage: GROOVE_FADE }}
    >
      {GROOVE_RADII.map((radius) => (
        <circle
          cx="50%"
          cy="50%"
          key={radius}
          strokeDasharray="0 9.6"
          strokeLinecap="round"
          strokeWidth="1.25"
          style={{ r: `${(radius / GROOVE_SHEET_HEIGHT) * 100}cqh` }}
        />
      ))}
    </svg>
  );
}

function describeEmpty(empty: LibraryEmpty) {
  switch (empty.kind) {
    case "choose-folder":
      return {
        chooseLabel: "Choose folder",
        description: "Choose a folder of audio files. Lume plays them where they are.",
        title: "Add your music",
      };
    case "scanning":
      return {
        chooseLabel: null,
        description: "Your tracks will appear when the scan finishes.",
        title: "Adding your music",
      };
    case "no-audio":
      return {
        chooseLabel: "Choose another folder",
        description: `Lume plays ${AUDIO_FORMATS_TEXT} files.`,
        title: `No audio in “${empty.folderName}”`,
      };
  }
}

export function LibraryOnboarding({
  chooseFolder,
  empty,
  errorMessage,
}: {
  chooseFolder: { busy: boolean; disabled: boolean; onClick: () => void };
  empty: LibraryEmpty;
  errorMessage?: string | null;
}) {
  const { chooseLabel, description, title } = describeEmpty(empty);

  return (
    <div
      className="absolute inset-0 flex flex-col overflow-clip [container-type:size]"
      data-slot="library-onboarding"
    >
      <DottedGrooves />
      <div className="flex flex-1 items-center justify-center px-6 pb-[clamp(0px,calc(8cqh-46.72px),24px)]">
        <div className="relative flex w-100 max-w-full flex-col items-center gap-6 text-center">
          <div className="flex flex-col items-center gap-2" data-onboarding-part>
            <h1 className="text-title font-bold text-primary">{title}</h1>
            <p className="text-body/[18px] text-secondary">{description}</p>
          </div>
          <div className="flex h-7 items-center" data-onboarding-part>
            {empty.kind === "scanning" ? (
              <p className="flex items-center gap-2 text-body/4 text-secondary" role="status">
                <CircleNotchIcon aria-hidden="true" className="size-3.5 animate-spin motion-reduce:animate-none" />
                Scanning {empty.folderName}…
              </p>
            ) : (
              <Button
                busy={chooseFolder.busy}
                disabled={chooseFolder.disabled}
                onClick={chooseFolder.onClick}
                type="button"
                variant="primary"
              >
                {chooseLabel}
              </Button>
            )}
          </div>
          {errorMessage && (
            <p
              className="absolute inset-x-0 top-full pt-4 text-meta text-danger"
              data-onboarding-part
              role="alert"
            >
              {errorMessage}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function FirstRunScreen({
  chooseFolder,
  empty,
  errorMessage,
  isMac,
}: {
  chooseFolder: { busy: boolean; disabled: boolean; onClick: () => void };
  empty: LibraryEmpty;
  errorMessage: string | null;
  isMac: boolean;
}) {
  return (
    <main className="flex min-h-screen flex-col bg-page p-2 text-primary">
      <div
        className="relative flex flex-1 flex-col overflow-clip rounded-xl bg-raised ring-[0.5px] ring-separator"
        data-slot="first-run-sheet"
      >
        <div
          className={cn("absolute inset-x-0 top-0 z-10 h-12", isMac && "[-webkit-app-region:drag]")}
        />
        <LibraryOnboarding chooseFolder={chooseFolder} empty={empty} errorMessage={errorMessage} />
      </div>
    </main>
  );
}
