import { describe, expect, it } from "vite-plus/test";
import {
  type OpenSidebars,
  type Sidebar,
  nextOpenSidebars,
  visibleSidebars,
} from "./sidebar-layout";

function windowWith(preferred: OpenSidebars, fitsBoth: boolean) {
  let state = { fitsBoth, preferred };

  return {
    resize(nextFitsBoth: boolean) {
      state = { ...state, fitsBoth: nextFitsBoth };
    },
    toggle(sidebar: Sidebar) {
      const isVisible = visibleSidebars(state.preferred, state.fitsBoth)[sidebar];
      state = {
        ...state,
        preferred: nextOpenSidebars(state.preferred, sidebar, !isVisible, state.fitsBoth),
      };
    },
    visible: () => visibleSidebars(state.preferred, state.fitsBoth),
  };
}

const both = { library: true, queue: true };

describe("sidebars in a window that fits both", () => {
  it("shows each sidebar the user opened", () => {
    const sidebars = windowWith({ library: true, queue: false }, true);

    sidebars.toggle("queue");

    expect(sidebars.visible()).toEqual(both);
  });
});

describe("sidebars in a window too narrow for both", () => {
  it("closes the queue first and keeps the library when the window shrinks", () => {
    const sidebars = windowWith(both, true);

    sidebars.resize(false);

    expect(sidebars.visible()).toEqual({ library: true, queue: false });
  });

  it("reopens the queue it closed when room returns", () => {
    const sidebars = windowWith(both, true);

    sidebars.resize(false);
    sidebars.resize(true);

    expect(sidebars.visible()).toEqual(both);
  });

  it("closes the library when the user opens the queue, and keeps it closed when room returns", () => {
    const sidebars = windowWith(both, false);

    sidebars.toggle("queue");
    expect(sidebars.visible()).toEqual({ library: false, queue: true });

    sidebars.resize(true);
    expect(sidebars.visible()).toEqual({ library: false, queue: true });
  });

  it("closes the queue when the user opens the library", () => {
    const sidebars = windowWith({ library: false, queue: true }, false);

    sidebars.toggle("library");

    expect(sidebars.visible()).toEqual({ library: true, queue: false });
  });

  it("shows the queue the width closed once the user hides the library", () => {
    const sidebars = windowWith(both, false);

    sidebars.toggle("library");
    expect(sidebars.visible()).toEqual({ library: false, queue: true });

    sidebars.resize(true);
    expect(sidebars.visible()).toEqual({ library: false, queue: true });
  });

  it("keeps a sidebar closed when the user hides it", () => {
    const sidebars = windowWith({ library: false, queue: true }, false);

    sidebars.toggle("queue");
    sidebars.resize(true);

    expect(sidebars.visible()).toEqual({ library: false, queue: false });
  });
});
