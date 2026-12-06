import { Point, Stroke } from "@/game/room";
import { memo, useRef, useState } from "react";
import { GestureResponderEvent, PanResponder, View } from "react-native";
import Svg, { Circle, Polyline } from "react-native-svg";

const Ink = memo(function Ink({ stroke }: { stroke: Stroke }) {
  const first = stroke.points[0];
  if (stroke.points.length === 1) {
    return <Circle cx={first.x * 1000} cy={first.y * 1000} r={4} fill={stroke.color} />;
  }
  return <Polyline points={stroke.points.map(({ x, y }) => `${x * 1000},${y * 1000}`).join(" ")}
    fill="none" stroke={stroke.color} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />;
});

type Props = {
  strokes: Stroke[]; color: string; enabled: boolean; onStroke: (stroke: Stroke) => void;
};

export default function SketchCanvas({ strokes, color, enabled, onStroke }: Props) {
  const [preview, setPreview] = useState<Stroke | null>(null);
  const draft = useRef<Stroke | null>(null);
  const size = useRef({ width: 1, height: 1 });
  const props = useRef({ color, enabled, onStroke });
  props.current = { color, enabled, onStroke };

  function point(event: GestureResponderEvent): Point {
    const { locationX, locationY } = event.nativeEvent;
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    return { x: clamp(locationX / size.current.width), y: clamp(locationY / size.current.height) };
  }

  const [responder] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => props.current.enabled,
    onPanResponderGrant: (event) => {
      draft.current = { color: props.current.color, points: [point(event)] };
      setPreview(draft.current);
    },
    onPanResponderMove: (event) => {
      if (!draft.current || !props.current.enabled) return;
      const next = point(event);
      const points = draft.current.points;
      const last = points[points.length - 1];
      if (Math.hypot(next.x - last.x, next.y - last.y) < 0.003) return;
      const sampled = points.length >= 200 ? points.filter((_, index) => index % 2 === 0) : points;
      draft.current = { ...draft.current, points: [...sampled, next] };
      setPreview(draft.current);
    },
    onPanResponderRelease: () => {
      if (draft.current && props.current.enabled) props.current.onStroke(draft.current);
      draft.current = null;
      setPreview(null);
    },
    onPanResponderTerminate: () => {
      draft.current = null;
      setPreview(null);
    },
    onPanResponderTerminationRequest: () => false,
  }));

  return (
    <View className="relative bg-white w-full max-w-[400px] rounded-xl overflow-hidden self-center"
      style={{ aspectRatio: 1 }}
      onLayout={({ nativeEvent: { layout } }) => { size.current = layout; }}>
      <View pointerEvents="none" className="absolute inset-0">
        <Svg width="100%" height="100%" viewBox="0 0 1000 1000">
          {strokes.map((stroke, index) => <Ink key={index} stroke={stroke} />)}
          {preview && enabled && <Ink stroke={preview} />}
        </Svg>
      </View>
      {enabled && <View accessibilityLabel="Drawing canvas" className="absolute inset-0 touch-none" {...responder.panHandlers} />}
    </View>
  );
}
