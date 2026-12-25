
"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type {
  ChangeEvent,
  CSSProperties,
  DragEvent,
  FormEvent,
  KeyboardEvent,
  PointerEvent,
  RefObject,
} from "react";
import {
  ArrowUpRight,
  Check,
  Clock,
  Download,
  Eye,
  FileText,
  HardDrive,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  Library,
  Link2,
  LogOut,
  Maximize2,
  Menu,
  Mic,
  Network,
  Plus,
  Search,
  Sparkles,
  StickyNote,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import AuthScreen from "./AuthScreen";
import {
  // existing icons...
  MessageCircle,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* Types & static configuration                                       */
/* ------------------------------------------------------------------ */

type Kind = "document" | "photo" | "note" | "voice" | "link";
type View = "overview" | "universe" | "memories" | "ask";
type Filter = Kind | "all";
type Origin = "preview" | "session" | "file";

interface Memory {
  id: string;
  title: string;
  excerpt: string;
  kind: Kind;
  tag: string;
  origin: Origin;
  stamp: string;
  size?: number;
  storagePath?: string;
}

interface MemoryConnection {
  id: string;
  user_id: string;
  source_memory_id: string;
  target_memory_id: string;
  relationship: string;
  created_at: string;
}

const KINDS: Record<Kind, { label: string; plural: string; Icon: LucideIcon; blurb: string }> = {
  document: { label: "Document", plural: "Documents", Icon: FileText, blurb: "PDFs, résumés and research material." },
  photo: { label: "Photo", plural: "Photos", Icon: ImageIcon, blurb: "Screenshots and personal images." },
  note: { label: "Note", plural: "Notes", Icon: StickyNote, blurb: "Ideas, drafts and project thinking." },
  voice: { label: "Voice", plural: "Voice", Icon: Mic, blurb: "Spoken thoughts and recordings." },
  link: { label: "Link", plural: "Links", Icon: Link2, blurb: "Pages and references worth keeping." },
};

const KIND_ORDER: Kind[] = ["document", "photo", "note", "voice", "link"];

const BAR_TONES: Record<Kind, string> = {
  document: "#D8C7A8",
  photo: "#BFAE8F",
  note: "#A69A85",
  voice: "#8A7F6C",
  link: "#6E6455",
};



const CAPTURE_TYPES = [
  { id: "note", label: "Note", kind: "note" as Kind, tag: "Note" },
  { id: "idea", label: "Idea", kind: "note" as Kind, tag: "Idea" },
  { id: "project", label: "Project", kind: "note" as Kind, tag: "Project" },
  { id: "link", label: "Link", kind: "link" as Kind, tag: "Link" },
];

const VIEW_META: Record<View, { eyebrow: string; title: string; sub: string }> = {
  overview: { eyebrow: "Overview", title: "Overview", sub: "" },
  universe: {
    eyebrow: "Memory Universe",
    title: "Your memory, as a living map",
    sub: "Select a node to see what is connected to it. Drag to pan, scroll to zoom.",
  },
  memories: {
    eyebrow: "All Memories",
    title: "Everything in one place",
    sub: "Search and filter across your saved memories.",
  },
    ask: {
    eyebrow: "Ask ECHO",
    title: "Talk to your memories",
    sub: "Ask anything. ECHO will search your memories and find the context.",
  },
};

/* ------------------------------------------------------------------ */
/* Graph model                                                        */
/* ------------------------------------------------------------------ */

interface GNode {
  id: string;
  label: string;
  level: 0 | 1 | 2;
  parent?: string;
  x: number;
  y: number;
  kind?: Kind;
  tag?: string;
  memoryId?: string;
  blurb: string;
}

interface GEdge {
  id: string;
  from: GNode;
  to: GNode;
  d: string;
}

const r2 = (n: number): number => Math.round(n * 100) / 100;
const rad = (deg: number): number => (deg * Math.PI) / 180;
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

const GRAPH_SPEC: {
  id: string;
  label: string;
  kind: Kind;
  blurb: string;
  children: { id: string; label: string; tag: string; blurb: string }[];
}[] = [
  {
    id: "documents",
    label: "Documents",
    kind: "document",
    blurb: "Long-form files you want to be able to find and recall.",
    children: [
      { id: "pdfs", label: "PDFs", tag: "PDF", blurb: "Reports, manuals and anything exported as PDF." },
      { id: "resumes", label: "Resumes", tag: "Resume", blurb: "Résumés, CVs and career documents." },
      { id: "research", label: "Research", tag: "Research", blurb: "Papers, notes and source material." },
    ],
  },
  {
    id: "photos",
    label: "Photos",
    kind: "photo",
    blurb: "Images that carry context, memory or reference value.",
    children: [
      { id: "screenshots", label: "Screenshots", tag: "Screenshot", blurb: "Captured screens and visual references." },
      { id: "personal", label: "Personal Images", tag: "Personal", blurb: "Moments and people worth remembering." },
    ],
  },
  {
    id: "notes",
    label: "Notes",
    kind: "note",
    blurb: "Your written thinking, from loose sparks to structured plans.",
    children: [
      { id: "ideas", label: "Ideas", tag: "Idea", blurb: "Early thoughts and possibilities." },
      { id: "projects", label: "Projects", tag: "Project", blurb: "Plans, checklists and work in progress." },
    ],
  },
  { id: "voice", label: "Voice Notes", kind: "voice", blurb: "Thoughts you spoke instead of typed.", children: [] },
  { id: "links", label: "Saved Links", kind: "link", blurb: "Pages and references you chose to keep.", children: [] },
];

function buildGraph(): { nodes: GNode[]; edges: GEdge[] } {
  const nodes: GNode[] = [
    { id: "hub", label: "ECHO Memory Hub", level: 0, x: 0, y: 0, blurb: "The centre of everything you capture. Every collection connects back here." },
  ];
  const edges: GEdge[] = [];
  const byId: Record<string, GNode> = { hub: nodes[0] };

  const connect = (from: GNode, to: GNode, index: number) => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    const bend = (index % 2 === 0 ? 1 : -1) * len * 0.16;
    const cx = r2((from.x + to.x) / 2 - (dy / len) * bend);
    const cy = r2((from.y + to.y) / 2 + (dx / len) * bend);
    edges.push({ id: `${from.id}-${to.id}`, from, to, d: `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}` });
  };

  let edgeIndex = 0;
  GRAPH_SPEC.forEach((spec, i) => {
    const angle = -126 + i * 72;
    const node: GNode = {
      id: spec.id,
      label: spec.label,
      level: 1,
      parent: "hub",
      kind: spec.kind,
      blurb: spec.blurb,
      x: r2(Math.cos(rad(angle)) * 235),
      y: r2(Math.sin(rad(angle)) * 235),
    };
    nodes.push(node);
    byId[node.id] = node;
    connect(byId.hub, node, edgeIndex++);

    spec.children.forEach((child, j) => {
      const childAngle = angle + (j - (spec.children.length - 1) / 2) * 38;
      const cNode: GNode = {
        id: child.id,
        label: child.label,
        level: 2,
        parent: spec.id,
        kind: spec.kind,
        tag: child.tag,
        blurb: child.blurb,
        x: r2(node.x + Math.cos(rad(childAngle)) * 140),
        y: r2(node.y + Math.sin(rad(childAngle)) * 140),
      };
      nodes.push(cNode);
      byId[cNode.id] = cNode;
      connect(node, cNode, edgeIndex++);
    });
  });

  return { nodes, edges };
}

const GRAPH = buildGraph();
const NODE_MAP: Record<string, GNode> = Object.fromEntries(GRAPH.nodes.map((n) => [n.id, n]));
const BASE_RADIUS: Record<0 | 1 | 2, number> = { 0: 44, 1: 30, 2: 19 };

const DUST = Array.from({ length: 34 }, (_, i) => {
  const a = Math.sin(i * 12.9898) * 43758.5453;
  const b = Math.sin(i * 78.233) * 12345.6789;
  return {
    x: r2((a - Math.floor(a) - 0.5) * 900),
    y: r2((b - Math.floor(b) - 0.5) * 700),
    r: r2(0.8 + ((i * 7) % 5) * 0.35),
    o: r2(0.12 + ((i * 3) % 5) * 0.06),
  };
});

function linkedFor(node: GNode, memories: Memory[]): Memory[] {
  if (node.memoryId) return memories.filter((m) => m.id === node.memoryId);
  if (node.level === 0) return memories;
  if (node.level === 1) return memories.filter((m) => m.kind === node.kind);
  return memories.filter((m) => m.kind === node.kind && m.tag === node.tag);
}

function iconFor(node: GNode): LucideIcon {
  return node.kind ? KINDS[node.kind].Icon : Sparkles;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

const delay = (ms: number): CSSProperties => ({ "--d": `${ms}ms` }) as CSSProperties;

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function inferFile(file: File): { kind: Kind; tag: string } {
  const name = file.name.toLowerCase();
  if (file.type.startsWith("image/")) {
    return { kind: "photo", tag: /screenshot|screen shot/.test(name) ? "Screenshot" : "Personal" };
  }
  if (file.type.startsWith("audio/")) return { kind: "voice", tag: "Voice" };
  if (file.type === "application/pdf" || name.endsWith(".pdf")) {
    return { kind: "document", tag: /resume|résumé|cv/.test(name) ? "Resume" : "PDF" };
  }
  if (/resume|résumé|cv/.test(name)) return { kind: "document", tag: "Resume" };
  if (file.type.startsWith("text/") || /\.(md|txt)$/.test(name)) return { kind: "note", tag: "Note" };
  return { kind: "document", tag: "Document" };
}

function originLabel(origin: Origin): string {
  if (origin === "preview") return "Preview";
  if (origin === "session") return "This session";
  return "Local file";
}

function mapDatabaseMemory(row: any): Memory {
  const rawKind = row.memory_type as string;
  const kind: Kind = rawKind === "document" || rawKind === "photo" || rawKind === "voice" || rawKind === "link"
    ? rawKind
    : "note";
  const metadata = row.metadata && typeof row.metadata === "object" ? row.metadata : {};
  const date = row.created_at ? new Date(row.created_at) : new Date();
  const stamp = `Added ${date.toLocaleDateString([], { day: "numeric", month: "short" })}`;
  return {
    id: row.id,
    title: row.title || "Untitled memory",
    excerpt: row.content || (metadata.file_name ? (metadata.storage_path ? `Stored privately in ECHO · ${metadata.file_name}` : `File record: ${metadata.file_name}`) : "No content"),
    kind,
    tag: typeof metadata.tag === "string" ? metadata.tag : KINDS[kind].label,
    origin: metadata.origin === "file" ? "file" : "session",
    stamp,
    size: typeof metadata.file_size === "number" ? metadata.file_size : undefined,
    storagePath: typeof metadata.storage_path === "string" ? metadata.storage_path : undefined,
  };
}

/* ------------------------------------------------------------------ */
/* Memory Universe                                                    */
/* ------------------------------------------------------------------ */

interface UniverseProps {
  memories: Memory[];
  connections: MemoryConnection[];
  selectedId: string;
  onSelect: (id: string) => void;
  compact?: boolean;
}

interface Transform {
  x: number;
  y: number;
  k: number;
}

const HOME: Transform = { x: 0, y: 0, k: 1 };

function MemoryUniverse({ memories, connections, selectedId, onSelect, compact = false }: UniverseProps) {
  const uid = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement>(null);
  const [t, setT] = useState<Transform>(HOME);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [panning, setPanning] = useState(false);

  const tRef = useRef<Transform>(HOME);
  const justDragged = useRef(false);
  const suppressClickUntil = useRef(0);
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);

  const applyT = useCallback((next: Transform) => {
    tRef.current = next;
    setT(next);
  }, []);

  // Build one real graph node for every saved memory. Nodes are positioned
  // around their matching tag/category (or collection) and update with data.
  const liveGraph = useMemo(() => {
    const nodes = [...GRAPH.nodes];
    const edges = [...GRAPH.edges];
    const parents = new Map<string, number>();
    const connect = (from: GNode, to: GNode, edgeId?: string) => {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const len = Math.hypot(dx, dy) || 1;
      const bend = len * 0.1;
      const cx = r2((from.x + to.x) / 2 - (dy / len) * bend);
      const cy = r2((from.y + to.y) / 2 + (dx / len) * bend);
      edges.push({
        id: edgeId ?? `${from.id}-${to.id}`,
        from,
        to,
        d: `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`,
      });
    };

    memories.forEach((memory) => {
      const category = GRAPH.nodes.find((node) => node.level === 2 && node.kind === memory.kind && node.tag === memory.tag);
      const parent = category ?? GRAPH.nodes.find((node) => node.level === 1 && node.kind === memory.kind) ?? GRAPH.nodes[0];
      const index = parents.get(parent.id) ?? 0;
      parents.set(parent.id, index + 1);
      const angle = -90 + index * 137.5;
      const distance = 82 + (Math.floor(index / 8) * 24);
      const node: GNode = {
        id: `memory-${memory.id}`,
        memoryId: memory.id,
        label: memory.title.length > 17 ? `${memory.title.slice(0, 16)}…` : memory.title,
        level: 2,
        parent: parent.id,
        kind: memory.kind,
        tag: memory.tag,
        blurb: memory.excerpt || `Saved ${KINDS[memory.kind].label.toLowerCase()} memory`,
        x: r2(parent.x + Math.cos(rad(angle)) * distance),
        y: r2(parent.y + Math.sin(rad(angle)) * distance),
      };
      nodes.push(node);
      connect(parent, node);
    });

    const memoryNodes = new Map<string, GNode>(
      nodes
        .filter((node) => node.memoryId)
        .map((node) => [node.memoryId!, node] as const)
    );

    connections.forEach((connection) => {
      const source = memoryNodes.get(connection.source_memory_id);
      const target = memoryNodes.get(connection.target_memory_id);
      if (source && target) {
        connect(source, target, `connection-${connection.id}`);
      }
    });

    return { nodes, edges };
  }, [memories, connections]);

  // Convert screen coordinates into the SVG's fixed viewBox coordinate system.
  // This stays stable when the graph container resizes and avoids ResizeObserver loops.
  const pointInSvg = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return null;
    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;
    return point.matrixTransform(matrix.inverse());
  }, []);

  useEffect(() => {
    if (compact) return;
    const svg = svgRef.current;
    if (!svg) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const point = pointInSvg(e.clientX, e.clientY);
      if (!point) return;
      const current = tRef.current;
      const nextScale = clamp(current.k * Math.exp(-e.deltaY * 0.0015), 0.5, 2.6);
      const worldX = (point.x - current.x) / current.k;
      const worldY = (point.y - current.y) / current.k;
      applyT({
        k: nextScale,
        x: point.x - worldX * nextScale,
        y: point.y - worldY * nextScale,
      });
    };

    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [compact, applyT, pointInSvg]);

  const zoomBy = (factor: number) => {
    const current = tRef.current;
    const nextScale = clamp(current.k * factor, 0.5, 2.6);
    applyT({
      k: nextScale,
      x: (current.x * nextScale) / current.k,
      y: (current.y * nextScale) / current.k,
    });
  };

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (compact) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = {
      sx: e.clientX,
      sy: e.clientY,
      ox: tRef.current.x,
      oy: tRef.current.y,
      moved: false,
    };
  };

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const currentDrag = drag.current;
    if (!currentDrag) return;

    const dx = e.clientX - currentDrag.sx;
    const dy = e.clientY - currentDrag.sy;
    if (!currentDrag.moved && Math.hypot(dx, dy) > 5) {
      currentDrag.moved = true;
      try {
        svgRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Pointer capture is an optional browser enhancement.
      }
      setPanning(true);
    }

    if (currentDrag.moved) {
      const matrix = svgRef.current?.getScreenCTM();
      const screenScale = matrix ? Math.hypot(matrix.a, matrix.b) : 1;
      const safeScale = screenScale > 0 ? screenScale : 1;
      applyT({
        k: tRef.current.k,
        x: currentDrag.ox + dx / safeScale,
        y: currentDrag.oy + dy / safeScale,
      });
    }
  };

  const endDrag = (e: PointerEvent<SVGSVGElement>) => {
    const currentDrag = drag.current;
    drag.current = null;
    if (currentDrag?.moved) {
      justDragged.current = true;
      suppressClickUntil.current = Date.now() + 180;
      try {
        svgRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if the browser already released the pointer.
      }
      window.setTimeout(() => {
        justDragged.current = false;
      }, 200);
    }
    setPanning(false);
  };

  const pick = (id: string) => {
    if (justDragged.current || Date.now() < suppressClickUntil.current) return;
    onSelect(id);
  };

  const onNodeKey = (e: KeyboardEvent<SVGGElement>, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(id);
    }
  };

  const activeId = hoverId ?? selectedId;

  const neighbors = useMemo(() => {
    const set = new Set<string>([activeId]);
    liveGraph.edges.forEach((edge) => {
      if (edge.from.id === activeId) set.add(edge.to.id);
      if (edge.to.id === activeId) set.add(edge.from.id);
    });
    return set;
  }, [activeId, liveGraph]);

  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    liveGraph.nodes.forEach((node) => {
      out[node.id] = linkedFor(node, memories).length;
    });
    return out;
  }, [memories, liveGraph]);

  const orderedNodes = useMemo(() => [...liveGraph.nodes].sort((a, b) => b.level - a.level), [liveGraph]);

  return (
    <div className={`ec-universe${compact ? " is-compact" : ""}${panning ? " is-panning" : ""}`}>
      <svg
        ref={svgRef}
        className="ec-universe-svg"
        viewBox="-480 -350 960 700"
        preserveAspectRatio="xMidYMid meet"
        style={{ touchAction: compact ? "auto" : "none" }}
        role="group"
        aria-label="Memory Universe graph. Use Tab to move between nodes and Enter to select."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <defs>
          <radialGradient id={`${uid}-halo`}>
            <stop offset="0%" stopColor="#D8C7A8" stopOpacity="0.42" />
            <stop offset="55%" stopColor="#D8C7A8" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#D8C7A8" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-core0`} cx="35%" cy="30%" r="85%">
            <stop offset="0%" stopColor="#6a5c43" />
            <stop offset="100%" stopColor="#1d1a13" />
          </radialGradient>
          <radialGradient id={`${uid}-core1`} cx="35%" cy="30%" r="85%">
            <stop offset="0%" stopColor="#4a4233" />
            <stop offset="100%" stopColor="#181610" />
          </radialGradient>
          <radialGradient id={`${uid}-core2`} cx="35%" cy="30%" r="85%">
            <stop offset="0%" stopColor="#38322a" />
            <stop offset="100%" stopColor="#14130f" />
          </radialGradient>
        </defs>

        <g transform={`translate(${r2(t.x)} ${r2(t.y)}) scale(${r2(t.k * 1000) / 1000})`}>
          <circle className="ec-orbit" r={235} />
          <circle className="ec-orbit ec-orbit-outer" r={375} />

          {DUST.map((d, i) => (
            <circle key={i} className="ec-dust" cx={d.x} cy={d.y} r={d.r} style={{ opacity: d.o }} />
          ))}

          {liveGraph.edges.map((e) => {
            const lit = e.from.id === activeId || e.to.id === activeId;
            return <path key={e.id} d={e.d} className={`ec-edge ec-edge-l${e.to.level}${lit ? " is-lit" : ""}`} />;
          })}

          {orderedNodes.map((n) => {
            const Icon = iconFor(n);
            const count = counts[n.id] ?? 0;
            const r = BASE_RADIUS[n.level] + (n.level === 0 ? 0 : Math.min(count, 5) * 0.9);
            const isSel = n.id === selectedId;
            const dim = hoverId !== null && !neighbors.has(n.id);
            const iconSize = n.level === 0 ? 30 : n.level === 1 ? 20 : 0;
            return (
              <g
                key={n.id}
                className={`ec-node ec-node-l${n.level}${isSel ? " is-selected" : ""}${n.id === hoverId ? " is-hover" : ""}${dim ? " is-dim" : ""}`}
                transform={`translate(${n.x} ${n.y})`}
                tabIndex={0}
                role="button"
                aria-label={`${n.label}, ${count} ${count === 1 ? "memory" : "memories"}`}
                aria-pressed={isSel}
                onClick={() => pick(n.id)}
                onKeyDown={(e) => onNodeKey(e, n.id)}
                onPointerEnter={() => setHoverId(n.id)}
                onPointerLeave={() => setHoverId(null)}
                onFocus={() => setHoverId(n.id)}
                onBlur={() => setHoverId(null)}
              >
                <circle className="ec-node-halo" r={r * 2.6} fill={`url(#${uid}-halo)`} />
                <g className="ec-node-body">
                  <circle className="ec-node-ring" r={r + 7} />
                  <circle className="ec-node-core" r={r} fill={`url(#${uid}-core${n.level})`} />
                  {iconSize > 0 ? (
                    <Icon x={-iconSize / 2} y={-iconSize / 2} width={iconSize} height={iconSize} strokeWidth={1.5} className="ec-node-icon" aria-hidden="true" />
                  ) : (
                    <circle className="ec-node-dot" r={3} />
                  )}
                </g>
                <text className="ec-node-label" y={r + 24} textAnchor="middle">
                  {n.label}
                </text>
                <text className="ec-node-sub" y={r + 40} textAnchor="middle">
                  {count} {count === 1 ? "memory" : "memories"}
                </text>
              </g>
            );
          })}
        </g>
      </svg>


      {compact ? (
        <span className="ec-chip ec-universe-chip">Your memories</span>
      ) : (
        <>
          <div className="ec-universe-tools ec-glass-2" role="toolbar" aria-label="Graph zoom controls">
            <button type="button" className="ec-icon-btn" onClick={() => zoomBy(1.25)} aria-label="Zoom in">
              <ZoomIn size={17} />
            </button>
            <button type="button" className="ec-icon-btn" onClick={() => zoomBy(0.8)} aria-label="Zoom out">
              <ZoomOut size={17} />
            </button>
            <button type="button" className="ec-icon-btn" onClick={() => applyT(HOME)} aria-label="Reset view">
              <Maximize2 size={16} />
            </button>
          </div>
          <span className="ec-chip ec-universe-hint">Drag to pan · Scroll to zoom · Your memories</span>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Smaller components                                                 */
/* ------------------------------------------------------------------ */



function MemoryCard({
  m,
  ms,
  onDelete,
  onAccess,
  onConnect,
  onRetry,
}: {
  m: Memory;
  ms: number;
  onDelete: (id: string) => void;
  onAccess: (id: string, mode: "open" | "download") => void;
  onConnect: (memory: Memory) => void;
  onRetry: (id: string) => void;
}) {
  const { Icon, label } = KINDS[m.kind];

  const fileName = m.title.toLowerCase();
  const isProcessable =
    Boolean(m.storagePath) &&
    (fileName.endsWith(".pdf") || fileName.endsWith(".txt"));

  return (
    <article className="ec-card ec-glass-2 ec-rise" style={delay(ms)}>
      <div className="ec-card-top">
        <span className="ec-card-icon">
          <Icon size={18} strokeWidth={1.6} />
        </span>

        <span className={`ec-badge ec-badge-${m.origin}`}>
          {originLabel(m.origin)}
        </span>

        {m.storagePath ? (
          <>
            <button
              type="button"
              className="ec-icon-btn ec-icon-btn-sm"
              onClick={() => onAccess(m.id, "open")}
              aria-label={`Open ${m.title}`}
              title="Open file"
            >
              <Eye size={14} />
            </button>

            <button
              type="button"
              className="ec-icon-btn ec-icon-btn-sm"
              onClick={() => onAccess(m.id, "download")}
              aria-label={`Download ${m.title}`}
              title="Download file"
            >
              <Download size={14} />
            </button>
          </>
        ) : null}

        <button
          type="button"
          className="ec-icon-btn ec-icon-btn-sm"
          onClick={() => onConnect(m)}
          aria-label={`Connect ${m.title}`}
          title="Connect memory"
        >
          <Network size={14} />
        </button>

        <button
          type="button"
          className="ec-icon-btn ec-icon-btn-sm"
          onClick={() => onDelete(m.id)}
          aria-label={`Delete ${m.title}`}
          title="Delete memory"
        >
          <Trash2 size={14} />
        </button>
      </div>

      <h3 className="ec-card-title">{m.title}</h3>

      <p className="ec-card-text">{m.excerpt}</p>

      <div className="ec-card-meta">
        <span>{label}</span>
        <span className="ec-dot" aria-hidden="true" />
        <span>{m.tag}</span>

        <span className="ec-card-stamp">
          <Clock size={12} /> {m.stamp}
        </span>
      </div>

      {isProcessable && (
        <button
          type="button"
          onClick={() => onRetry(m.id)}
          style={{
            marginTop: "14px",
            padding: "9px 14px",
            borderRadius: "10px",
            border: "1px solid rgba(100, 85, 55, 0.3)",
            background: "rgba(100, 85, 55, 0.12)",
            color: "#393426",
            cursor: "pointer",
            fontSize: "12px",
            fontWeight: 600,
          }}
        >
          Retry Processing
        </button>
      )}
    </article>
  );
}
function SkeletonGrid({ count }: { count: number }) {
  return (
    <div className="ec-memgrid" aria-busy="true" aria-label="Loading memories">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="ec-skel ec-glass-2" />
      ))}
    </div>
  );
}

interface CaptureProps {
  textRef: RefObject<HTMLTextAreaElement | null>;
  onSave: (input: { title: string; text: string; typeId: string }) => Promise<void>;
  onFiles: (files: File[]) => void | Promise<void>;
}

function CapturePanel({ textRef, onSave, onFiles }: CaptureProps) {
  const [typeId, setTypeId] = useState("note");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!text.trim()) {
      setError("Write something to capture first.");
      textRef.current?.focus();
      return;
    }
    setError("");
    setSaving(true);
    try {
      await onSave({ title: title.trim(), text: text.trim(), typeId });
      setTitle("");
      setText("");
    } catch {
      setError("Could not save this memory. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const onChoose = (e: ChangeEvent<HTMLInputElement>) => {
    void onFiles(Array.from(e.target.files ?? []));
    e.target.value = "";
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    void onFiles(Array.from(e.dataTransfer.files));
  };

  return (
    <section className="ec-panel ec-glass-1 ec-rise" style={delay(160)} aria-labelledby="capture-title">
      <header className="ec-panel-head">
        <div>
          <p className="ec-eyebrow">Quick Capture</p>
          <h2 id="capture-title" className="ec-h2">Hold a thought</h2>
        </div>
      </header>

      <form onSubmit={submit} className="ec-form" noValidate>
        <div className="ec-seg" role="radiogroup" aria-label="Capture type">
          {CAPTURE_TYPES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={typeId === c.id}
              className={`ec-seg-btn${typeId === c.id ? " is-active" : ""}`}
              onClick={() => setTypeId(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <input
          className="ec-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title (optional)"
          aria-label="Title"
        />
        <textarea
          ref={textRef}
          className="ec-input ec-textarea"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (error) setError("");
          }}
          placeholder="What do you want to remember?"
          aria-label="Memory text"
          aria-invalid={error ? true : undefined}
          rows={4}
        />
        {error ? <p className="ec-error" role="alert">{error}</p> : null}

        <button type="submit" className="ec-btn ec-btn-primary" disabled={saving}>
          {saving ? <span className="ec-spinner" aria-hidden="true" /> : <Plus size={17} />}
          {saving ? "Capturing…" : "Capture memory"}
        </button>
      </form>

      <div
        className={`ec-drop${dragging ? " is-dragging" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <Upload size={18} strokeWidth={1.6} />
        <div>
          <p className="ec-drop-title">Drop files or choose them</p>
          <p className="ec-drop-sub">Files are uploaded privately to your ECHO Storage.</p>
        </div>
        <button type="button" className="ec-btn ec-btn-ghost ec-btn-sm" onClick={() => fileRef.current?.click()}>
          Choose files
        </button>
        <input ref={fileRef} type="file" multiple className="ec-hidden" onChange={onChoose} aria-label="Choose files" />
      </div>
      <p className="ec-fineprint">Text memories are saved to your account and remain available after refresh.</p>
    </section>
  );
}

function StoragePanel({ memories }: { memories: Memory[] }) {
  const perKind = KIND_ORDER.map((k) => ({ kind: k, count: memories.filter((m) => m.kind === k).length }));
  const total = memories.length;
  const sessionItems = memories.filter((m) => m.origin !== "preview").length;
  const bytes = memories.reduce((sum, m) => sum + (m.size ?? 0), 0);

  return (
    <section className="ec-panel ec-glass-2 ec-rise" style={delay(240)} aria-labelledby="storage-title">
      <header className="ec-panel-head">
        <div>
          <p className="ec-eyebrow">Storage overview</p>
          <h2 id="storage-title" className="ec-h2">Your storage overview</h2>
        </div>
        <HardDrive size={18} className="ec-muted-icon" strokeWidth={1.5} />
      </header>

      {total === 0 ? (
        <p className="ec-fineprint">No items yet.</p>
      ) : (
        <div className="ec-bar" role="img" aria-label="Items by collection">
          {perKind.filter((p) => p.count > 0).map((p) => (
            <span key={p.kind} style={{ flexGrow: p.count, background: BAR_TONES[p.kind] }} />
          ))}
        </div>
      )}

      <ul className="ec-legend">
        {perKind.map((p) => (
          <li key={p.kind}>
            <span className="ec-swatch" style={{ background: BAR_TONES[p.kind] }} />
            <span>{KINDS[p.kind].plural}</span>
            <strong>{p.count}</strong>
          </li>
        ))}
      </ul>

      <dl className="ec-facts">
        <div><dt>Total items</dt><dd>{total}</dd></div>
        <div><dt>Added this session</dt><dd>{sessionItems}</dd></div>
        <div><dt>Files selected</dt><dd>{formatBytes(bytes)}</dd></div>
      </dl>
      <p className="ec-fineprint">
        Text memories are stored in your ECHO database. Uploaded files are kept in your private ECHO Storage.
      </p>
    </section>
  );
}

function NodeDetails({
  nodeId,
  memories,
  connections,
  onOpen,
}: {
  nodeId: string;
  memories: Memory[];
  connections: MemoryConnection[];
  onOpen: (id: string) => void;
}) {
  const selectedMemory = nodeId.startsWith("memory-")
    ? memories.find((memory) => `memory-${memory.id}` === nodeId)
    : undefined;
  const staticNode = NODE_MAP[nodeId] ?? NODE_MAP.hub;
  const node: GNode = selectedMemory
    ? {
        id: nodeId,
        memoryId: selectedMemory.id,
        label: selectedMemory.title,
        level: 2,
        parent: GRAPH.nodes.find((item) => item.level === 2 && item.kind === selectedMemory.kind && item.tag === selectedMemory.tag)?.id
          ?? GRAPH.nodes.find((item) => item.level === 1 && item.kind === selectedMemory.kind)?.id,
        kind: selectedMemory.kind,
        tag: selectedMemory.tag,
        x: 0, y: 0,
        blurb: selectedMemory.excerpt || "Saved memory in your ECHO workspace.",
      }
    : staticNode;
  const Icon = iconFor(node);
  const linked = linkedFor(node, memories);
  const parent = node.parent ? NODE_MAP[node.parent] : undefined;
  const levelLabel = selectedMemory ? "Saved memory" : node.level === 0 ? "Hub" : node.level === 1 ? "Collection" : `Category in ${parent?.label ?? ""}`;
  const relatedConnections = selectedMemory
    ? connections
        .filter(
          (connection) =>
            connection.source_memory_id === selectedMemory.id ||
            connection.target_memory_id === selectedMemory.id
        )
        .map((connection) => {
          const otherId =
            connection.source_memory_id === selectedMemory.id
              ? connection.target_memory_id
              : connection.source_memory_id;
          return {
            connection,
            memory: memories.find((item) => item.id === otherId),
          };
        })
        .filter(
          (item): item is { connection: MemoryConnection; memory: Memory } =>
            Boolean(item.memory)
        )
    : [];

  return (
    <aside className="ec-details ec-glass-1 ec-rise" style={delay(120)} aria-live="polite">
      <div className="ec-details-icon"><Icon size={24} strokeWidth={1.4} /></div>
      <p className="ec-eyebrow">{levelLabel}</p>
      <h2 className="ec-h2 ec-details-title">{node.label}</h2>
      <p className="ec-muted">{node.blurb}</p>

      <div className="ec-details-count">
        <span>{linked.length}</span>
        <small>{linked.length === 1 ? "linked memory" : "linked memories"} · your saved memories</small>
      </div>

      {linked.length === 0 ? (
        <div className="ec-empty-inline">
          <Inbox size={16} /> Nothing linked here yet. Capture something to see this node grow.
        </div>
      ) : (
        <ul className="ec-linked">
          {linked.slice(0, 4).map((m) => {
            const MIcon = KINDS[m.kind].Icon;
            return (
              <li key={m.id}>
                <MIcon size={15} strokeWidth={1.6} />
                <span>{m.title}</span>
              </li>
            );
          })}
          {linked.length > 4 ? <li className="ec-linked-more">+ {linked.length - 4} more</li> : null}
        </ul>
      )}

      {selectedMemory ? (
        <div style={{ margin: "20px 0" }}>
          <p className="ec-eyebrow">Connected memories</p>
          {relatedConnections.length === 0 ? (
            <p className="ec-fineprint">No connections yet.</p>
          ) : (
            <ul className="ec-linked">
              {relatedConnections.map(({ connection, memory }) => {
                const MIcon = KINDS[memory.kind].Icon;
                return (
                  <li key={connection.id}>
                    <MIcon size={15} />
                    <span>{memory.title}</span>
                    <small style={{ marginLeft: "auto", opacity: 0.65 }}>
                      {connection.relationship}
                    </small>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}

      <button type="button" className="ec-btn ec-btn-primary" onClick={() => onOpen(node.id)}>
        Show in All Memories <ArrowUpRight size={16} />
      </button>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

export default function Home() {
  const [supabase] = useState(() => createClient());
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [view, setView] = useState<View>("overview");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [memories, setMemories] = useState<Memory[]>([]);
  const [connections, setConnections] = useState<MemoryConnection[]>([]);
  const [connectSource, setConnectSource] = useState<Memory | null>(null);
  const [connectTargetId, setConnectTargetId] = useState("");
  const [connectRelationship, setConnectRelationship] = useState("Related to");
  const [connecting, setConnecting] = useState(false);
  const [selectedId, setSelectedId] = useState("hub");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<{ id: number; msg: string } | null>(null);

  const idCounter = useRef(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const captureRef = useRef<HTMLTextAreaElement>(null);
    // Ask ECHO AI chat state
  const [askQuestion, setAskQuestion] = useState("");
  const [askAnswer, setAskAnswer] = useState("");
  const [askLoading, setAskLoading] = useState(false);
  const [askHistory, setAskHistory] = useState<
    { question: string; answer: string }[]
  >([]);
  const [askSources, setAskSources] = useState<any[]>([]);

  // Check the current Supabase session and listen for login/logout changes.
  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (mounted) {
        setUser(session?.user ?? null);
        setAuthLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user ?? null);
        setAuthLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const showToast = useCallback((msg: string) => setToast({ id: Date.now(), msg }), []);

  // Load only the signed-in user's memories from Supabase.
  useEffect(() => {
    if (!user) {
      setMemories([]);
      setReady(false);
      return;
    }
    let cancelled = false;
    setReady(false);
    (async () => {
      const { data, error } = await supabase
        .from("memories")
        .select("id,user_id,title,content,memory_type,source,metadata,created_at,updated_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (cancelled) return;
      if (error) {
        showToast(`Could not load memories: ${error.message}`);
        setMemories([]);
      } else {
        setMemories((data ?? []).map(mapDatabaseMemory));
      }
      setReady(true);
    })();
    return () => { cancelled = true; };
  }, [user, supabase, showToast]);

  // Load the signed-in user's explicit memory connections.
  useEffect(() => {
    if (!user) {
      setConnections([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("memory_connections")
        .select("id,user_id,source_memory_id,target_memory_id,relationship,created_at")
        .eq("user_id", user.id);
      if (cancelled) return;
      if (error) {
        showToast(`Could not load connections: ${error.message}`);
        return;
      }
      setConnections((data ?? []) as MemoryConnection[]);
    })();
    return () => { cancelled = true; };
  }, [user, supabase, showToast]);

  const navigate = (next: View) => {
    setView(next);
    setSidebarOpen(false);
    window.scrollTo(0, 0);
  };

  const openCollection = (kind: Filter, search = "") => {
    setFilter(kind);
    setQuery(search);
    navigate("memories");
  };

  const openNode = (id: string) => {
    if (id.startsWith("memory-")) {
      const memory = memories.find((item) => `memory-${item.id}` === id);
      if (memory) openCollection(memory.kind, memory.title);
      return;
    }
    const node = NODE_MAP[id];
    if (!node) return;
    openCollection(node.kind ?? "all", node.level === 2 ? (node.tag ?? "") : "");
  };

  const selectNode = (id: string, goToUniverse: boolean) => {
    setSelectedId(id);
    if (goToUniverse) navigate("universe");
  };

  const onQueryChange = (value: string) => {
    setQuery(value);
    if (value && view !== "memories") setView("memories");
  };

  const focusCapture = () => {
    navigate("overview");
    window.setTimeout(() => {
      captureRef.current?.focus();
      captureRef.current?.scrollIntoView({ block: "center" });
    }, 140);
  };

  const handleSave = async ({ title, text, typeId }: { title: string; text: string; typeId: string }) => {
    if (!user) throw new Error("You must be signed in to save a memory.");

    const type = CAPTURE_TYPES.find((c) => c.id === typeId) ?? CAPTURE_TYPES[0];
    const derived = text.length > 48 ? `${text.slice(0, 48).trim()}…` : text;
    const metadata = { tag: type.tag, origin: "session" };

    try {
      const response = await fetch("/api/save-memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title || derived,
          content: text,
          memory_type: type.kind,
          source: "quick_capture",
          metadata,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success || !result.memory) {
        throw new Error(result.error || "The memory could not be saved.");
      }

      const savedMemory = mapDatabaseMemory({
        ...result.memory,
        source: "quick_capture",
        metadata,
        created_at: new Date().toISOString(),
      });

      setMemories((prev) => [savedMemory, ...prev]);
      showToast(
        result.embeddingGenerated
          ? "Memory saved and AI embedding generated."
          : "Memory saved. AI embedding is pending."
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      showToast(`Save failed: ${message}`);
      throw error;
    }
  };

    
const handleFiles = async (files: File[]) => {
  if (files.length === 0) return;

  if (!user) {
    showToast("Sign in before uploading files.");
    return;
  }

  const uploadedPaths: string[] = [];
  let databaseSaved = false;

  try {
    const rows: Array<Record<string, unknown>> = [];

    // STEP 1: Upload files to private Supabase Storage
    for (const file of files) {
      const safeName =
        file.name
          .normalize("NFKC")
          .replace(/[^\w.() -]/g, "_")
          .replace(/\s+/g, "_")
          .slice(0, 120) || "upload";

      const path = `${user.id}/${crypto.randomUUID()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("echo-files")
        .upload(path, file, {
          cacheControl: "3600",
          contentType: file.type || "application/octet-stream",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      uploadedPaths.push(path);

      const { kind, tag } = inferFile(file);

      rows.push({
        user_id: user.id,
        title: file.name,
        content: `File uploaded securely to ECHO Storage: ${file.name}`,
        memory_type: kind,
        source: "supabase_storage",
        metadata: {
          tag,
          origin: "file",
          file_name: file.name,
          file_size: file.size,
          mime_type: file.type || "application/octet-stream",
          storage_bucket: "echo-files",
          storage_path: path,
          upload_pending: true,
          extracted: false,
        },
      });
    }

    // STEP 2: Save file records in database
    const { data, error: insertError } = await supabase
      .from("memories")
      .insert(rows)
      .select(
        "id,user_id,title,content,memory_type,source,metadata,created_at,updated_at"
      );

    if (insertError) throw insertError;

    databaseSaved = true;

    const savedMemories = (data ?? []).map(mapDatabaseMemory);

    setMemories((prev) => [...savedMemories, ...prev]);

    // STEP 3: Process PDF and TXT files
    let processed = 0;
    let failed = 0;
    let skipped = 0;

    for (const memory of data ?? []) {
      const metadata = memory.metadata as Record<string, unknown>;
      const fileName = String(metadata.file_name ?? "").toLowerCase();

      const supported =
        fileName.endsWith(".pdf") ||
        fileName.endsWith(".txt");

      if (!supported) {
        skipped++;
        continue;
      }

      try {
        const response = await fetch("/api/process-file", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            memoryId: memory.id,
          }),
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.error || "File processing failed."
          );
        }

        processed++;
      } catch (error) {
        failed++;
        console.error(
          `Processing failed for ${fileName}:`,
          error
        );
      }
    }

    // STEP 4: Refresh processed memories
    const memoryIds = (data ?? []).map((memory) => memory.id);

    if (memoryIds.length > 0) {
      const { data: refreshedData, error: refreshError } =
        await supabase
          .from("memories")
          .select(
            "id,user_id,title,content,memory_type,source,metadata,created_at,updated_at"
          )
          .in("id", memoryIds);

      if (!refreshError && refreshedData) {
        const updatedIds = new Set(memoryIds);

        setMemories((prev) => [
          ...refreshedData.map(mapDatabaseMemory),
          ...prev.filter(
            (memory) => !updatedIds.has(memory.id)
          ),
        ]);
      }
    }

    // STEP 5: Show processing status
    let message = `${files.length} file(s) uploaded successfully.`;

    if (processed > 0) {
      message += ` ${processed} file(s) processed and indexed.`;
    }

    if (failed > 0) {
      message += ` ${failed} file(s) processing failed.`;
    }

    if (skipped > 0) {
      message += ` ${skipped} unsupported file(s) stored.`;
    }

    showToast(message);

  } catch (error) {
    // Clean up Storage files if database insertion failed
    if (!databaseSaved && uploadedPaths.length > 0) {
      const { error: cleanupError } = await supabase.storage
        .from("echo-files")
        .remove(uploadedPaths);

      if (cleanupError) {
        console.error("Storage cleanup failed:", cleanupError);
      }
    }

    const message =
      error instanceof Error
        ? error.message
        : "Unknown upload error";

    showToast(`File upload failed: ${message}`);
  }
};
  const handleAskEcho = async () => {
    const question = askQuestion.trim();

    if (!question || askLoading) return;

    setAskLoading(true);
    setAskAnswer("");

    try {
      const response = await fetch("/api/ask-echo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "ECHO could not answer.");
      }

      const answer = result.answer || "I couldn't find an answer.";

      setAskAnswer(answer);
      setAskSources(result.memories ?? []);
      setAskHistory((prev) => [
        ...prev,
        { question, answer },
      ]);
      setAskQuestion("");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown error";
      showToast(`Ask ECHO failed: ${message}`);
    } finally {
      setAskLoading(false);
    }
  };

const handleRetryProcessing = async (memoryId: string) => {
  if (!user) {
    showToast("Please sign in first.");
    return;
  }

  try {
    showToast("Processing your file...");

    const response = await fetch("/api/process-file", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ memoryId }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.error || "Processing failed.");
    }

    // Refresh this memory from Supabase
    const { data, error } = await supabase
      .from("memories")
      .select(
        "id,user_id,title,content,memory_type,source,metadata,created_at,updated_at"
      )
      .eq("id", memoryId)
      .single();

    if (error) throw error;

    setMemories((prev) =>
      prev.map((memory) =>
        memory.id === memoryId
          ? mapDatabaseMemory(data)
          : memory
      )
    );

    showToast(
      `Successfully processed ${result.fileName}. ${result.extractedCharacters} characters indexed.`
    );
  } catch (error) {
    console.error("Retry processing error:", error);

    showToast(
      error instanceof Error
        ? error.message
        : "Could not process file."
    );
  }
};
  const handleFileAccess = async (id: string, mode: "open" | "download") => {
    if (!user) return;
    const memory = memories.find((item) => item.id === id);
    if (!memory?.storagePath) {
      showToast("This memory does not have an attached stored file.");
      return;
    }

    // Open a tab immediately so the browser does not block it while we request the signed URL.
    const previewTab = mode === "open" ? window.open("about:blank", "_blank") : null;
    const { data, error } = await supabase.storage
      .from("echo-files")
      .createSignedUrl(memory.storagePath, 60, mode === "download" ? { download: memory.title } : {});

    if (error || !data?.signedUrl) {
      previewTab?.close();
      showToast(`Could not access file: ${error?.message ?? "Signed URL unavailable"}`);
      return;
    }

    if (mode === "open") {
      if (previewTab) previewTab.location.href = data.signedUrl;
      else window.location.href = data.signedUrl;
    } else {
      const link = document.createElement("a");
      link.href = data.signedUrl;
      link.download = memory.title;
      document.body.appendChild(link);
      link.click();
      link.remove();
      showToast("Download started.");
    }
  };

  const handleDelete = async (id: string) => {
    if (!user) return;
    const memory = memories.find((item) => item.id === id);
    const storagePath = memory?.storagePath;

    if (storagePath) {
      const { error: storageError } = await supabase.storage.from("echo-files").remove([storagePath]);
      if (storageError) {
        showToast(`File delete failed: ${storageError.message}`);
        return;
      }
    }

    const { error: connectionError } = await supabase
      .from("memory_connections")
      .delete()
      .eq("user_id", user.id)
      .or(`source_memory_id.eq.${id},target_memory_id.eq.${id}`);
    if (connectionError) {
      showToast(`Could not remove memory connections: ${connectionError.message}`);
      return;
    }

    const { error } = await supabase.from("memories").delete().eq("id", id).eq("user_id", user.id);
    if (error) {
      showToast(`Delete failed: ${error.message}`);
      return;
    }
    setMemories((prev) => prev.filter((item) => item.id !== id));
    setConnections((previous) =>
      previous.filter(
        (connection) =>
          connection.source_memory_id !== id &&
          connection.target_memory_id !== id
      )
    );
    showToast("Memory deleted.");
  };

  const handleConnect = async () => {
    if (!user || !connectSource || !connectTargetId || connecting) return;
    if (connectSource.id === connectTargetId) {
      showToast("A memory cannot connect to itself.");
      return;
    }
    const alreadyConnected = connections.some(
      (connection) =>
        (connection.source_memory_id === connectSource.id &&
          connection.target_memory_id === connectTargetId) ||
        (connection.source_memory_id === connectTargetId &&
          connection.target_memory_id === connectSource.id)
    );
    if (alreadyConnected) {
      showToast("These memories are already connected.");
      return;
    }
    setConnecting(true);
    const { data, error } = await supabase
      .from("memory_connections")
      .insert({
        user_id: user.id,
        source_memory_id: connectSource.id,
        target_memory_id: connectTargetId,
        relationship: connectRelationship.trim() || "Related to",
      })
      .select("id,user_id,source_memory_id,target_memory_id,relationship,created_at")
      .single();
    setConnecting(false);
    if (error) {
      showToast(`Connection failed: ${error.message}`);
      return;
    }
    setConnections((previous) => [...previous, data as MemoryConnection]);
    setConnectSource(null);
    setConnectTargetId("");
    setConnectRelationship("Related to");
    showToast("Memories connected successfully.");
  };

  const kindCounts = useMemo(() => {
    const out: Record<Kind, number> = { document: 0, photo: 0, note: 0, voice: 0, link: 0 };
    memories.forEach((m) => {
      out[m.kind] += 1;
    });
    return out;
  }, [memories]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return memories.filter((m) => {
      if (filter !== "all" && m.kind !== filter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.excerpt.toLowerCase().includes(q) ||
        m.tag.toLowerCase().includes(q) ||
        KINDS[m.kind].label.toLowerCase().includes(q)
      );
    });
  }, [memories, filter, query]);

  const sessionCount = memories.filter((m) => m.origin !== "preview").length;
  const meta = VIEW_META[view];

  const NAV: { id: View; label: string; Icon: LucideIcon }[] = [
    { id: "overview", label: "Overview", Icon: LayoutDashboard },
    { id: "universe", label: "Memory Universe", Icon: Network },
    { id: "memories", label: "All Memories", Icon: Library },
        { id: "ask", label: "Ask ECHO", Icon: MessageCircle },
  ];

  const renderMemoryGrid = (items: Memory[]) => (
    <div className="ec-memgrid">
      {items.map((m, i) => (
        <MemoryCard
          key={m.id}
          m={m}
          ms={Math.min(i, 8) * 45}
          onDelete={handleDelete}
          onAccess={handleFileAccess}
          onRetry={handleRetryProcessing}
          onConnect={(memory) => {
            setConnectSource(memory);
            setConnectTargetId("");
            setConnectRelationship("Related to");
          }}
        />
      ))}
    </div>
  );

  // Do not show the dashboard until the authentication check is complete.
  if (authLoading) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#211e18",
          color: "#d8c7a8",
          fontSize: "14px",
          letterSpacing: "2px",
        }}
      >
        ECHO
      </main>
    );
  }

  // Logged-out visitors see the login/signup screen.
  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="ec-shell">
      {connectSource ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="connect-title"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            display: "grid",
            placeItems: "center",
            padding: 20,
            background: "rgba(0,0,0,0.72)",
            backdropFilter: "blur(8px)",
          }}
        >
          <section className="ec-panel ec-glass-1 ec-connect-modal" style={{ width: "min(100%, 440px)", padding: 26, borderRadius: 18 }}>
            
<style jsx global>{`
  .ec-connect-modal {
    color: #e9e9df !important;
  }

  .ec-connect-modal p,
  .ec-connect-modal h2,
  .ec-connect-modal strong {
    color: #e9e9df !important;
  }

  .ec-connect-modal label,
  .ec-connect-modal .ec-eyebrow {
    color: #a9ad9e !important;
  }

  .ec-connect-modal .ec-muted {
    color: #b7baae !important;
  }

  .ec-connect-modal input,
  .ec-connect-modal select {
    color: #f0f0e8 !important;
    -webkit-text-fill-color: #f0f0e8;
    background: #171b18 !important;
    border: 1px solid rgba(190, 220, 140, 0.22);
  }

  .ec-connect-modal input::placeholder {
    color: #858b7e !important;
    -webkit-text-fill-color: #858b7e;
    opacity: 1;
  }

  .ec-connect-modal option {
    color: #f0f0e8 !important;
    background: #171b18 !important;
  }
`}</style>

            <div className="ec-panel-head">
              <div>
                <p className="ec-eyebrow">Memory connections</p>
                <h2 id="connect-title" className="ec-h2">Connect memories</h2>
              </div>
              <button type="button" className="ec-icon-btn" onClick={() => setConnectSource(null)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <p className="ec-muted" style={{ margin: "16px 0" }}>
              Connecting from: <strong>{connectSource.title}</strong>
            </p>
            <label className="ec-eyebrow" htmlFor="connect-target">Select another memory</label>
            <select
              id="connect-target"
              className="ec-input"
              value={connectTargetId}
              onChange={(e) => setConnectTargetId(e.target.value)}
              style={{ marginTop: 8, marginBottom: 18 }}
            >
              <option value="">Choose a memory...</option>
              {memories.filter((memory) => memory.id !== connectSource.id).map((memory) => (
                <option key={memory.id} value={memory.id}>{memory.title}</option>
              ))}
            </select>
            {memories.filter((memory) => memory.id !== connectSource.id).length === 0 && (
  <p style={{ color: "#a9ad9e", fontSize: 12, marginTop: -10, marginBottom: 18 }}>
    Save another memory to create a connection.
  </p>
)}
            <label className="ec-eyebrow" htmlFor="connect-relationship">Relationship</label>
            <input
              id="connect-relationship"
              className="ec-input"
              value={connectRelationship}
              onChange={(e) => setConnectRelationship(e.target.value)}
              placeholder="e.g. Related to, Part of, Inspired by"
              maxLength={80}
              style={{ marginTop: 8, marginBottom: 22 }}
            />
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" className="ec-btn ec-btn-ghost" onClick={() => setConnectSource(null)}>Cancel</button>
              <button
                type="button"
                className="ec-btn ec-btn-primary"
                disabled={!connectTargetId || connecting}
                onClick={() => void handleConnect()}
              >
                {connecting ? "Connecting..." : "Connect memories"} <Link2 size={16} />
              </button>
            </div>
          </section>
        </div>
      ) : null}

      <div className="ec-ambient" aria-hidden="true">
        <span className="ec-blob ec-blob-a" />
        <span className="ec-blob ec-blob-b" />
        <span className="ec-blob ec-blob-c" />
        <span className="ec-grain" />
      </div>

      {sidebarOpen ? (
        <button
          type="button"
          className="ec-scrim"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      {/* Sidebar */}
      <aside className={`ec-sidebar ec-glass-1${sidebarOpen ? " is-open" : ""}`} aria-label="Primary navigation">
        <div className="ec-brand">
          <svg className="ec-logo" viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="3.4" fill="#D8C7A8" />
            <path d="M12.5 20a7.5 7.5 0 0 1 7.5-7.5" fill="none" stroke="#D8C7A8" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M27.5 20a7.5 7.5 0 0 1-7.5 7.5" fill="none" stroke="#D8C7A8" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M7 20a13 13 0 0 1 13-13" fill="none" stroke="#A69A85" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
            <path d="M33 20a13 13 0 0 1-13 13" fill="none" stroke="#A69A85" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
          </svg>
          <div>
            <p className="ec-wordmark">ECHO</p>
            <p className="ec-tagline">Your Second Brain</p>
          </div>
          <button type="button" className="ec-icon-btn ec-only-mobile" onClick={() => setSidebarOpen(false)} aria-label="Close navigation">
            <X size={18} />
          </button>
        </div>

        <nav className="ec-nav-group" aria-label="Workspace">
          <p className="ec-nav-label">Workspace</p>
          {NAV.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`ec-nav${view === id && !(id === "memories" && filter !== "all") ? " is-active" : ""}`}
              aria-current={view === id ? "page" : undefined}
              onClick={() => (id === "memories" ? openCollection("all") : navigate(id))}
            >
              <Icon size={18} strokeWidth={1.6} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <nav className="ec-nav-group" aria-label="Collections">
          <p className="ec-nav-label">Collections</p>
          {KIND_ORDER.map((k) => {
            const { Icon, plural } = KINDS[k];
            return (
              <button
                key={k}
                type="button"
                className={`ec-nav${view === "memories" && filter === k ? " is-active" : ""}`}
                onClick={() => openCollection(k)}
              >
                <Icon size={18} strokeWidth={1.6} />
                <span>{plural}</span>
                <em className="ec-nav-count">{kindCounts[k]}</em>
              </button>
            );
          })}
        </nav>

        <div className="ec-sidebar-note ec-glass-well">
          <Sparkles size={15} strokeWidth={1.6} />
          <p>
            <strong>Private workspace.</strong> Your text memories and files are saved privately to your ECHO account. Ask ECHO to search your memories and bring back the context you need.
          </p>
        </div>
      </aside>

      {/* Main */}
      <div className="ec-main">
        <header className="ec-topbar ec-glass-1">
          <button type="button" className="ec-icon-btn ec-only-mobile" onClick={() => setSidebarOpen(true)} aria-label="Open navigation">
            <Menu size={19} />
          </button>

          <label className="ec-search">
            <Search size={17} strokeWidth={1.6} />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search your memories"
              aria-label="Search memories"
            />
            {query ? (
              <button type="button" className="ec-icon-btn ec-icon-btn-sm" onClick={() => setQuery("")} aria-label="Clear search">
                <X size={14} />
              </button>
            ) : (
              <kbd className="ec-kbd">Ctrl K</kbd>
            )}
          </label>

          <button type="button" className="ec-btn ec-btn-primary ec-btn-sm ec-topbar-cta" onClick={focusCapture}>
            <Plus size={16} />
            <span>New memory</span>
          </button>

          <div className="ec-profile" title={user.email ?? "Account"}>
            <span className="ec-avatar" aria-hidden="true">
              {(user.email?.[0] ?? "U").toUpperCase()}
            </span>
            <span className="ec-profile-text">
              <strong>{user.email?.split("@")[0] ?? "Member"}</strong>
              <small>Personal workspace</small>
            </span>
          </div>

          <button
            type="button"
            className="ec-icon-btn"
            aria-label="Sign out"
            title="Sign out"
            onClick={() => {
              void supabase.auth.signOut();
            }}
          >
            <LogOut size={17} />
          </button>
        </header>

        <main className="ec-content">
          {view === "overview" ? (
           
<section className="ec-hero ec-glass-1 ec-rise" aria-labelledby="hero-title">
  <div className="ec-hero-rings" aria-hidden="true">
    <span />
    <span />
    <span />
  </div>

  <div className="ec-hero-main">
    <p className="ec-eyebrow">
      YOUR PERSONAL MEMORY SPACE
    </p>

    <h1 id="hero-title" className="ec-h1">
      Your memories,
      <br />
      <span>connected.</span>
    </h1>

    <p className="ec-lead">
      Save what matters. Find it when you need it.
      ECHO brings your notes, files and ideas together
      into one searchable memory space.
    </p>

    <button
      type="button"
      className="ec-btn ec-btn-primary"
      onClick={() => navigate("universe")}
    >
      Explore your universe <ArrowUpRight size={16} />
    </button>
  </div>

  <div className="ec-hero-side">
    <div className="ec-hero-stat">
      <strong>{memories.length.toString().padStart(2, "0")}</strong>
      <span>MEMORIES SAVED</span>
    </div>
    <div className="ec-hero-stat">
      <strong>{KIND_ORDER.length.toString().padStart(2, "0")}</strong>
      <span>COLLECTIONS</span>
    </div>
    <div className="ec-hero-status">
      <span className="ec-status-dot" />
      Your private space is active
    </div>
  </div>
</section>

          ) : (
            <header className="ec-pagehead ec-rise">
              <p className="ec-eyebrow">{meta.eyebrow}</p>
              <h1 className="ec-h1 ec-h1-sm">{meta.title}</h1>
              <p className="ec-lead">{meta.sub}</p>
            </header>
          )}

          {/* Overview */}
          {view === "overview" ? (
            <div className="ec-grid">
              <div className="ec-col">
                <section className="ec-panel ec-glass-2 ec-rise" style={delay(80)} aria-labelledby="mini-universe">
                  <header className="ec-panel-head">
                    <div>
                      <p className="ec-eyebrow">Memory Universe</p>
                      <h2 id="mini-universe" className="ec-h2">A map of what you know</h2>
                    </div>
                    <button type="button" className="ec-btn ec-btn-ghost ec-btn-sm" onClick={() => navigate("universe")}>
                      Open <ArrowUpRight size={15} />
                    </button>
                  </header>
                  <div className="ec-universe-frame ec-glass-well ec-universe-frame-sm">
                    {ready ? (
                      <MemoryUniverse memories={memories} connections={connections} selectedId={selectedId} onSelect={(id) => selectNode(id, true)} compact />
                    ) : (
                      <div className="ec-skel ec-skel-fill" aria-busy="true" />
                    )}
                  </div>
                </section>

                <section className="ec-rise" style={delay(120)} aria-labelledby="collections-title">
                  <header className="ec-section-head">
                    <h2 id="collections-title" className="ec-h2">Collections</h2>
                  </header>
                  <div className="ec-collections">
                    {KIND_ORDER.map((k, i) => {
                      const { Icon, plural, blurb } = KINDS[k];
                      return (
                        <button
                          key={k}
                          type="button"
                          className="ec-collection ec-glass-2 ec-rise"
                          style={delay(160 + i * 50)}
                          onClick={() => openCollection(k)}
                        >
                          <span className="ec-card-icon">
                            <Icon size={19} strokeWidth={1.5} />
                          </span>
                          <strong>{plural}</strong>
                          <small>{blurb}</small>
                          <span className="ec-collection-count">{kindCounts[k]}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="ec-rise" style={delay(200)} aria-labelledby="recent-title">
                  <header className="ec-section-head">
                    <h2 id="recent-title" className="ec-h2">Recent memories</h2>
                    <button type="button" className="ec-link" onClick={() => openCollection("all")}>
                      View all
                    </button>
                  </header>
                  {!ready ? <SkeletonGrid count={4} /> : renderMemoryGrid(memories.slice(0, 4))}
                </section>
              </div>

              <aside className="ec-col">
                <CapturePanel textRef={captureRef} onSave={handleSave} onFiles={handleFiles} />
                <StoragePanel memories={memories} />
              </aside>
            </div>
          ) : null}

          {/* Universe */}
          {view === "universe" ? (
            <div className="ec-universe-layout">
              <section className="ec-glass-2 ec-universe-frame ec-rise" aria-label="Memory Universe">
                {ready ? (
                  <MemoryUniverse memories={memories} connections={connections} selectedId={selectedId} onSelect={(id) => setSelectedId(id)} />
                ) : (
                  <div className="ec-skel ec-skel-fill" aria-busy="true" />
                )}
              </section>
              <NodeDetails nodeId={selectedId} memories={memories} connections={connections} onOpen={openNode} />
            </div>
          ) : null}

          {/* Ask ECHO */}
          {view === "ask" ? (
            <section
              className="ec-glass-2 ec-rise"
              style={{
                padding: "28px",
                borderRadius: "20px",
                maxWidth: "900px",
                margin: "0 auto",
                width: "100%",
              }}
            >
              <div style={{ marginBottom: "28px" }}>
                <MessageCircle size={28} />
                <h2 style={{ fontSize: "24px", marginTop: "14px" }}>
                  Ask your memories.
                </h2>
                <p style={{ opacity: 0.65, marginTop: "8px" }}>
                  Your personal AI memory assistant, powered by Gemini.
                </p>
              </div>

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleAskEcho();
                }}
              >
                <textarea
                  value={askQuestion}
                  onChange={(event) => setAskQuestion(event.target.value)}
                  placeholder="What do you remember about..."
                  rows={3}
                  maxLength={4000}
                  disabled={askLoading}
                  style={{
                    width: "100%",
                    padding: "16px",
                    borderRadius: "14px",
                    resize: "vertical",
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.15)",
                    color: "inherit",
                    font: "inherit",
                    outline: "none",
                  }}
                />

                <div style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  marginTop: "12px",
                }}>
                  <button
                    type="submit"
                    className="ec-btn ec-btn-primary"
                    disabled={askLoading || !askQuestion.trim()}
                  >
                    {askLoading ? "Thinking..." : "Ask ECHO"}
                    <MessageCircle size={16} />
                  </button>
                </div>
              </form>

              {askHistory.length > 1 && (
                <div style={{ marginTop: "30px" }}>
                  {askHistory.slice(0, -1).map((item, index) => (
                    <div key={index} style={{ marginBottom: "22px" }}>
                      <p style={{ fontWeight: 600 }}>{item.question}</p>
                      <p style={{ opacity: 0.75, marginTop: "8px", whiteSpace: "pre-wrap" }}>
                        {item.answer}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {askAnswer && askHistory.length > 0 && (
                <div
                  className="ec-glass-2"
                  style={{
                    marginTop: "24px",
                    padding: "20px",
                    borderRadius: "14px",
                  }}
                >
                  <p style={{ fontSize: "12px", opacity: 0.6, marginBottom: "12px" }}>
                    ECHO RESPONSE
                  </p>
                  <p style={{ fontWeight: 600, marginBottom: "10px" }}>
                    {askHistory[askHistory.length - 1].question}
                  </p>
                  <p style={{ lineHeight: 1.7, whiteSpace: "pre-wrap" }}>
                    {askAnswer}
                  </p>
                  {askSources.length > 0 && (
  <div style={{ marginTop: "22px" }}>
    <p style={{ fontSize: "12px", opacity: 0.6, marginBottom: "12px" }}>
      SOURCES USED ({askSources.length})
    </p>

    {askSources.map((source, index) => (
      <div
        key={source.id ?? index}
        className="ec-glass-2"
        style={{
          padding: "14px",
          borderRadius: "12px",
          marginBottom: "10px",
        }}
      >
        <p style={{ fontWeight: 600 }}>
          {source.title || "Untitled memory"}
        </p>
        <p style={{ fontSize: "12px", opacity: 0.65, marginTop: "5px" }}>
         {source.memory_type}
        </p>
      </div>
    ))}
  </div>
)}
                </div>
              )}
            </section>
          ) : null}


          {/* All memories */}
          {view === "memories" ? (
            <>
              <div className="ec-filters ec-rise" role="toolbar" aria-label="Filter by collection">
                <button type="button" className={`ec-pill${filter === "all" ? " is-active" : ""}`} onClick={() => setFilter("all")}>
                  All <em>{memories.length}</em>
                </button>
                {KIND_ORDER.map((k) => {
                  const { Icon, plural } = KINDS[k];
                  return (
                    <button key={k} type="button" className={`ec-pill${filter === k ? " is-active" : ""}`} onClick={() => setFilter(k)}>
                      <Icon size={14} strokeWidth={1.7} />
                      {plural} <em>{kindCounts[k]}</em>
                    </button>
                  );
                })}
              </div>

              <p className="ec-results" aria-live="polite">
                {ready ? `${filtered.length} ${filtered.length === 1 ? "memory" : "memories"} shown` : "Loading your memories…"}
                {query ? ` for “${query}”` : ""}
              </p>

              {!ready ? (
                <SkeletonGrid count={6} />
              ) : filtered.length === 0 ? (
                <div className="ec-empty ec-glass-2 ec-rise">
                  <span className="ec-empty-icon"><Inbox size={24} strokeWidth={1.4} /></span>
                  <h3>Nothing matches yet</h3>
                  <p>Try a different word, switch collection, or capture a new memory.</p>
                  <div className="ec-empty-actions">
                    <button
                      type="button"
                      className="ec-btn ec-btn-ghost ec-btn-sm"
                      onClick={() => {
                        setQuery("");
                        setFilter("all");
                      }}
                    >
                      Clear search and filters
                    </button>
                    <button type="button" className="ec-btn ec-btn-primary ec-btn-sm" onClick={focusCapture}>
                      <Plus size={15} /> New memory
                    </button>
                  </div>
                </div>
              ) : (
                renderMemoryGrid(filtered)
              )}
            </>
          ) : null}

          <footer className="ec-footer">
            ECHO · private memory workspace
          </footer>
        </main>
      </div>

      <div className="ec-toast-wrap" aria-live="polite" role="status">
        {toast ? (
          <div
            key={toast.id}
            className="ec-toast ec-glass-1"
            style={{
              minWidth: "320px",
              maxWidth: "min(90vw, 520px)",
              padding: "20px 26px",
              display: "flex",
              alignItems: "center",
              gap: "14px",
              borderRadius: "16px",
              fontSize: "17px",
              fontWeight: 750,
              lineHeight: 1.5,
              boxShadow: "0 16px 48px rgba(0, 0, 0, 0.38)",
            }}
          >
            <Check size={21} strokeWidth={2.8} />
            <span style={{ fontWeight: 750 }}>{toast.msg}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
