// LAYERA navigation-engine: optimal Dijkstra routing over the walkable graph.
// Accessibility constraints are hard filters: step-free routes never traverse
// stairs/escalators/restricted edges. Unverified edges are excluded from
// step-free mode (only VERIFIED accessible connections are promised).

import type { RoutingNode, RoutingEdge, RouteResult, RouteStep } from "@layera/shared-types";

export interface RouteOptions {
  mode: "FASTEST" | "SHORTEST" | "STEP_FREE" | "WHEELCHAIR" | "AVOID_STAIRS" | "AVOID_ESCALATORS" | "PREFER_ELEVATORS" | "MIN_TRANSFERS";
  walkingSpeedMps?: number; // default 1.2
}

export interface Graph {
  nodes: Map<string, RoutingNode>;
  adj: Map<string, { to: string; edge: RoutingEdge }[]>;
}

export function buildGraph(nodes: RoutingNode[], edges: RoutingEdge[]): Graph {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const adj = new Map<string, { to: string; edge: RoutingEdge }[]>();
  for (const n of nodes) adj.set(n.id, []);
  for (const e of edges) {
    if (!nodeMap.has(e.from) || !nodeMap.has(e.to)) continue;
    adj.get(e.from)!.push({ to: e.to, edge: e });
    if (e.bidirectional) adj.get(e.to)!.push({ to: e.from, edge: e });
  }
  return { nodes: nodeMap, adj };
}

function edgeAllowed(e: RoutingEdge, mode: RouteOptions["mode"]): boolean {
  if (e.restricted) return false;
  switch (mode) {
    case "STEP_FREE":
    case "WHEELCHAIR":
      // Only verified step-free edges.
      return e.stepFree && e.verified && !e.hasStairs && !e.hasEscalator;
    case "AVOID_STAIRS":
      return !e.hasStairs;
    case "AVOID_ESCALATORS":
      return !e.hasEscalator;
    default:
      return true;
  }
}

function edgeCost(e: RoutingEdge, mode: RouteOptions["mode"], speed: number): number {
  const time = e.durationS || e.distanceM / speed;
  switch (mode) {
    case "FASTEST": return e.durationS;
    case "SHORTEST": return e.distanceM;
    case "PREFER_ELEVATORS": return time + (e.hasElevator ? 0 : 15) + (e.hasStairs ? 30 : 0);
    case "MIN_TRANSFERS": return time + (e.hasElevator || e.hasEscalator || e.hasStairs ? 20 : 0);
    default: return time;
  }
}

export function findRoute(graph: Graph, fromId: string, toId: string, opts: RouteOptions): RouteResult | null {
  const speed = opts.walkingSpeedMps ?? 1.2;
  if (!graph.nodes.has(fromId) || !graph.nodes.has(toId)) return null;
  if (fromId === toId) {
    return { nodes: [fromId], edges: [], steps: [{ nodeId: fromId, levelId: graph.nodes.get(fromId)!.levelId, instruction: "You are at the destination.", distanceM: 0, kind: "ARRIVE" }], distanceM: 0, durationS: 0, levelChanges: 0, stepFree: true, verified: true };
  }
  const open = new Map<string, number>();
  const gScore = new Map<string, number>();
  const cameFrom = new Map<string, { prev: string; edge: RoutingEdge }>();
  const closed = new Set<string>();
  gScore.set(fromId, 0);
  // Floor coordinates can have independent local origins and vertical connectors can be
  // shorter than the horizontal XY separation. Until the graph declares one aligned 3D
  // metric CRS, an XY heuristic can overestimate and make A* return a non-shortest route.
  // Use Dijkstra (zero heuristic) to preserve optimality for every supported cost mode.
  const estimate = (_node: RoutingNode) => 0;
  open.set(fromId, estimate(graph.nodes.get(fromId)!));
  while (open.size > 0) {
    // pick min f
    let cur: string | null = null, best = Infinity;
    for (const [id, f] of open) if (f < best) { best = f; cur = id; }
    if (cur === null) break;
    if (cur === toId) break;
    open.delete(cur);
    closed.add(cur);
    for (const { to, edge } of graph.adj.get(cur) ?? []) {
      if (closed.has(to)) continue;
      if (!edgeAllowed(edge, opts.mode)) continue;
      const tentative = (gScore.get(cur) ?? Infinity) + edgeCost(edge, opts.mode, speed);
      if (tentative < (gScore.get(to) ?? Infinity)) {
        cameFrom.set(to, { prev: cur, edge });
        gScore.set(to, tentative);
        open.set(to, tentative + estimate(graph.nodes.get(to)!));
      }
    }
  }
  if (!cameFrom.has(toId) && fromId !== toId) return null;
  // reconstruct
  const nodeIds: string[] = [toId];
  const edgeIds: string[] = [];
  let cur = toId;
  while (cur !== fromId) {
    const rec = cameFrom.get(cur);
    if (!rec) return null;
    edgeIds.unshift(rec.edge.id);
    cur = rec.prev;
    nodeIds.unshift(cur);
  }
  let distanceM = 0, durationS = 0, levelChanges = 0, stepFree = true, verified = true;
  const steps: RouteStep[] = [];
  for (let i = 0; i < nodeIds.length; i++) {
    const node = graph.nodes.get(nodeIds[i])!;
    if (i > 0) {
      const rec = cameFrom.get(nodeIds[i])!;
      distanceM += rec.edge.distanceM;
      durationS += rec.edge.durationS || rec.edge.distanceM / speed;
      if (!rec.edge.stepFree) stepFree = false;
      if (!rec.edge.verified) verified = false;
      const prevNode = graph.nodes.get(nodeIds[i - 1])!;
      if (prevNode.levelId !== node.levelId) levelChanges++;
    }
    steps.push({
      nodeId: node.id,
      levelId: node.levelId,
      instruction: describeStep(node, i, nodeIds.length),
      distanceM: i === 0 ? 0 : cameFrom.get(nodeIds[i])!.edge.distanceM,
      kind: node.kind,
    });
  }
  return { nodes: nodeIds, edges: edgeIds, steps, distanceM: Math.round(distanceM), durationS: Math.round(durationS), levelChanges, stepFree: stepFree && verified, verified };
}

function describeStep(node: RoutingNode, i: number, total: number): string {
  if (i === 0) return `Start at ${node.label}`;
  if (i === total - 1) return `Arrive at ${node.label}`;
  if (node.kind === "ELEVATOR") return `Take the elevator at ${node.label}`;
  if (node.kind === "ESCALATOR") return `Take the escalator at ${node.label}`;
  if (node.kind === "STAIRS") return `Take the stairs at ${node.label}`;
  if (node.kind === "GATE") return `Pass the ticket gate at ${node.label}`;
  return `Continue toward ${node.label}`;
}

/** Find up to k alternative routes by penalising used edges (simple k-shortest heuristic). */
export function findAlternatives(graph: Graph, fromId: string, toId: string, opts: RouteOptions, k = 2): RouteResult[] {
  const primary = findRoute(graph, fromId, toId, opts);
  if (!primary) return [];
  const results: RouteResult[] = [primary];
  // Remove each primary edge in turn and re-route to get diverse alternatives.
  const edges = graph.adj;
  for (const edgeId of primary.edges.slice(0, 3)) {
    if (results.length >= k + 1) break;
    const altAdj = new Map<string, { to: string; edge: RoutingEdge }[]>();
    for (const [id, list] of edges) altAdj.set(id, list.filter((x) => x.edge.id !== edgeId));
    const altGraph: Graph = { nodes: graph.nodes, adj: altAdj };
    const alt = findRoute(altGraph, fromId, toId, opts);
    if (alt && !results.some((r) => r.edges.join(",") === alt.edges.join(","))) results.push(alt);
  }
  return results;
}
