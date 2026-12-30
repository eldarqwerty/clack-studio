"use client";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as T from "three";
import { useLayoutEffect, useEffect, useState, useRef } from "react";
import { gsap } from "gsap";
import { makeBoard } from "@/lib/model";
import { Key } from "@/lib/board";
import { scenes } from "@/lib/session";
import { useStore, pressed, keyDown, keyUp } from "@/lib/store";
import type { Props } from "./Board";

function Scene(props: Props) {
  const [model] = useState(() => makeBoard(props.c));
  const { gl, scene, camera, invalidate, size } = useThree();
  const { c, hero, view, explosion = 0 } = props;
  const latest = useRef(props);
  const [target] = useState(() => ({
    x: hero ? 0.99 : 1.07,
    y: hero ? 0.41 : 0.18,
    roll: hero ? 0.035 : 0,
    zoom: 1,
    exp: 0,
    intro: 1,
    px: 0,
    py: 0,
  }));
  const visible = useRef(true);
  const [cam] = useState(() => ({ ...target }));
  useLayoutEffect(() => {
    latest.current = props;
  });
  useLayoutEffect(() => {
    model.configure(c);
    invalidate();
  }, [c, model, invalidate]);
  useLayoutEffect(() => {
    if (props.cinema === "Static")
      Object.assign(target, { x: 1.08, y: 0.18, px: 0, zoom: 1 });
  }, [props.cinema, target]);
  const { capture } = props;
  useLayoutEffect(() => {
    if (!capture) return;
    // Always capture the entire model, even during a partial redraw.
    capture.current = () => {
      gl.setScissorTest(false);
      gl.render(scene, camera);
      return gl.domElement;
    };
    return () => {
      capture.current = null;
    };
  }, [capture, gl, scene, camera]);
  useLayoutEffect(
    () => invalidate(),
    [props.lux, props.cinema, props.scene, props.selected, invalidate],
  );
  useLayoutEffect(() => {
    if (!view) return;
    const n = view.name;
    if (n === "Zoom in" || n === "Zoom out")
      target.zoom = T.MathUtils.clamp(
        target.zoom * (n === "Zoom in" ? 1.2 : 1 / 1.2),
        0.63,
        2.35,
      );
    else {
      target.zoom = 1;
      target.x =
        n === "Top"
          ? Math.PI / 2
          : n === "Side"
            ? 0.12
            : n === "Isometric"
              ? 0.71
              : 1.04;
      target.y = n === "Isometric" ? 0.64 : n === "Studio" ? 0.18 : 0;
    }
    invalidate();
  }, [view, target, invalidate]);
  useLayoutEffect(() => {
    target.exp = explosion;
    invalidate();
  }, [explosion, invalidate, target]);
  useEffect(() => {
    const el = gl.domElement;
    const observer = new IntersectionObserver(([entry]) => {
      visible.current = entry.isIntersecting;
      if (visible.current) invalidate();
    });
    observer.observe(el);
    const ray = new T.Raycaster(),
      ndc = new T.Vector2();
    let dial = false,
      adjusted = false;
    function point(e: PointerEvent | WheelEvent) {
      const rect = el.getBoundingClientRect();
      ndc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2,
      );
      ray.setFromCamera(ndc, camera);
    }
    function knob(e: PointerEvent | WheelEvent) {
      if (!model.gear.children.length) return false;
      point(e);
      return !!ray.intersectObject(model.gear, true)[0];
    }
    function volume(delta: number) {
      const state = useStore.getState();
      state.sound(T.MathUtils.clamp(state.volume + delta, 0, 1));
    }
    function pick(e: PointerEvent): Key | undefined {
      point(e);
      const first = ray.intersectObjects(model.targets, false)[0];
      if (first) return first.object.userData.keys[first.instanceId!];
    }
    let active: Key | undefined,
      startX = 0,
      startY = 0,
      lastX = 0,
      lastY = 0,
      distance = 0;
    const pointers = new Map<number, [number, number]>();
    function down(e: PointerEvent) {
      if (e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      startX = lastX = e.clientX;
      startY = lastY = e.clientY;
      if (pointers.size === 1) {
        dial = knob(e);
        adjusted = false;
        if (dial) return;
        active = pick(e);
        if (active) {
          keyDown(active.code);
          if (latest.current.brush) latest.current.onPick?.(active);
        }
      } else {
        if (active) keyUp(active.code);
        active = undefined;
        dial = false;
        distance = gap();
      }
    }
    function gap() {
      const [a, b] = Array.from(pointers.values());
      return Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
    function move(e: PointerEvent) {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (pointers.size > 1) {
        const d = gap();
        target.zoom = T.MathUtils.clamp(
          (target.zoom * d) / Math.max(distance, 1),
          0.63,
          2.35,
        );
        distance = d;
      } else if (dial) {
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > 3)
          adjusted = true;
        if (adjusted) volume((e.clientX - lastX + lastY - e.clientY) / 160);
      } else if (latest.current.brush) {
        const k = pick(e);
        if (k !== active) {
          if (active) keyUp(active.code);
          active = k;
          if (k) {
            latest.current.onPick?.(k);
            keyDown(k.code);
          }
        }
      } else {
        target.y += (e.clientX - lastX) * 0.008;
        target.x = T.MathUtils.clamp(
          target.x + (e.clientY - lastY) * 0.008,
          0.055,
          Math.PI * 0.52,
        );
      }
      lastX = e.clientX;
      lastY = e.clientY;
      invalidate();
    }
    function up(e: PointerEvent) {
      if (!pointers.delete(e.pointerId)) return;
      if (dial) {
        if (!adjusted && e.type === "pointerup") {
          const state = useStore.getState();
          state.sound(state.volume, !state.muted);
        }
        dial = false;
      }
      if (active) {
        keyUp(active.code);
        if (
          !latest.current.brush &&
          Math.hypot(e.clientX - startX, e.clientY - startY) < 5
        )
          latest.current.onPick?.(active);
        active = undefined;
      }
      if (pointers.size) {
        [lastX, lastY] = Array.from(pointers.values())[0];
      }
    }
    function wheel(e: WheelEvent) {
      if (knob(e)) {
        e.preventDefault();
        volume(-Math.sign(e.deltaY) * 0.035);
        return;
      }
      if (hero || !latest.current.view) return;
      e.preventDefault();
      target.zoom = T.MathUtils.clamp(
        target.zoom * Math.exp(-e.deltaY * 0.00125),
        0.63,
        2.35,
      );
      invalidate();
    }
    const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    function parallax(e: PointerEvent) {
      if (
        !visible.current ||
        !hero ||
        !motion ||
        pointers.size ||
        e.pointerType !== "mouse"
      )
        return;
      target.px = (e.clientY / innerHeight - 0.5) * 0.068;
      target.py = (e.clientX / innerWidth - 0.5) * 0.082;
      invalidate();
    }
    function wake() {
      if (visible.current) invalidate();
    }
    function lost() {
      latest.current.onFail?.();
    }
    const intro = gsap.fromTo(
      target,
      { intro: motion ? 1 : 0 },
      {
        intro: 0,
        duration: motion ? 0.87 : 0,
        ease: "power3.out",
        onUpdate: wake,
      },
    );
    el.addEventListener("webglcontextlost", lost);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("pointermove", parallax);
    let timer = 0;
    function tick() {
      if (!latest.current.c.lcd) return;
      const face = latest.current.c.face;
      const interval = [
        "Pixel Cat",
        "Pixel Animation",
        "Audio Visualizer",
      ].includes(face)
        ? 67
        : face === "Current WPM"
          ? 300
          : 1000;
      timer = window.setTimeout(() => {
        wake();
        tick();
      }, interval);
    }
    tick();
    window.addEventListener("clack-volume", wake);
    window.addEventListener("clack", wake);
    if (hero) window.addEventListener("scroll", wake, { passive: true });
    return () => {
      observer.disconnect();
      intro.kill();
      el.removeEventListener("webglcontextlost", lost);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("pointermove", parallax);
      clearTimeout(timer);
      window.removeEventListener("clack-volume", wake);
      window.removeEventListener("clack", wake);
      window.removeEventListener("scroll", wake);
      model.dispose();
    };
  }, [camera, gl, hero, model, target, invalidate]);
  const [frame] = useState(() => ({
    clip: new T.Matrix4(),
    previous: new T.Matrix4(),
    width: 0,
    height: 0,
    lux: 1,
  }));
  useFrame((state, delta) => {
    if (!visible.current) return;
    const dt = Math.min(0.055, delta);
    let moving = false;
    const progress = latest.current.scroll?.current ?? 0;
    const detail = Math.max(0, 1 - Math.abs(progress - 1)),
      split = T.MathUtils.smoothstep(progress, 1.12, 1.96);
    if (hero) target.exp = split;
    const mode = props.cinema,
      t = state.clock.elapsedTime;
    const { width: w, height: h } = size,
      aspect = w / h;
    const mobile = hero && window.innerWidth < 760;
    const fit = Math.min(
      (w * (hero ? (mobile ? 0.87 : 0.789) : 0.887)) / (model.width + 1.15),
      h /
        Math.max(
          model.depth + 2.3,
          hero ? 10.15 : mode ? 10.35 : 8.95,
          // The height of the turned board on screen, with room for its shadow.
          mode && w > 760 && !["Top Down", "Side View", "Static"].includes(mode)
            ? model.depth * 0.95 +
                model.width * 0.43 +
                (mode === "Cinematic Auto" ? 3 : 1.2)
            : !hero
              ? model.depth * 0.94 + model.width * 0.17 + 1.9
              : 0,
        ),
    );
    // The closest zoom that keeps the whole board, tilted and turned, in view.
    const near = Math.min(
      (w * 0.94) / (model.width * 1.14 * fit),
      (h * 0.88) / ((model.depth * 0.8 + model.width * 0.14 + 0.9) * fit),
    );
    if (mode) {
      const orbit = Math.sin(t * 0.145),
        drift = Math.sin(t * 0.091);
      const macro = mode === "Macro Keycaps",
        auto = mode === "Cinematic Auto",
        top = mode === "Top Down",
        side = mode === "Side View";
      if (mode !== "Static") {
        target.x = macro
          ? 0.74 + drift * 0.12
          : side
            ? 0.245
            : top
              ? Math.PI / 2
              : auto
                ? 0.92 + drift * 0.55
                : 1.05 + drift * 0.16;
        target.y = top
          ? 0
          : side
            ? 0.28 * orbit
            : macro
              ? 0.18 * orbit
              : orbit * 0.42;
        target.zoom = macro
          ? // A phone shows a close-up, larger screens the whole board.
            Math.min(2.28 + 0.22 * drift, w > 760 ? near : Infinity)
          : auto
            ? 1 + 0.12 * orbit
            : 1;
        const room =
          w > 760
            ? Math.max(
                0,
                (w * 0.96) / (fit * target.zoom) - model.width * 1.14,
              ) / 2
            : Infinity;
        target.px = macro
          ? Math.min(model.width * 0.25, room) * Math.sin(t * 0.125)
          : 0;
        moving = !top;
      }
    }
    for (const k of ["x", "y", "px", "py", "zoom", "exp"] as const) {
      cam[k] = T.MathUtils.damp(
        cam[k],
        target[k],
        mode ? 2.1 : k === "exp" ? 6 : 13,
        dt,
      );
      if (Math.abs(cam[k] - target[k]) > 0.0004) moving = true;
      else cam[k] = target[k];
    }
    const exp = cam.exp,
      offset = !hero && w > 620 ? Math.min(2.95, 2100 / w) * exp : 0;
    const scale =
      fit *
      (1 + detail * (mobile ? 0.62 : 0.92)) *
      (1 - exp * (hero ? 0.13 : w > 620 ? 0.21 : 0.08)) *
      cam.zoom *
      (1 - 0.095 * target.intro);
    const perspective = camera as T.PerspectiveCamera;
    const fov = (2 * Math.atan(h / (72 * scale)) * 180) / Math.PI;
    if (perspective.fov !== fov || perspective.aspect !== aspect) {
      perspective.fov = fov;
      perspective.aspect = aspect;
      perspective.updateProjectionMatrix();
    }
    model.root.position.set(
      detail * (mobile ? 3.85 : 4.76) + offset + (mode ? cam.px : 0),
      target.intro * 1.55 - 0.14 + detail * (mobile ? 0.52 : 1.04),
      0,
    );
    model.root.rotation.set(
      cam.x +
        (mode ? 0 : cam.px) -
        0.48 * detail -
        (hero ? 0.59 : 0.76) * exp +
        0.14 * target.intro,
      cam.y + cam.py - 0.16 * exp,
      target.roll * (1 - exp),
      "ZXY",
    );
    const animating = model.animate(
      c,
      pressed,
      exp,
      state.clock.elapsedTime,
      dt,
      props.selected,
    );
    // WebGL retains the last image. During typing, shade only pixels inside
    // the projected bounds of all moving keys, with a small MSAA guard band.
    const { root, damage } = model;
    root.updateMatrix();
    camera.updateMatrixWorld();
    const clip = frame.clip
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(root.matrix);
    const { width, height } = gl.domElement;
    const lux = props.lux ?? 1;
    const partial =
      !damage.isEmpty() &&
      clip.equals(frame.previous) &&
      width === frame.width &&
      height === frame.height &&
      lux === frame.lux;
    if (partial) {
      const { min, max } = damage.applyMatrix4(clip);
      const left = Math.floor(((1 + min.x) * w) / 2) - 3;
      const bottom = Math.floor(((1 + min.y) * h) / 2) - 3;
      const right = Math.ceil(((1 + max.x) * w) / 2) + 3;
      const top = Math.ceil(((1 + max.y) * h) / 2) + 3;
      gl.setScissor(left, bottom, right - left, top - bottom);
    }
    gl.setScissorTest(partial);
    frame.previous.copy(clip);
    frame.width = width;
    frame.height = height;
    frame.lux = lux;
    if (animating || moving) invalidate();
  });
  return <primitive object={model.root} dispose={null} />;
}
export default function WebGL(props: Props) {
  const lighting = props.scene ? scenes[props.scene] : undefined;
  return (
    <Canvas
      frameloop="demand"
      camera={{ position: [0, 0, 36], near: 0.5, far: 100 }}
      dpr={[
        1,
        typeof window !== "undefined" && window.innerWidth < 760 ? 1.4 : 2,
      ]}
      gl={{
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        toneMapping: T.NoToneMapping,
      }}
    >
      <hemisphereLight args={["#fffefa", "#aea59a", 1.2]} />
      <directionalLight
        position={[-6, 9, 4.5]}
        intensity={1.68 * (props.lux ?? 1)}
        color={lighting?.[2] ?? "#fff9ee"}
      />
      <directionalLight
        position={[6, 4, -4]}
        intensity={lighting ? 1.65 : 0.5}
        color={lighting?.[3] ?? "#f4f6ff"}
      />
      {/* Drawn once into the reflection map, so extra panels cost nothing per
          frame: a softbox above, a low panel in front, two narrow strips. */}
      <Environment resolution={128} environmentIntensity={0.42} frames={1}>
        <Lightformer
          intensity={2}
          position={[-3, 6, 0]}
          rotation-x={Math.PI / 2}
          scale={[9, 6, 1]}
        />
        <Lightformer intensity={1.8} position={[3, 1, -6]} scale={[7, 4, 1]} />
        <Lightformer
          intensity={1.7}
          position={[0, 0.6, 8]}
          scale={[12, 4, 1]}
        />
        <Lightformer
          intensity={7}
          position={[0, 5, 5]}
          rotation-x={Math.PI / 4}
          scale={[11, 0.45, 1]}
        />
        <Lightformer
          intensity={5}
          position={[-7, 3, 1]}
          rotation-y={Math.PI / 2}
          scale={[7, 0.5, 1]}
        />
      </Environment>
      <Scene
        key={[
          props.c.size,
          props.c.profile,
          props.c.cap,
          props.c.quality,
          props.c.lcd,
          props.c.knob,
        ].join()}
        {...props}
      />
    </Canvas>
  );
}
