export interface GraphNode {
  name: string;
  type: string;
  isTracked: boolean;
}

export interface GraphEdge {
  id: string;
  fromName: string;
  toName: string;
  relation: string;
}

interface CardRow {
  name: string;
  type: string | null;
  relatedData: string | null;
}

interface RelationRow {
  fromName: string;
  toName: string;
  relation: string;
}

const DEFAULT_MAX_SATELLITES = 60;

/**
 * Cross-entity relationship graph, capped so a growing keyword list can't
 * make GET /api/entities/graph return an unbounded (and increasingly
 * unreadable) force-directed layout. Tracked cards are always kept in full —
 * they're a small, user-curated set. The uncapped growth risk is in the
 * satellite nodes each card's AI-generated relatedData pulls in; those are
 * ranked by how many distinct tracked cards reference them (a rough
 * "how central is this to what I actually track" signal) and truncated to
 * maxSatellites.
 */
export function buildEntityGraph(
  cards: CardRow[],
  relations: RelationRow[],
  maxSatellites: number = DEFAULT_MAX_SATELLITES,
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const trackedNames = new Set(cards.map((c) => c.name));

  const satelliteRefCount = new Map<string, number>();
  for (const card of cards) {
    if (!card.relatedData) continue;
    let data: { relatedCompanies?: string[]; relatedModels?: string[] };
    try {
      data = JSON.parse(card.relatedData);
    } catch {
      continue;
    }
    const candidates = [...(data.relatedCompanies ?? []), ...(data.relatedModels ?? [])].slice(0, 3);
    const seenForThisCard = new Set<string>();
    for (const name of candidates) {
      if (trackedNames.has(name) || seenForThisCard.has(name)) continue;
      seenForThisCard.add(name);
      satelliteRefCount.set(name, (satelliteRefCount.get(name) ?? 0) + 1);
    }
  }

  const keptSatellites = [...satelliteRefCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxSatellites)
    .map(([name]) => name);

  const nodeNames = new Set([...trackedNames, ...keptSatellites]);

  const nodes: GraphNode[] = [
    ...cards.map((c) => ({ name: c.name, type: c.type ?? 'technology', isTracked: true })),
    ...keptSatellites.map((name) => ({ name, type: 'satellite', isTracked: false })),
  ];

  const edges: GraphEdge[] = relations
    .filter((r) => nodeNames.has(r.fromName) && nodeNames.has(r.toName))
    .map((r) => ({ id: `${r.fromName}-${r.toName}`, fromName: r.fromName, toName: r.toName, relation: r.relation }));

  return { nodes, edges };
}
