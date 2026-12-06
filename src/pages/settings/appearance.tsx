import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import type { ThemePreference } from "@shared/ipc";
import { THEME_PREFERENCES } from "@shared/schemas";
import { useThemePreference } from "@/lib/theme-query";
import { cn } from "@/lib/utils";

const THEME_LABELS: Record<ThemePreference, string> = {
  dark: "Dark",
  light: "Light",
  system: "System",
};

function isThemePreference(value: unknown): value is ThemePreference {
  return THEME_PREFERENCES.some((theme) => theme === value);
}

export function AppearanceSettings() {
  const { setTheme, theme } = useThemePreference();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h4 className="text-body text-primary" id="theme-label">
          Theme
        </h4>
        <p className="text-meta text-secondary" id="theme-description">
          System follows your {window.lume.isMac ? "Mac’s" : "computer’s"} appearance.
        </p>
      </div>
      <RadioGroup
        aria-describedby="theme-description"
        aria-labelledby="theme-label"
        className="flex justify-between gap-3"
        onValueChange={(value) => {
          if (isThemePreference(value)) setTheme(value);
        }}
        value={theme ?? null}
      >
        {THEME_PREFERENCES.map((option) => (
          <Radio.Root
            className="group/theme flex w-38 shrink-0 cursor-pointer flex-col gap-2 rounded-lg"
            key={option}
            value={option}
          >
            <div className="flex h-24 overflow-clip rounded-lg outline-1 -outline-offset-1 outline-separator group-data-checked/theme:shadow-[0_0_0_2px_var(--color-bg-overlay),0_0_0_4px_var(--color-accent-solid)]">
              {option === "system" ? (
                <>
                  <div className="w-19 shrink-0 overflow-clip scheme-light">
                    <ThemePreview />
                  </div>
                  <div className="w-19 shrink-0 overflow-clip scheme-dark">
                    <ThemePreview className="-ml-19" />
                  </div>
                </>
              ) : (
                <ThemePreview className={option === "light" ? "scheme-light" : "scheme-dark"} />
              )}
            </div>
            <span className="text-center text-meta font-medium text-secondary group-data-checked/theme:text-primary">
              {THEME_LABELS[option]}
            </span>
          </Radio.Root>
        ))}
      </RadioGroup>
    </div>
  );
}

function ThemePreview({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("flex h-24 w-38 shrink-0 flex-col bg-raised", className)}>
      <div className="flex flex-1">
        <div className="flex w-9.5 shrink-0 flex-col gap-[5px] bg-raised-hover px-1.5 py-2.5">
          <div className="h-1 w-5.5 rounded-xs bg-control" />
          <div className="h-1 w-4.5 rounded-xs bg-control" />
          <div className="h-1 w-6 rounded-xs bg-control" />
        </div>
        <div className="flex flex-1 flex-col gap-1.5 p-2.5">
          <div className="h-1.5 w-9 rounded-xs bg-inverse" />
          <PreviewRow barClassName="w-12 bg-accent" />
          <PreviewRow barClassName="w-10 bg-track" />
          <PreviewRow barClassName="w-13 bg-track" />
        </div>
      </div>
      <div className="flex h-4 shrink-0 items-center gap-1.5 px-2 shadow-[inset_0_0.5px_0_var(--color-border-separator)]">
        <div className="size-2 rounded-xs bg-control" />
        <div className="flex h-0.5 flex-1 rounded-[1px] bg-control">
          <div className="h-0.5 w-[40%] rounded-[1px] bg-inverse" />
        </div>
      </div>
    </div>
  );
}

function PreviewRow({ barClassName }: { barClassName: string }) {
  return (
    <div className="flex items-center gap-[5px]">
      <div className="size-2 rounded-xs bg-control" />
      <div className={cn("h-1 rounded-xs", barClassName)} />
    </div>
  );
}
