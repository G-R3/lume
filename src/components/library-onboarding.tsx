import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const GROOVE_RADII = Array.from({ length: 21 }, (_, index) => 230 + index * 30);

const GROOVE_FADE =
  "repeating-conic-gradient(rgb(0 0 0 / 0.22), rgb(0 0 0 / 0.78) 30deg, #000 60deg, rgb(0 0 0 / 0.53) 90deg, rgb(0 0 0 / 0.14) 120deg, rgb(0 0 0 / 0.1) 150deg, rgb(0 0 0 / 0.22) 180deg)";

function DottedGrooves() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute top-[calc(50%+12px)] left-1/2 -translate-x-1/2 -translate-y-1/2 stroke-primary/70"
      data-slot="onboarding-grooves"
      fill="none"
      height="1680"
      style={{ maskImage: GROOVE_FADE }}
      viewBox="0 0 1680 1680"
      width="1680"
    >
      {GROOVE_RADII.map((radius) => (
        <circle
          cx="840"
          cy="840"
          key={radius}
          r={radius}
          strokeDasharray="0 9.6"
          strokeLinecap="round"
          strokeWidth="1.25"
        />
      ))}
    </svg>
  );
}

export function LibraryOnboarding({
  actions,
  description,
  errorMessage,
  title,
}: {
  actions: ReactNode;
  description: string;
  errorMessage?: string | null;
  title: string;
}) {
  return (
    <div
      className="relative flex w-100 max-w-full flex-col items-center text-center"
      data-slot="library-onboarding"
    >
      <DottedGrooves />
      <div className="relative flex flex-col items-center gap-2" data-onboarding-part>
        <h1 className="text-title font-bold text-primary">{title}</h1>
        <p className="text-body/[18px] text-secondary">{description}</p>
      </div>
      <div className="relative flex items-center gap-2 pt-6" data-onboarding-part>
        {actions}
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
  );
}

export function FirstRunScreen({
  errorMessage,
  isLoading,
  isMac,
  onAddSource,
}: {
  errorMessage: string | null;
  isLoading: boolean;
  isMac: boolean;
  onAddSource: () => void;
}) {
  return (
    <main className="flex min-h-screen flex-col bg-page p-2 text-primary">
      <div
        className="relative flex flex-1 flex-col overflow-clip rounded-xl bg-raised ring-[0.5px] ring-separator"
        data-slot="first-run-sheet"
      >
        <div
          className={cn("absolute inset-x-0 top-0 h-12", isMac && "[-webkit-app-region:drag]")}
        />
        <div className="flex flex-1 items-center justify-center px-6 pb-6">
          <LibraryOnboarding
            actions={
              <Button
                busy={isLoading}
                className="h-7 font-[590]"
                onClick={onAddSource}
                type="button"
                variant="primary"
              >
                Choose folder
              </Button>
            }
            description="Choose a folder of audio files. Lume plays them where they are."
            errorMessage={errorMessage}
            title="Add your music"
          />
        </div>
      </div>
    </main>
  );
}
