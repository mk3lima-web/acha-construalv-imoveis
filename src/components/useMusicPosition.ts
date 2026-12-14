import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react';

type Edge = 'top' | 'right' | 'bottom' | 'left';
type Point = { x: number; y: number };
type Drag = { id: number; start: Point; rect: DOMRect; moved: boolean };
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const fraction = (value: number, space: number) => (space > 0 ? clamp(value / space) : 0.5);
const nearest = (x: number, y: number, w: number, h: number) => {
  const distances = { left: x, right: window.innerWidth - x - w, top: y, bottom: window.innerHeight - y - h };
  const edge = (Object.keys(distances) as Edge[]).sort((a, b) => distances[a] - distances[b])[0];
  return { edge, gap: distances[edge] };
};

// Fractions of the available travel keep the controls on-screen when the device
// rotates or the player changes size. The media node stays mounted when folded.
export function useMusicPosition(root: RefObject<HTMLElement | null>) {
  const [point, setPoint] = useState<Point | null>(null);
  const [edge, setEdge] = useState<Edge | null>(null);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const tapFallback = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(tapFallback.current), []);
  const style: CSSProperties | undefined = point
    ? {
        left: point.x * 100 + '%',
        top: point.y * 100 + '%',
        bottom: 'auto',
        right: 'auto',
        transform: 'translate(' + -100 * point.x + '%, ' + -100 * point.y + '%)',
      }
    : undefined;
  function tuck(side: Edge, rect: DOMRect) {
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2;
    setPoint({
      x: side === 'left' ? 0 : side === 'right' ? 1 : fraction(x - 29, window.innerWidth - 58),
      y: side === 'top' ? 0 : side === 'bottom' ? 1 : fraction(y - 29, window.innerHeight - 58),
    });
    setEdge(side);
  }
  function park() {
    const rect = root.current!.getBoundingClientRect();
    tuck(nearest(rect.left, rect.top, rect.width, rect.height).edge, rect);
  }
  function reveal() {
    window.clearTimeout(tapFallback.current);
    setEdge(null);
    setPoint((p) => (p ? { x: 0.04 + 0.92 * p.x, y: 0.04 + 0.92 * p.y } : p));
  }
  function down(e: PointerEvent<HTMLElement>) {
    window.clearTimeout(tapFallback.current);
    suppressClick.current = false;
    if (e.button !== 0 || !e.isPrimary || drag.current) return;
    const handle = (e.target as HTMLElement).closest<HTMLElement>(
      '.music-dock,.music-trigger,.queue-handle,.music-peek,.dock-grip',
    );
    if (!handle) return;
    const button = (e.target as Element).closest('button') || handle;
    button.setPointerCapture?.(e.pointerId);
    drag.current = {
      id: e.pointerId,
      start: { x: e.clientX, y: e.clientY },
      rect: e.currentTarget.getBoundingClientRect(),
      moved: false,
    };
  }
  function move(e: PointerEvent<HTMLElement>, end = false) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (end) drag.current = null;
    const dx = e.clientX - d.start.x,
      dy = e.clientY - d.start.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) {
      // A tap immediately after an edge swipe can end without a synthetic click.
      if (end && edge && e.pointerType === 'touch') tapFallback.current = window.setTimeout(reveal, 180);
      return;
    }
    d.moved = true;
    suppressClick.current = true;
    const { width, height } = d.rect;
    const left = d.rect.left + dx,
      top = d.rect.top + dy;
    const x = fraction(left, window.innerWidth - width),
      y = fraction(top, window.innerHeight - height);
    const hit = nearest(left, top, width, height);
    if (end && hit.gap <= 10) {
      tuck(hit.edge, new window.DOMRect(left, top, width, height));
    } else {
      setPoint({ x, y });
      if (end) setEdge(null);
    }
  }
  return {
    edge,
    style,
    park,
    reveal,
    bindings: {
      onPointerDown: down,
      onPointerMove: (e: PointerEvent<HTMLElement>) => move(e),
      onPointerUp: (e: PointerEvent<HTMLElement>) => move(e, true),
      onPointerCancel: () => {
        drag.current = null;
      },
      onLostPointerCapture: () => {
        drag.current = null;
      },
      onClickCapture: (e: MouseEvent<HTMLElement>) => {
        if (suppressClick.current && e.detail !== 0) {
          e.preventDefault();
          e.stopPropagation();
        }
        suppressClick.current = false;
      },
      onDragStart: (e: React.DragEvent) => {
        if (drag.current) e.preventDefault();
      },
    },
  };
}
