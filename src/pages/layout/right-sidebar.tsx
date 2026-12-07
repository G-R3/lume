import { ContextMenu } from "@base-ui/react/context-menu";
import { Tabs } from "@base-ui/react/tabs";
import { BackspaceIcon, DotsThreeIcon } from "@phosphor-icons/react";
import { type ReactNode, type Ref, useRef, useState } from "react";
import type { Track } from "@shared/library";
import { TrackArtwork } from "@/components/track-artwork";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  type SidebarStyle,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { usePlayback } from "@/hooks/use-playback";
import { useMusicLibrary } from "@/hooks/use-music-library";
import { formatArtists } from "@/lib/format-artist";
import type { PlaybackPhase } from "@/lib/playback-phase";
import type { QueueItem, QueueLane, QueueSource } from "@/lib/queue/model";
import { PlaybackNotices } from "@/pages/layout/playback-notices";
import { TrackDetails } from "@/pages/layout/track-details";
import { showTruncatedText } from "@/lib/show-truncated-text";
import { getTracksById } from "@/lib/tracks-by-id";
import { cn } from "@/lib/utils";

const VISIBLE_ROWS = 50;

const RIGHT_SIDEBAR_WIDTH = "20rem";

const TABS = [
  { Content: QueuePanel, id: "queue", label: "Up next" },
  { Content: TrackDetails, id: "details", label: "Details" },
] as const;

export type RightSidebarTab = (typeof TABS)[number]["id"];

function isRightSidebarTab(value: unknown): value is RightSidebarTab {
  return TABS.some((tab) => tab.id === value);
}

export function RightSidebar({
  open,
  onOpenChange,
  onTabChange,
  tab,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTabChange: (tab: RightSidebarTab) => void;
  tab: RightSidebarTab;
}) {
  const style: SidebarStyle = { "--sidebar-width": RIGHT_SIDEBAR_WIDTH };

  return (
    <Sidebar
      aria-label="Right sidebar"
      aria-hidden={!open}
      className="bg-page group-data-[side=right]:border-l-0 md:absolute! md:h-auto!"
      id="right-sidebar"
      inert={!open}
      onOpenChange={onOpenChange}
      open={open}
      role="complementary"
      side="right"
      style={style}
    >
      {open && (
        <Tabs.Root
          className="flex min-h-0 flex-1 flex-col"
          onValueChange={(value) => {
            if (isRightSidebarTab(value)) onTabChange(value);
          }}
          value={tab}
        >
          <SidebarHeader className="h-16 shrink-0 flex-row items-start p-0 px-5 pt-5 [-webkit-app-region:drag]">
            <Tabs.List className="flex gap-1 [-webkit-app-region:no-drag]">
              {TABS.map(({ id, label }) => (
                <Tabs.Tab
                  className="flex h-7 cursor-pointer items-center rounded-full px-3 text-meta font-medium text-secondary hover:text-primary data-active:bg-control data-active:text-primary"
                  key={id}
                  value={id}
                >
                  {label}
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </SidebarHeader>
          <SidebarPlaybackNotices />
          {TABS.map(({ Content, id }) => (
            <Tabs.Panel className="flex min-h-0 flex-1 flex-col" key={id} value={id}>
              <Content />
            </Tabs.Panel>
          ))}
        </Tabs.Root>
      )}
    </Sidebar>
  );
}

function SidebarPlaybackNotices() {
  const { notices } = usePlayback();

  return <PlaybackNotices aria-hidden className="px-5 pb-4 empty:hidden" notices={notices} />;
}

function sourceLabel(source: QueueSource) {
  switch (source.kind) {
    case "all-tracks":
      return "All tracks";
    case "liked":
      return "Liked";
    case "playlist":
    case "deleted-playlist":
      return source.title;
  }
}

function QueuePanel() {
  const playback = usePlayback();
  const library = useMusicLibrary();
  const playButtons = useRef(new Map<string, HTMLButtonElement>());
  const [queueNotice, setQueueNotice] = useState("");

  const laneHeadings = useRef<Record<QueueLane, HTMLHeadingElement | null>>({
    manual: null,
    source: null,
  });

  const currentHeading = useRef<HTMLHeadingElement>(null);

  const tracksById = getTracksById(library.tracks);

  const queue = playback.queue;

  const sourceName = queue ? sourceLabel(queue.source) : "source";

  const finished = queue?.finished ?? false;

  const lanes = [
    { name: "manual" as const, title: "Next in queue", items: queue?.manualQueue ?? [] },
    { name: "source" as const, title: `Next from ${sourceName}`, items: queue?.sourceQueue ?? [] },
  ].filter((lane) => lane.items.length > 0 || (lane.name === "source" && !finished));

  const remove = (
    queueItemId: string,
    items: readonly QueueItem[],
    index: number,
    lane: QueueLane,
  ) => {
    const nextId = items[index + 1]?.queueItemId ?? items[index - 1]?.queueItemId;
    playback.removeQueueItem(queueItemId);

    requestAnimationFrame(() => {
      const target = nextId ? playButtons.current.get(nextId) : null;
      (target ?? laneHeadings.current[lane] ?? laneHeadings.current.source)?.focus();
    });
  };

  const clearManualQueue = () => {
    playback.clearManualQueue();
    setQueueNotice("");

    requestAnimationFrame(() => {
      (laneHeadings.current.source ?? currentHeading.current)?.focus();
      setQueueNotice("Manual queue cleared");
    });
  };

  return (
    <>
      <p className="sr-only" role="status">
        {queueNotice}
      </p>
      <SidebarContent
        className="gap-4 pb-2 scroll-area-scrollbar [scrollbar-width:auto]! [&::-webkit-scrollbar]:block!"
        onPointerOver={showTruncatedText}
      >
        {!queue ? (
          <div className="flex flex-col gap-1 px-5">
            <p className="text-body font-medium text-primary">Nothing queued</p>
            <p className="text-meta text-secondary">Double-click a track to play it.</p>
          </div>
        ) : (
          <>
            <SidebarGroup className="gap-1 px-5 py-0">
              <QueueSectionHeading headingRef={currentHeading} id="queue-current">
                Now playing
              </QueueSectionHeading>
              {queue.current ? (
                <div className="flex h-11 items-center gap-3" data-slot="queue-current">
                  <QueueTrack
                    item={queue.current}
                    phase={playback.phase}
                    track={tracksById.get(queue.current.trackId)}
                  />
                </div>
              ) : (
                <div className="flex h-11 items-center" data-slot="queue-finished">
                  <p
                    className="min-w-0 flex-1 truncate text-body font-medium text-primary"
                    data-truncate
                  >
                    End of {sourceName}
                  </p>
                </div>
              )}
            </SidebarGroup>

            {lanes.map((lane) => (
              <SidebarGroup className="gap-1 px-5 py-0" key={lane.name}>
                <QueueSectionHeading
                  headingRef={(element) => {
                    laneHeadings.current[lane.name] = element;
                  }}
                  id={`queue-${lane.name}`}
                  onClear={lane.name === "manual" ? clearManualQueue : undefined}
                >
                  {lane.title}
                </QueueSectionHeading>
                {lane.name === "source" && queue.source.kind === "deleted-playlist" && (
                  <p className="text-meta text-secondary">Playlist deleted</p>
                )}
                {lane.items.length === 0 ? (
                  <p className="text-meta text-secondary">Nothing up next</p>
                ) : (
                  <>
                    <SidebarMenu className="gap-1">
                      {lane.items.slice(0, VISIBLE_ROWS).map((item, index) => (
                        <QueueRow
                          item={item}
                          key={item.queueItemId}
                          onJump={() => {
                            playback.jumpToQueueItem(item.queueItemId);
                            requestAnimationFrame(() => currentHeading.current?.focus());
                          }}
                          onRemove={() => remove(item.queueItemId, lane.items, index, lane.name)}
                          playRef={(element) => {
                            if (element) playButtons.current.set(item.queueItemId, element);
                            else playButtons.current.delete(item.queueItemId);
                          }}
                          track={tracksById.get(item.trackId)}
                        />
                      ))}
                    </SidebarMenu>
                    {lane.items.length > VISIBLE_ROWS && (
                      <p className="flex h-8 items-center text-meta text-secondary">
                        {(lane.items.length - VISIBLE_ROWS).toLocaleString()} more
                      </p>
                    )}
                  </>
                )}
              </SidebarGroup>
            ))}
          </>
        )}
      </SidebarContent>
    </>
  );
}

function QueueSectionHeading({
  children,
  headingRef,
  id,
  onClear,
}: {
  children: ReactNode;
  headingRef: Ref<HTMLHeadingElement>;
  id: string;
  onClear?: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <SidebarGroupLabel
        className="h-6 min-w-0 flex-1 px-0"
        id={id}
        render={<h3 ref={headingRef} />}
        tabIndex={-1}
      >
        <span className="truncate" data-truncate>
          {children}
        </span>
      </SidebarGroupLabel>
      {onClear && (
        <button
          aria-label="Clear manual queue"
          className="h-6 shrink-0 cursor-pointer rounded-sm text-meta text-primary"
          onClick={onClear}
          type="button"
        >
          Clear
        </button>
      )}
    </div>
  );
}

function QueueRow({
  item,
  onJump,
  onRemove,
  playRef,
  track,
}: {
  item: QueueItem;
  onJump: () => void;
  onRemove: () => void;
  playRef: (element: HTMLButtonElement | null) => void;
  track?: Track;
}) {
  const title = track?.title ?? `Track ${item.trackId}`;
  const unavailable = !track?.available;

  const menuItems = (
    <DropdownMenuItem
      className="h-6 pr-3 [&_svg]:text-inherit data-highlighted:[&_svg]:text-inherit"
      onClick={onRemove}
    >
      Remove from queue
      <DropdownMenuShortcut
        aria-hidden="true"
        className="flex pl-2 font-sans text-body tracking-[0.04em]"
      >
        <BackspaceIcon className="size-3" weight="bold" />
      </DropdownMenuShortcut>
    </DropdownMenuItem>
  );

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        render={<SidebarMenuItem className="-mx-2 rounded-lg hover:bg-raised" />}
      >
        <button
          aria-disabled={unavailable}
          aria-label={unavailable ? `${title} unavailable` : `Play ${title} now`}
          className="flex h-11 w-full items-center gap-3 rounded-lg px-2 text-left focus-visible:-outline-offset-2"
          onClick={unavailable ? undefined : onJump}
          ref={playRef}
          type="button"
        >
          <QueueTrack item={item} track={track} />
        </button>
        <QueueRowMenu title={title}>{menuItems}</QueueRowMenu>
      </ContextMenu.Trigger>
      <DropdownMenuContent className="inset-ring-0" side="right" sideOffset={0}>
        {menuItems}
      </DropdownMenuContent>
    </ContextMenu.Root>
  );
}

function QueueTrack({
  item,
  phase,
  track,
}: {
  item: QueueItem;
  phase?: PlaybackPhase;
  track?: Track;
}) {
  const unavailable = !track?.available;

  return (
    <>
      <TrackArtwork
        artworkUrl={track?.artworkUrl ?? null}
        className={cn("size-8", unavailable && "opacity-disabled")}
        phase={phase}
      />
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block truncate text-left text-body",
            unavailable ? "text-disabled" : phase ? "text-accent" : "text-primary",
          )}
          data-truncate
          dir="auto"
        >
          {track?.title ?? `Track ${item.trackId}`}
        </span>
        <span
          className={cn(
            "block truncate text-left text-meta",
            unavailable ? "text-disabled" : "text-secondary",
          )}
          data-truncate
          dir="auto"
        >
          {formatArtists(track?.artists)}
        </span>
      </span>
      {unavailable && <span className="shrink-0 text-meta text-secondary">Unavailable</span>}
    </>
  );
}

function QueueRowMenu({ children, title }: { children: ReactNode; title: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={`More options for ${title}`}
            className="absolute top-2 right-2 size-7 opacity-0 group-hover/menu-item:opacity-100 group-has-focus-visible/menu-item:opacity-100 hover:not-data-disabled:bg-track data-popup-open:bg-track data-popup-open:opacity-100"
            onMouseDown={(event) => event.preventDefault()}
            size="icon"
            static
            variant="row-action"
          />
        }
      >
        <DotsThreeIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="inset-ring-0">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
