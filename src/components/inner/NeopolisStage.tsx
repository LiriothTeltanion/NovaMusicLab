import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Stage, StageState } from '../../scene/glStage';
import type { NeopolisScene, NeopolisState } from '../../scene/scenes/neopolis';
import type { MotionMode } from '../museumVisualIdentity';
import type { CityModel } from './neopolisModel';
import {
  districtViewOf, overviewOf, pickTower, roofOnScreen, towerViewOf, viewDistance, type CityPlan, type CityView, type Framing,
} from './neopolisPlan';
import { estimateLabelWidth, LABEL_HEIGHT, placeLabels, type PlacedLabel } from './cityLabels';
import NeopolisStill from './NeopolisStill';

export type CityFocus =
  | { kind: 'overview' }
  | { kind: 'district'; index: number }
  | { kind: 'tower'; index: number };

export interface CityClearance {
  /** Centre of the free part of the picture, -1 left .. 1 right. */
  slot: number;
  /** Lowest line no text covers, -1 when the whole height is free. */
  floor: number;
}

interface NeopolisStageProps {
  model: CityModel;
  plan: CityPlan;
  focus: CityFocus;
  clearance: CityClearance;
  /** Artist picked by the visitor or by a year key. */
  tower: number | null;
  hover: number | null;
  months: readonly [number, number] | null;
  /** 0..1, how far the light climbs. */
  light: number;
  motion: MotionMode;
  /** Plain description for people who cannot see the picture. */
  label: string;
  formatPlays(plays: number): string;
  onHover(tower: number | null): void;
  onPick(tower: number): void;
}

const CAN_RENDER_STAGE = typeof WebGL2RenderingContext !== 'undefined';
const LOOK_LIMIT = 0.62;
const DRAG_THRESHOLD = 6;

export default function NeopolisStage({
  model, plan, focus, clearance, tower, hover, months, light, motion, label, formatPlays, onHover, onPick,
}: NeopolisStageProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<NeopolisScene | null>(null);
  const stageRef = useRef<Stage | null>(null);
  const drawnRef = useRef<{ view: CityView; aspect: number } | null>(null);
  const dragRef = useRef<{ id: number; x: number; from: number; moved: boolean } | null>(null);
  const [state, setState] = useState<StageState | 'waiting'>('waiting');
  const [size, setSize] = useState({ width: 1216, height: 720 });
  const [look, setLook] = useState(0);
  const live = state === 'ready';
  const aspect = size.width / size.height;

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;
    const measure = () => {
      const width = frame.clientWidth;
      const height = frame.clientHeight;
      if (width > 0 && height > 0) setSize(current => (current.width === width && current.height === height ? current : { width, height }));
    };
    measure();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(frame);
    return () => observer?.disconnect();
  }, []);

  // A new subject always starts from its own framing, not from where the last drag ended.
  const subject = focus.kind === 'overview' ? 'overview' : `${focus.kind}-${focus.index}`;
  const [lookSubject, setLookSubject] = useState(subject);
  if (lookSubject !== subject) {
    setLookSubject(subject);
    setLook(0);
  }

  const { slot, floor } = clearance;
  const goal = useMemo<CityView>(() => {
    const framing: Framing = { aspect, slot, floor };
    const view = focus.kind === 'tower' ? towerViewOf(plan, focus.index, framing)
      : focus.kind === 'district' ? districtViewOf(plan, focus.index, framing)
        : overviewOf(plan, framing);
    return look === 0 ? view : { ...view, yaw: view.yaw + look };
  }, [aspect, floor, focus, look, plan, slot]);

  const sceneState = useMemo<NeopolisState>(() => ({
    view: goal,
    lit: light,
    tower,
    hover: hover === tower ? null : hover,
    district: focus.kind === 'overview' ? null : focus.kind === 'district' ? focus.index : model.towers[focus.index]?.district ?? null,
    months,
    quiet: focus.kind === 'overview' ? 0.62 : 0.34,
  }), [focus, goal, hover, light, model, months, tower]);

  const labels = useMemo<PlacedLabel[]>(() => {
    const here = sceneState.district;
    const wanted = [
      ...(tower === null ? [] : [tower]),
      ...(tower !== null ? [] : here === null ? model.towers.map((_, index) => index) : model.districts[here]?.towers ?? []),
    ];
    const anchors = wanted.slice(0, 40).flatMap(index => {
      const roof = roofOnScreen(plan, goal, aspect, index);
      const item = model.towers[index];
      if (!roof || !item) return [];
      return [{ index, x: roof.x * size.width, y: roof.y * size.height, width: estimateLabelWidth(`${item.name} ${formatPlays(item.plays)}`) }];
    });
    const free = size.height * (1 - (floor + 1) / 2);
    const middle = (slot / 2 + 0.5) * size.width;
    const half = Math.min(middle, size.width - middle) - 10;
    const wide = size.width >= 760;
    return placeLabels(anchors, {
      left: wide && here !== null ? middle - half : 10,
      right: wide && here !== null ? middle + half : size.width - 10,
      top: 14,
      bottom: free - 10,
    });
  }, [aspect, floor, formatPlays, goal, model, plan, sceneState.district, size, slot, tower]);

  const stateRef = useRef(sceneState);
  const motionRef = useRef(motion);
  useEffect(() => {
    stateRef.current = sceneState;
    sceneRef.current?.set(sceneState);
    stageRef.current?.wake();
  }, [sceneState]);
  useEffect(() => {
    motionRef.current = motion;
    sceneRef.current?.setInstant(motion === 'static');
    stageRef.current?.setMotion(motion);
  }, [motion]);

  /** Names follow the roofs of the frame that was really drawn, without re-rendering React. */
  const placeNames = useCallback((view: CityView, ratio: number) => {
    drawnRef.current = { view, aspect: ratio };
    const layer = labelsRef.current;
    if (!layer) return;
    const settled = viewDistance(view, stateRef.current.view) < 0.22;
    layer.dataset.settled = String(settled);
    const width = layer.clientWidth;
    const height = layer.clientHeight;
    for (const element of Array.from(layer.children)) {
      if (!(element instanceof HTMLElement)) continue;
      const roof = roofOnScreen(plan, view, ratio, Number(element.dataset.tower));
      element.style.visibility = roof ? 'visible' : 'hidden';
      if (roof) element.style.transform = `translate(${(roof.x * width).toFixed(1)}px, ${(roof.y * height).toFixed(1)}px)`;
    }
  }, [plan]);

  useLayoutEffect(() => {
    if (!live) placeNames(goal, aspect);
    else if (drawnRef.current) placeNames(drawnRef.current.view, drawnRef.current.aspect);
  }, [aspect, goal, labels, live, placeNames]);

  useEffect(() => {
    const holder = slotRef.current;
    const frame = frameRef.current;
    if (!holder || !frame || !CAN_RENDER_STAGE) return undefined;
    let cancelled = false;
    let stop = () => {};
    // A fresh canvas per run: an engine that was disposed gives its context back for good.
    const canvas = document.createElement('canvas');
    const start = async () => {
      const [{ createStage }, { createNeopolis }, { readCityPalette, watchCityTheme }] = await Promise.all([
        import('../../scene/glStage'), import('../../scene/scenes/neopolis'), import('./cityPalette'),
      ]);
      if (cancelled) return;
      holder.replaceChildren(canvas);
      const scene = createNeopolis(model, plan, stateRef.current, placeNames);
      scene.setInstant(motionRef.current === 'static');
      const stage = createStage({
        canvas, scene, motion: motionRef.current, palette: readCityPalette(), pointerTarget: frame,
        onState: next => { if (!cancelled) setState(next); },
      });
      if (!stage) return;
      sceneRef.current = scene;
      stageRef.current = stage;
      const stopTheme = watchCityTheme(palette => stage.setPalette(palette));
      stop = () => {
        stopTheme();
        stage.dispose();
        stageRef.current = null;
        sceneRef.current = null;
      };
    };
    let idle = 0;
    let timer = 0;
    const run = () => { start().catch(() => { if (!cancelled) setState('unavailable'); }); };
    const requestIdle = Reflect.get(window, 'requestIdleCallback') as Window['requestIdleCallback'] | undefined;
    if (requestIdle) idle = requestIdle.call(window, run, { timeout: 700 });
    else timer = window.setTimeout(run, 120);
    return () => {
      cancelled = true;
      if (idle) (Reflect.get(window, 'cancelIdleCallback') as Window['cancelIdleCallback'] | undefined)?.call(window, idle);
      window.clearTimeout(timer);
      stop();
      canvas.remove();
    };
  }, [model, placeNames, plan]);

  const towerAt = (event: ReactPointerEvent<HTMLDivElement>): number | null => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return null;
    const drawn = live && drawnRef.current ? drawnRef.current : { view: goal, aspect };
    const x = ((event.clientX - box.left) / box.width) * 2 - 1;
    const y = 1 - ((event.clientY - box.top) / box.height) * 2;
    return pickTower(plan, drawn.view, drawn.aspect, x, y, (event.pointerType === 'touch' ? 52 : 30) / box.height);
  };

  return (
    <div
      ref={frameRef}
      className="np-stage"
      role="img"
      aria-label={label}
      data-live={live}
      data-testid="neopolis-stage"
      onPointerDown={event => {
        if (event.button !== 0) return;
        dragRef.current = { id: event.pointerId, x: event.clientX, from: look, moved: false };
      }}
      onPointerMove={event => {
        const drag = dragRef.current;
        if (drag && drag.id === event.pointerId) {
          const travel = event.clientX - drag.x;
          if (!drag.moved && Math.abs(travel) > DRAG_THRESHOLD) {
            drag.moved = true;
            event.currentTarget.setPointerCapture?.(event.pointerId);
            event.currentTarget.dataset.dragging = 'true';
            onHover(null);
          }
          if (drag.moved) setLook(Math.max(-LOOK_LIMIT, Math.min(LOOK_LIMIT, drag.from - (travel / size.width) * 1.5)));
          return;
        }
        if (event.pointerType !== 'touch') onHover(towerAt(event));
      }}
      onPointerUp={event => {
        const drag = dragRef.current;
        dragRef.current = null;
        delete event.currentTarget.dataset.dragging;
        if (!drag || drag.moved) return;
        const hit = towerAt(event);
        if (hit !== null) onPick(hit);
      }}
      onPointerCancel={event => {
        dragRef.current = null;
        delete event.currentTarget.dataset.dragging;
      }}
      onPointerLeave={() => onHover(null)}
      style={{ cursor: hover !== null ? 'pointer' : undefined }}
    >
      {live ? null : <NeopolisStill model={model} plan={plan} state={sceneState} aspect={aspect} />}
      <div ref={slotRef} className="np-stage__live" />
      <div ref={labelsRef} className="np-stage__names" aria-hidden="true">
        {labels.map(item => {
          const artist = model.towers[item.index];
          return (
            <div key={item.index} className="np-name" data-tower={item.index} data-chosen={item.index === tower}>
              <i style={{ height: item.lift + 10 }} />
              <span style={{ bottom: item.lift + 10, marginInlineStart: 0, transform: `translateX(calc(-50% + ${item.nudge.toFixed(0)}px))`, height: LABEL_HEIGHT }} dir="auto">
                <bdi>{artist.name}</bdi> <em>{formatPlays(artist.plays)}</em>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
