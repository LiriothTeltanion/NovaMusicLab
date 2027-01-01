/**
 * Small WebGL2 stage shared by every illustrated scene of the museum.
 *
 * It owns what no scene should have to repeat: probing the graphics card,
 * high-dynamic-range rendering with glow, the frame budget, pausing when nobody
 * looks, and handing over to the static fallback when the context is missing or
 * lost. A scene only builds its geometry and draws it.
 */
import type { MotionMode } from '../components/museumVisualIdentity';
import { COMPOSITE_FRAGMENT, DOWNSAMPLE_FRAGMENT, FULLSCREEN_VERTEX, UPSAMPLE_FRAGMENT } from './glsl/common';

export type Rgb = readonly [number, number, number];

export interface ScenePalette {
  /** Linear-light colours taken from the active theme. */
  cyan: Rgb;
  pink: Rgb;
  violet: Rgb;
  blue: Rgb;
  background: Rgb;
  light: boolean;
}

export interface SceneFrame {
  gl: WebGL2RenderingContext;
  /** Drawing-buffer size in device pixels. */
  width: number;
  height: number;
  /** Seconds of visible animation; it does not advance while the scene rests. */
  time: number;
  /** Eased pointer, -1..1 on both axes, 0 at rest. */
  pointerX: number;
  pointerY: number;
  /** 0..1 opening reveal; already 1 in static mode. */
  reveal: number;
  palette: ScenePalette;
}

export interface SceneProgram {
  /** Optional pass into the scene's own targets, before the main target is bound. */
  prepare?(frame: SceneFrame): void;
  /** Draws into the bound high-dynamic-range target. */
  render(frame: SceneFrame): void;
  /** True while something is still easing and needs another frame. */
  isBusy?(): boolean;
  dispose(): void;
}

export interface SceneGrade {
  bloom: number;
  grain: number;
  vignette: number;
  exposure: number;
}

export interface SceneDefinition {
  create(gl: WebGL2RenderingContext): SceneProgram;
  grade?: Partial<SceneGrade>;
  revealSeconds?: number;
}

export type StageState = 'ready' | 'unavailable' | 'lost';

export interface StageOptions {
  canvas: HTMLCanvasElement;
  scene: SceneDefinition;
  motion: MotionMode;
  palette: ScenePalette;
  /** Element whose pointer movement steers the scene; defaults to the canvas. */
  pointerTarget?: HTMLElement;
  /** Upper bound for the device pixel ratio. */
  maxPixelRatio?: number;
  onState?(state: StageState): void;
}

export interface Stage {
  setMotion(motion: MotionMode): void;
  setPalette(palette: ScenePalette): void;
  /** Ask for a redraw after the scene's own data or focus changed. */
  wake(): void;
  dispose(): void;
}

const DEFAULT_GRADE: SceneGrade = { bloom: 0.85, grain: 0.035, vignette: 0.42, exposure: 1 };
const FRAME_INTERVAL_MS = 1000 / 30 - 2;
const REST_AFTER_MS = 40_000;
const BLOOM_LEVELS = 5;
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|basic render|software/i;

export function compileProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const program = gl.createProgram();
  const shaders = ([[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const).map(([type, source]) => {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('The graphics context refused a shader');
    gl.shaderSource(shader, `#version 300 es\n${source}`);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    const detail = [...shaders.map(shader => gl.getShaderInfoLog(shader)), gl.getProgramInfoLog(program)].filter(Boolean).join('\n');
    throw new Error(`Scene shader failed: ${detail}`);
  }
  for (const shader of shaders) gl.deleteShader(shader);
  return program;
}

/** Looks uniforms up once and hands back a typed, memoised accessor. */
export function uniformsOf(gl: WebGL2RenderingContext, program: WebGLProgram) {
  const cache = new Map<string, WebGLUniformLocation | null>();
  return (name: string) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
    return cache.get(name) ?? null;
  };
}

interface Target { framebuffer: WebGLFramebuffer; texture: WebGLTexture; width: number; height: number }

function createTarget(gl: WebGL2RenderingContext, width: number, height: number, hdr: boolean): Target {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, hdr ? gl.RGBA16F : gl.RGBA8, width, height);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  return { framebuffer, texture, width, height };
}

/**
 * Returns a usable hardware context or null. A throwaway canvas is probed first
 * because a canvas that once handed out a slow software context cannot be reused.
 */
function acquireContext(canvas: HTMLCanvasElement): WebGL2RenderingContext | null {
  try {
    const probe = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!probe) return null;
    const info = probe.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(probe.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : probe.RENDERER));
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    if (SOFTWARE_RENDERER.test(renderer)) return null;
    return canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  } catch {
    return null;
  }
}

class Pipeline {
  private readonly gl: WebGL2RenderingContext;
  private multisample: { framebuffer: WebGLFramebuffer; color: WebGLRenderbuffer; depth: WebGLRenderbuffer } | null = null;
  private resolve: Target | null = null;
  private bloom: Target[] = [];
  private readonly down: WebGLProgram;
  private readonly up: WebGLProgram;
  private readonly composite: WebGLProgram;
  private readonly downUniforms: ReturnType<typeof uniformsOf>;
  private readonly upUniforms: ReturnType<typeof uniformsOf>;
  private readonly compositeUniforms: ReturnType<typeof uniformsOf>;
  private readonly empty: WebGLVertexArrayObject;
  private readonly hdr: boolean;
  width = 0;
  height = 0;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.hdr = Boolean(gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('OES_texture_float_linear');
    this.down = compileProgram(gl, FULLSCREEN_VERTEX, DOWNSAMPLE_FRAGMENT);
    this.up = compileProgram(gl, FULLSCREEN_VERTEX, UPSAMPLE_FRAGMENT);
    this.composite = compileProgram(gl, FULLSCREEN_VERTEX, COMPOSITE_FRAGMENT);
    this.downUniforms = uniformsOf(gl, this.down);
    this.upUniforms = uniformsOf(gl, this.up);
    this.compositeUniforms = uniformsOf(gl, this.composite);
    this.empty = gl.createVertexArray();
  }

  resize(width: number, height: number) {
    if (width === this.width && height === this.height) return;
    const { gl } = this;
    this.releaseTargets();
    this.width = width;
    this.height = height;
    const format = this.hdr ? gl.RGBA16F : gl.RGBA8;
    const samples = Math.min(4, Number(gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES)?.[0] ?? 0));
    const color = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, color);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height);
    const depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, width, height);
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    this.multisample = { framebuffer, color, depth };
    this.resolve = createTarget(gl, width, height, this.hdr);
    let w = width;
    let h = height;
    for (let level = 0; level < BLOOM_LEVELS; level += 1) {
      w = Math.max(2, w >> 1);
      h = Math.max(2, h >> 1);
      this.bloom.push(createTarget(gl, w, h, this.hdr));
    }
  }

  begin() {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.multisample?.framebuffer ?? null);
    gl.viewport(0, 0, this.width, this.height);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  finish(grade: SceneGrade, time: number, palette: ScenePalette) {
    const { gl, multisample, resolve, bloom } = this;
    if (!multisample || !resolve) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, multisample.framebuffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolve.framebuffer);
    gl.blitFramebuffer(0, 0, this.width, this.height, 0, 0, this.width, this.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(this.empty);
    gl.activeTexture(gl.TEXTURE0);

    gl.useProgram(this.down);
    gl.uniform1i(this.downUniforms('uSource'), 0);
    let source = resolve;
    bloom.forEach((target, level) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
      gl.viewport(0, 0, target.width, target.height);
      gl.bindTexture(gl.TEXTURE_2D, source.texture);
      gl.uniform2f(this.downUniforms('uTexel'), 1 / source.width, 1 / source.height);
      gl.uniform1f(this.downUniforms('uThreshold'), level === 0 ? (palette.light ? 1.6 : 0.55) : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      source = target;
    });

    gl.useProgram(this.up);
    gl.uniform1i(this.upUniforms('uSource'), 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let level = bloom.length - 1; level > 0; level -= 1) {
      const from = bloom[level];
      const to = bloom[level - 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.framebuffer);
      gl.viewport(0, 0, to.width, to.height);
      gl.bindTexture(gl.TEXTURE_2D, from.texture);
      gl.uniform2f(this.upUniforms('uTexel'), 1 / from.width, 1 / from.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.composite);
    gl.bindTexture(gl.TEXTURE_2D, resolve.texture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bloom[0].texture);
    gl.uniform1i(this.compositeUniforms('uScene'), 0);
    gl.uniform1i(this.compositeUniforms('uBloom'), 1);
    gl.uniform2f(this.compositeUniforms('uResolution'), this.width, this.height);
    gl.uniform4f(this.compositeUniforms('uGrade'), grade.bloom * (palette.light ? 0.3 : 1), grade.grain, grade.vignette * (palette.light ? 0.2 : 1), grade.exposure);
    gl.uniform1f(this.compositeUniforms('uTime'), time);
    gl.uniform1f(this.compositeUniforms('uLight'), palette.light ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(null);
  }

  private releaseTargets() {
    const { gl } = this;
    if (this.multisample) {
      gl.deleteFramebuffer(this.multisample.framebuffer);
      gl.deleteRenderbuffer(this.multisample.color);
      gl.deleteRenderbuffer(this.multisample.depth);
      this.multisample = null;
    }
    for (const target of [...(this.resolve ? [this.resolve] : []), ...this.bloom]) {
      gl.deleteFramebuffer(target.framebuffer);
      gl.deleteTexture(target.texture);
    }
    this.resolve = null;
    this.bloom = [];
  }

  dispose() {
    this.releaseTargets();
    for (const program of [this.down, this.up, this.composite]) this.gl.deleteProgram(program);
    this.gl.deleteVertexArray(this.empty);
  }
}

/** Starts a scene on a canvas. Returns null when this device should keep the static picture. */
export function createStage(options: StageOptions): Stage | null {
  const { canvas, scene, onState } = options;
  const pointerTarget = options.pointerTarget ?? canvas;
  const maxPixelRatio = options.maxPixelRatio ?? 1.75;
  const gl = acquireContext(canvas);
  if (!gl) {
    onState?.('unavailable');
    return null;
  }

  let pipeline: Pipeline;
  let program: SceneProgram;
  try {
    pipeline = new Pipeline(gl);
    program = scene.create(gl);
  } catch (error) {
    if (import.meta.env.DEV) console.warn('Nova scene unavailable', error);
    onState?.('unavailable');
    return null;
  }

  const grade: SceneGrade = { ...DEFAULT_GRADE, ...scene.grade };
  const revealSeconds = scene.revealSeconds ?? 2.6;
  let { motion, palette } = options;
  let disposed = false;
  let onScreen = true;
  let dirty = true;
  let announced = false;
  let handle = 0;
  let previous = 0;
  let time = 0;
  let reveal = motion === 'static' ? 1 : 0;
  let lastActivity = performance.now();
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };

  const isEasing = () =>
    reveal < 1
    || Math.abs(pointer.x - pointer.targetX) + Math.abs(pointer.y - pointer.targetY) > 0.002
    || Boolean(program.isBusy?.());

  const needsAnotherFrame = (now: number) => {
    if (disposed || !onScreen || document.hidden) return false;
    if (dirty) return true;
    if (motion === 'static') return Boolean(program.isBusy?.());
    if (isEasing()) return true;
    return motion === 'expressive' && now - lastActivity < REST_AFTER_MS;
  };

  const measure = () => {
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(maxPixelRatio, window.devicePixelRatio || 1);
    const width = Math.max(2, Math.round(box.width * ratio));
    const height = Math.max(2, Math.round(box.height * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    pipeline.resize(width, height);
  };

  const draw = (now: number) => {
    handle = 0;
    if (disposed || gl.isContextLost()) return;
    if (now - previous < FRAME_INTERVAL_MS) {
      schedule();
      return;
    }
    const delta = Math.min(0.1, previous === 0 ? 0 : (now - previous) / 1000);
    previous = now;
    dirty = false;
    if (motion === 'static') {
      reveal = 1;
      pointer.x = pointer.targetX = 0;
      pointer.y = pointer.targetY = 0;
    } else {
      time += delta;
      reveal = Math.min(1, reveal + delta / revealSeconds);
      const ease = 1 - Math.exp(-delta * 3.4);
      pointer.x += (pointer.targetX - pointer.x) * ease;
      pointer.y += (pointer.targetY - pointer.y) * ease;
    }
    measure();
    const frame: SceneFrame = { gl, width: canvas.width, height: canvas.height, time, pointerX: pointer.x, pointerY: pointer.y, reveal, palette };
    program.prepare?.(frame);
    pipeline.begin();
    program.render(frame);
    pipeline.finish(grade, time, palette);
    if (!announced) {
      announced = true;
      onState?.('ready');
    }
    if (needsAnotherFrame(now)) schedule();
    else previous = 0;
  };

  const schedule = () => {
    if (handle === 0 && !disposed) handle = requestAnimationFrame(draw);
  };
  const wake = () => {
    dirty = true;
    if (onScreen && !document.hidden) schedule();
  };
  const noteActivity = () => {
    lastActivity = performance.now();
    if (motion !== 'static' && onScreen) schedule();
  };
  const onPointerMove = (event: PointerEvent) => {
    if (motion === 'static' || event.pointerType === 'touch') return;
    const box = pointerTarget.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    pointer.targetX = ((event.clientX - box.left) / box.width) * 2 - 1;
    pointer.targetY = ((event.clientY - box.top) / box.height) * 2 - 1;
    noteActivity();
  };
  const onPointerLeave = () => {
    pointer.targetX = 0;
    pointer.targetY = 0;
    noteActivity();
  };
  const onVisibility = () => {
    if (!document.hidden) wake();
  };
  const onLost = (event: Event) => {
    event.preventDefault();
    cancelAnimationFrame(handle);
    handle = 0;
    disposed = true;
    onState?.('lost');
  };

  const observer = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(entries => {
      onScreen = entries.some(entry => entry.isIntersecting);
      if (onScreen) {
        lastActivity = performance.now();
        wake();
      }
    })
    : null;
  observer?.observe(canvas);
  const resizer = typeof ResizeObserver === 'function' ? new ResizeObserver(wake) : null;
  resizer?.observe(canvas);
  pointerTarget.addEventListener('pointermove', onPointerMove, { passive: true });
  pointerTarget.addEventListener('pointerleave', onPointerLeave, { passive: true });
  window.addEventListener('scroll', noteActivity, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('webglcontextlost', onLost);
  schedule();

  return {
    setMotion(next) {
      motion = next;
      noteActivity();
      wake();
    },
    setPalette(next) {
      palette = next;
      wake();
    },
    wake,
    dispose() {
      cancelAnimationFrame(handle);
      observer?.disconnect();
      resizer?.disconnect();
      pointerTarget.removeEventListener('pointermove', onPointerMove);
      pointerTarget.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('scroll', noteActivity);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onLost);
      const alreadyLost = disposed;
      disposed = true;
      if (!alreadyLost) {
        program.dispose();
        pipeline.dispose();
      }
      // Browsers keep only a handful of live contexts, so give this one back now.
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
