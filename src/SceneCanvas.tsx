import { useEffect, useRef } from "react";
import { startLoop } from "./scene/loop";
import { type Look, mix } from "./scene/looks";
import { createScene, type SceneRenderer } from "./scene/render";

const TRANSITION_MS = 900;

/** Art size for a screen: every art pixel covers a whole number of device pixels. */
export function artSize(cssWidth: number, cssHeight: number, ratio: number) {
  const scale = Math.max(1, Math.floor(Math.min(cssWidth / 160, cssHeight / 300) * ratio)) / ratio;
  return { scale, width: Math.ceil(cssWidth / scale), height: Math.ceil(cssHeight / scale) };
}

export function SceneCanvas({ look }: { look: Look }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetRef = useRef(look);
  const changedAtRef = useRef(0);
  const refreshRef = useRef(() => {});

  useEffect(() => {
    const canvas = canvasRef.current!;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) return;

    let scene: SceneRenderer | null = null;
    let image: ImageData | null = null;
    let target = targetRef.current;
    let from = target;
    let shown = target;
    let startedAt = Number.NEGATIVE_INFINITY;

    const draw = (seconds: number, still: boolean) => {
      if (!scene || !image) return;
      if (target !== targetRef.current) {
        from = shown;
        target = targetRef.current;
        startedAt = changedAtRef.current;
      }
      // Real time, not the capped scene clock: slow frames must not stretch the change.
      const progress = still ? 1 : Math.min(1, (performance.now() - startedAt) / TRANSITION_MS);
      shown = progress < 1 ? mix(from, target, progress * progress * (3 - 2 * progress)) : target;
      if (still) startedAt = Number.NEGATIVE_INFINITY;
      scene.render(image.data, shown, seconds);
      context.putImageData(image, 0, 0);
    };

    const loop = startLoop(draw);
    refreshRef.current = loop.refresh;

    const resize = () => {
      const { clientWidth, clientHeight } = canvas.parentElement!;
      if (!clientWidth || !clientHeight) return;
      const size = artSize(clientWidth, clientHeight, window.devicePixelRatio || 1);
      if (canvas.width === size.width && canvas.height === size.height && scene) return;
      canvas.width = size.width;
      canvas.height = size.height;
      canvas.style.width = `${size.width * size.scale}px`;
      canvas.style.height = `${size.height * size.scale}px`;
      scene = createScene(size.width, size.height);
      image = context.createImageData(size.width, size.height);
      loop.refresh();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas.parentElement!);
    resize();

    return () => {
      observer.disconnect();
      loop.stop();
    };
  }, []);

  useEffect(() => {
    targetRef.current = look;
    changedAtRef.current = performance.now();
    refreshRef.current();
  }, [look]);

  return (
    <div className="scene" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
