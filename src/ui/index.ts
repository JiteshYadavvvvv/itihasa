export interface HudElements {
  fpsReadout: HTMLElement | null;
  scrollReadout: HTMLElement | null;
}

export function queryHudElements(): HudElements {
  return {
    fpsReadout: document.getElementById('fps-readout'),
    scrollReadout: document.getElementById('scroll-readout'),
  };
}

