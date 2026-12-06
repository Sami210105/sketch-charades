import { useRef, useState } from "react";
import type { PointerEvent } from "react";
import type { Point, Stroke } from "../../game/room";

function Ink({ stroke }: { stroke: Stroke }) {
  if (stroke.points.length === 1) {
    const { x, y } = stroke.points[0];
    return <circle cx={x * 1000} cy={y * 1000} r={4} fill={stroke.color} />;
  }
  return <polyline points={stroke.points.map(({ x, y }) => `${x * 1000},${y * 1000}`).join(" ")}
    fill="none" stroke={stroke.color} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />;
}

export default function Canvas({ strokes, color, enabled, onStroke }: {
  strokes: Stroke[]; color: string; enabled: boolean; onStroke: (stroke: Stroke) => void;
}) {
  const draft = useRef<{ pointer: number; stroke: Stroke } | null>(null);
  const [preview, setPreview] = useState<Stroke | null>(null);

  function point(event: PointerEvent<SVGSVGElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect();
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    return { x: clamp((event.clientX - rect.left) / rect.width), y: clamp((event.clientY - rect.top) / rect.height) };
  }

  function start(event: PointerEvent<SVGSVGElement>) {
    if (!enabled || draft.current || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const stroke = { color, points: [point(event)] };
    draft.current = { pointer: event.pointerId, stroke };
    setPreview(stroke);
  }

  function move(event: PointerEvent<SVGSVGElement>) {
    const active = draft.current;
    if (!enabled || !active || active.pointer !== event.pointerId) return;
    const next = point(event);
    const points = active.stroke.points;
    const last = points[points.length - 1];
    if (Math.hypot(next.x - last.x, next.y - last.y) < 0.003) return;
    const sampled = points.length >= 200 ? points.filter((_, index) => index % 2 === 0) : points;
    active.stroke = { ...active.stroke, points: [...sampled, next] };
    setPreview(active.stroke);
  }

  function finish(event: PointerEvent<SVGSVGElement>, commit: boolean) {
    const active = draft.current;
    if (!active || active.pointer !== event.pointerId) return;
    draft.current = null;
    setPreview(null);
    if (enabled && commit) onStroke(active.stroke);
  }

  return (
    <div className="match-ink overflow-hidden rounded-2xl border-2 border-[#34251e] bg-white">
      <svg aria-label="Drawing canvas" role="img" viewBox="0 0 1000 1000"
        className={`block aspect-square w-full ${enabled ? "touch-none cursor-crosshair select-none" : ""}`}
        onPointerDown={start} onPointerMove={move} onPointerUp={(event) => finish(event, true)}
        onPointerCancel={(event) => finish(event, false)} onLostPointerCapture={(event) => finish(event, false)}>
        {strokes.map((stroke, index) => <Ink key={index} stroke={stroke} />)}
        {preview && enabled && <Ink stroke={preview} />}
      </svg>
    </div>
  );
}
