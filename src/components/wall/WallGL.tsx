"use client";

import { useEffect, useRef } from "react";
import type { WallScene } from "./wallScene";

const WIDE = "(min-width: 1500px)";

// a cheap check: making a throwaway WebGL context costs half a second on some GPUs; if the
// real one then fails, buildWall throws and the CSS monument stays
function hasWebGL() {
  return typeof window !== "undefined" && "WebGL2RenderingContext" in window;
}

/**
 * Draws the monument's stone, light and garden with three.js behind the HTML
 * of the wall, on wide screens with WebGL, unless the visitor asked for high
 * contrast. Until it is ready, and wherever it is not used, the CSS monument
 * stays as it is. three.js is loaded only when it is used.
 */
export function WallGL() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const view = canvas?.closest<HTMLElement>(".m3-view");
    if (!canvas || !view || !hasWebGL()) return;
    const mq = window.matchMedia(WIDE);
    const html = document.documentElement;
    let scene: WallScene | null = null;
    let starting = false;
    let alive = true;
    let ro: ResizeObserver | null = null;
    let frame = 0;

    const wanted = () => mq.matches && html.dataset.a11yContrast !== "high";

    const start = async () => {
      if (scene || starting) return;
      starting = true;
      try {
        await document.fonts.ready;
        const { buildWall } = await import("./wallScene");
        if (!alive || !wanted()) return;
        scene = await buildWall(view, canvas);
        if (!alive || !wanted()) {
          scene.dispose();
          scene = null;
          return;
        }
        const s = scene;
        // draw, and only then swap the CSS monument for the drawing: never a blank frame between them
        const draw = () => {
          if (scene !== s) return;
          s.resize();
          view.dataset.gl = "on";
        };
        frame = requestAnimationFrame(draw);
        // (fires once at once on observe, which also covers the first frame)
        ro = new ResizeObserver(() => {
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(draw);
        });
        ro.observe(view);
      } catch (err) {
        // the CSS monument stays; say why while developing
        if (process.env.NODE_ENV !== "production") console.error("WallGL:", err);
      } finally {
        starting = false;
      }
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      ro?.disconnect();
      ro = null;
      delete view.dataset.gl;
      scene?.dispose();
      scene = null;
    };

    const update = () => (wanted() ? void start() : stop());
    mq.addEventListener("change", update);
    const mo = new MutationObserver(update);
    mo.observe(html, { attributes: true, attributeFilter: ["data-a11y-contrast"] });
    update();

    return () => {
      alive = false;
      mq.removeEventListener("change", update);
      mo.disconnect();
      stop();
    };
  }, []);

  return <canvas ref={ref} className="m3-gl" aria-hidden="true" />;
}
