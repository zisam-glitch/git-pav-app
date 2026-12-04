import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";
import { GLView, type ExpoWebGLRenderingContext } from "expo-gl";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useReducedMotion } from "react-native-reanimated";
import { JawRenderer, type ToothLook } from "./jaw-renderer";
import { MODEL_COLORS } from "./tooth-looks";

// The 3D mouth on the tooth chart. Drag to turn it, pinch to zoom, tap a tooth
// to pick it. When `focused`, the camera flies to the selected tooth and the
// rest of the mouth fades so the tooth shows whole, roots included.
// The model is not reachable by a screen reader, so the screen keeps a button
// for every tooth beside it.

/** A frame slower than this cannot keep up with a camera move. */
const SLOW_FRAME_MS = 80;

interface Props {
  looks: ToothLook[];
  /** Stored Universal number of the selected tooth. */
  selected: number;
  focused: boolean;
  /** A tap on a tooth gives its number; a tap on empty space gives null. */
  onPick: (universal: number | null) => void;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
}

export function ToothModel3D({ looks, selected, focused, onPick, accessibilityLabel, style }: Props) {
  const reducedMotion = useReducedMotion();
  const renderer = useRef<JawRenderer | null>(null);
  const context = useRef<ExpoWebGLRenderingContext | null>(null);
  const frame = useRef<number | null>(null);
  /** Frames in a row that took too long to draw. */
  const slowFrames = useRef(0);
  const size = useRef({ width: 1, height: 1 });
  const latest = useRef({ looks, selected, focused });
  latest.current = { looks, selected, focused };
  const [failed, setFailed] = useState(false);

  // Frames are drawn only while something changes, so a still model costs nothing.
  const draw = useCallback(() => {
    if (frame.current !== null) return;
    const tick = (now: number) => {
      frame.current = null;
      const r = renderer.current;
      const gl = context.current;
      if (!r || !gl) return;
      const { drew, moving } = r.frame(now);
      if (drew) {
        // Wait for the frame to be drawn before asking for another. Without
        // this, a renderer that takes longer than a screen refresh (the iOS
        // Simulator draws in software, about a second a frame) falls ever
        // further behind and the model seems frozen.
        const started = Date.now();
        gl.endFrameEXP();
        gl.flushEXP();
        slowFrames.current = Date.now() - started > SLOW_FRAME_MS ? slowFrames.current + 1 : 0;
        // Too slow to animate: go straight to where the camera was heading.
        if (moving && slowFrames.current >= 2) r.finishMove();
      }
      if (moving) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, []);

  const onContextCreate = useCallback((gl: ExpoWebGLRenderingContext) => {
    try {
      const r = new JawRenderer(gl, gl.drawingBufferWidth, gl.drawingBufferHeight, MODEL_COLORS);
      const now = latest.current;
      r.setLooks(now.looks);
      r.setSelected(now.selected);
      if (now.focused) r.focusOn(now.selected, false);
      context.current = gl;
      renderer.current = r;
      draw();
    } catch {
      // No 3D on this device: the tooth buttons under the model still do everything.
      setFailed(true);
    }
  }, [draw]);

  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    renderer.current = null;
    context.current = null;
  }, []);

  useEffect(() => {
    renderer.current?.setLooks(looks);
    draw();
  }, [looks, draw]);

  useEffect(() => {
    const r = renderer.current;
    if (!r) return;
    r.setSelected(selected);
    const animate = !reducedMotion && slowFrames.current < 2;
    if (focused) r.focusOn(selected, animate);
    else if (r.isFocused) r.focusOn(null, animate);
    draw();
  }, [selected, focused, reducedMotion, draw]);

  const onLayout = (e: LayoutChangeEvent) => {
    size.current = { width: e.nativeEvent.layout.width || 1, height: e.nativeEvent.layout.height || 1 };
  };

  // Gesture callbacks capture what exists when they are built, so the ref comes first.
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const gesture = useMemo(() => {
    const pan = Gesture.Pan().runOnJS(true).maxPointers(1).minDistance(4).onChange((e) => {
      renderer.current?.rotateBy(e.changeX, e.changeY);
      draw();
    });
    const pinch = Gesture.Pinch().runOnJS(true).onChange((e) => {
      renderer.current?.zoomBy(e.scaleChange);
      draw();
    });
    const tap = Gesture.Tap().runOnJS(true).maxDistance(10).onEnd((e, success) => {
      const r = renderer.current;
      if (!success || !r) return;
      onPickRef.current(r.pick(e.x / size.current.width, e.y / size.current.height));
    });
    return Gesture.Race(tap, Gesture.Simultaneous(pan, pinch));
  }, [draw]);
  if (failed) return <View style={style} />;
  return <GestureDetector gesture={gesture}>
    <View style={style} onLayout={onLayout} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <GLView style={StyleSheet.absoluteFill} msaaSamples={4} onContextCreate={onContextCreate} />
    </View>
  </GestureDetector>;
}
