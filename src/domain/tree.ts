import type { BuildNodeRow } from "../db/types";

export interface TreeNode {
  row: BuildNodeRow;
  children: TreeNode[];
  /** Specs marked "to verify" in this node and all nodes below it. */
  toVerifyTotal: number;
}

export class TreeError extends Error {
  override name = "TreeError";
}

function bySortOrder(a: TreeNode, b: TreeNode): number {
  return a.row.sort_order - b.row.sort_order || a.row.slot_key.localeCompare(b.row.slot_key);
}

/**
 * Turns the flat rows of one build into a sorted tree.
 * Throws TreeError on duplicate ids, unknown parents or cycles, because a broken
 * tree would silently hide parts in the UI.
 */
export function buildTree(rows: readonly BuildNodeRow[]): TreeNode[] {
  const nodes = new Map<string, TreeNode>();
  for (const row of rows) {
    if (nodes.has(row.id)) throw new TreeError(`Duplicate node id: ${row.id}`);
    nodes.set(row.id, { row, children: [], toVerifyTotal: 0 });
  }

  const roots: TreeNode[] = [];
  for (const node of nodes.values()) {
    const parentId = node.row.parent_id;
    if (parentId === null) {
      roots.push(node);
      continue;
    }
    const parent = nodes.get(parentId);
    if (!parent) throw new TreeError(`Node ${node.row.id} has unknown parent ${parentId}`);
    parent.children.push(node);
  }

  // Every node must be reachable from a root; anything left over is part of a cycle.
  const visited = new Set<string>();
  const finish = (node: TreeNode): number => {
    visited.add(node.row.id);
    node.children.sort(bySortOrder);
    let total = node.row.to_verify_count;
    for (const child of node.children) total += finish(child);
    node.toVerifyTotal = total;
    return total;
  };
  roots.sort(bySortOrder);
  for (const root of roots) finish(root);
  if (visited.size !== nodes.size) {
    const stuck = [...nodes.keys()].filter((id) => !visited.has(id));
    throw new TreeError(`Cycle in build tree involving: ${stuck.join(", ")}`);
  }
  return roots;
}

/** Ids of a node and all its ancestors, root first. Empty if the id is unknown. */
export function pathTo(roots: readonly TreeNode[], id: string): string[] {
  for (const root of roots) {
    if (root.row.id === id) return [id];
    const sub = pathTo(root.children, id);
    if (sub.length > 0) return [root.row.id, ...sub];
  }
  return [];
}

/** Case-insensitive filter that keeps matching nodes and their ancestors. */
export function filterTree(
  roots: readonly TreeNode[],
  query: string,
  label: (node: TreeNode) => string,
): TreeNode[] {
  const q = query.trim().toLowerCase();
  if (q === "") return [...roots];
  const result: TreeNode[] = [];
  for (const node of roots) {
    const children = filterTree(node.children, q, label);
    const hit =
      label(node).toLowerCase().includes(q) ||
      (node.row.part_name?.toLowerCase().includes(q) ?? false);
    if (hit || children.length > 0)
      result.push({ ...node, children: hit ? node.children : children });
  }
  return result;
}
