import { useEffect, useRef, useState } from 'react';
import type { Stage } from '../scene/glStage';
import type { RoomAtmosphereScene, RoomLook } from '../scene/scenes/roomAtmosphere';
import { linearColor } from '../scene/math';
import type { MotionMode, MuseumRoomFamily } from './museumVisualIdentity';

interface RoomAtmosphereProps {
  family: MuseumRoomFamily;
  colors: readonly [string, string, string];
  density: number;
  angle: number;
  motion: MotionMode;
  onLiveChange(live: boolean): void;
}

const CAN_RENDER_STAGE = typeof WebGL2RenderingContext !== 'undefined';

/** The air behind a room. Purely decorative: it never carries information. */
export default function RoomAtmosphere({ family, colors, density, angle, motion, onLiveChange }: RoomAtmosphereProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const sceneRef = useRef<RoomAtmosphereScene | null>(null);
  const [live, setLive] = useState(false);
  const [first, second, third] = colors;

  const lookRef = useRef<RoomLook | null>(null);
  const motionRef = useRef(motion);

  useEffect(() => {
    const look: RoomLook = { family, density, angle, colors: [linearColor(first), linearColor(second), linearColor(third)] };
    lookRef.current = look;
    sceneRef.current?.setLook(look);
    stageRef.current?.wake();
  }, [angle, density, family, first, second, third]);

  useEffect(() => {
    motionRef.current = motion;
    sceneRef.current?.setStill(motion === 'static');
    stageRef.current?.setMotion(motion);
  }, [motion]);

  useEffect(() => {
    onLiveChange(live);
    return () => onLiveChange(false);
  }, [live, onLiveChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let cancelled = false;
    let stop = () => {};
    const start = async () => {
      const [{ createStage }, { createRoomAtmosphere }, { readScenePalette, watchTheme }] = await Promise.all([
        import('../scene/glStage'), import('../scene/scenes/roomAtmosphere'), import('../scene/themePalette'),
      ]);
      if (cancelled || !lookRef.current) return;
      const scene = createRoomAtmosphere(lookRef.current);
      scene.setStill(motionRef.current === 'static');
      // Haze has no fine detail, so it is painted at half resolution and stays cheap.
      const stage = createStage({
        canvas, scene, motion: motionRef.current, palette: readScenePalette(), pointerTarget: document.documentElement, maxPixelRatio: 0.6,
        onState: state => { if (!cancelled) setLive(state === 'ready'); },
      });
      if (!stage) return;
      sceneRef.current = scene;
      stageRef.current = stage;
      const stopTheme = watchTheme(palette => stage.setPalette(palette));
      const onScroll = () => { if (motionRef.current === 'static') stage.wake(); };
      window.addEventListener('scroll', onScroll, { passive: true });
      stop = () => {
        window.removeEventListener('scroll', onScroll);
        stopTheme();
        stage.dispose();
        stageRef.current = null;
        sceneRef.current = null;
      };
    };
    start().catch(() => { if (!cancelled) setLive(false); });
    return () => {
      cancelled = true;
      stop();
    };
  }, []);

  return CAN_RENDER_STAGE ? <canvas ref={canvasRef} className="room-atmosphere" data-live={live} /> : null;
}
