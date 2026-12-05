import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { C, EDGES, FlowNode, KIND_COLOR, NODES } from './data';

export const NW = 160;
export const NH = 60;
const X0 = 70;
const PITCH = 203;
const Y0 = 90;
const ROW_PITCH = 150;

const pos = (n: FlowNode) => ({ x: X0 + n.col * PITCH, y: Y0 + n.row * ROW_PITCH });
const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));

const edgePath = (a: FlowNode, b: FlowNode, no: boolean) => {
  const p = pos(a);
  const q = pos(b);
  if (a.row === b.row) {
    if (!no) return `M${p.x + NW},${p.y + NH / 2} L${q.x},${q.y + NH / 2}`;
    const sx = p.x + NW / 2, sy = p.y + NH, ex = q.x + NW / 2, ey = q.y + NH;
    return `M${sx},${sy} C${sx},${sy + 55} ${ex},${ey + 55} ${ex},${ey}`;
  }
  const sx = p.x + NW / 2, sy = p.y + NH, ex = q.x + NW / 2, ey = q.y;
  const mid = (sy + ey) / 2;
  return `M${sx},${sy} C${sx},${mid} ${ex},${mid} ${ex},${ey}`;
};

type Props = {
  /** local frame at which each row starts to appear (undefined = already visible) */
  rowStart?: number[];
  /** node ids that are in focus; everything else is dimmed. Empty/undefined = nothing dimmed. */
  focus?: string[];
  /** also keep these edges lit (by "from>to") */
  scale?: number;
};

export const Canvas: React.FC<Props> = ({ rowStart, focus, scale = 1 }) => {
  const frame = useCurrentFrame();
  const dimming = !!focus && focus.length > 0;
  const nodeAlpha = (n: FlowNode) => {
    if (!rowStart) return 1;
    const idx = n.row * 10 + n.col;
    const start = rowStart[n.row] + n.col * 4;
    return interpolate(frame, [start, start + 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) * (idx >= 0 ? 1 : 1);
  };
  const lit = (id: string) => !dimming || focus!.includes(id);

  return (
    <svg width={1920} height={600} viewBox="0 0 1920 600" style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
      <defs>
        <marker id="arr" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 Z" fill={C.dim} />
        </marker>
        <marker id="arrno" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 Z" fill={C.amber} />
        </marker>
      </defs>
      {[['Intake', 0], ['Extract', 1], ['Write', 2]].map(([label, r]) => (
        <text key={label as string} x={X0} y={Y0 + (r as number) * ROW_PITCH - 14} fill={C.dim} fontSize={15} letterSpacing={3} fontFamily="Segoe UI, sans-serif">
          {(label as string).toUpperCase()}
        </text>
      ))}
      {EDGES.map(([f, t, k], i) => {
        const a = byId[f], b = byId[t];
        const alpha = Math.min(nodeAlpha(a), nodeAlpha(b));
        const on = lit(f) && lit(t);
        const no = k === 'no';
        return (
          <path
            key={i}
            d={edgePath(a, b, no)}
            pathLength={1}
            fill="none"
            stroke={no ? C.amber : C.dim}
            strokeWidth={2.2}
            strokeDasharray={no ? '0.02 0.012' : 1}
            opacity={alpha * (on ? 1 : 0.14)}
            markerEnd={`url(#${no ? 'arrno' : 'arr'})`}
          />
        );
      })}
      {NODES.map((n) => {
        const p = pos(n);
        const on = lit(n.id);
        const col = KIND_COLOR[n.kind];
        const alpha = nodeAlpha(n);
        return (
          <g key={n.id} opacity={alpha * (on ? 1 : 0.22)} transform={`translate(${p.x},${p.y + (1 - alpha) * 10})`}>
            <rect width={NW} height={NH} rx={n.kind === 'if' ? 30 : 10} fill={C.panel2} stroke={dimming && on ? col : C.line} strokeWidth={dimming && on ? 3 : 1.5} />
            <rect x={0} y={0} width={6} height={NH} rx={3} fill={col} />
            <text x={NW / 2 + 3} y={NH / 2 + 6} textAnchor="middle" fill={C.text} fontSize={17} fontWeight={600} fontFamily="Segoe UI, sans-serif">
              {n.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
