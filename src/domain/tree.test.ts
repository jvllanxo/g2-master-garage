import { describe, expect, it } from "vitest";
import type { BuildNodeRow } from "../db/types";
import { buildTree, filterTree, pathTo, TreeError } from "./tree";

function row(id: string, parent: string | null, sort = 0, toVerify = 0): BuildNodeRow {
  return {
    id,
    parent_id: parent,
    slot_key: id,
    kind: parent === null ? "system" : "part",
    name: id,
    part_id: null,
    status: null,
    quantity: 1,
    sort_order: sort,
    part_name: null,
    category_key: null,
    spec_count: toVerify,
    to_verify_count: toVerify,
  };
}

describe("buildTree", () => {
  it("nests children under parents and sorts by sort_order", () => {
    const tree = buildTree([
      row("b", null, 2),
      row("a", null, 1),
      row("a2", "a", 2),
      row("a1", "a", 1),
    ]);
    expect(tree.map((n) => n.row.id)).toEqual(["a", "b"]);
    expect(tree[0]?.children.map((n) => n.row.id)).toEqual(["a1", "a2"]);
  });

  it("sums to-verify counts up the tree", () => {
    const tree = buildTree([row("a", null, 0, 1), row("a1", "a", 0, 2), row("a11", "a1", 0, 3)]);
    expect(tree[0]?.toVerifyTotal).toBe(6);
    expect(tree[0]?.children[0]?.toVerifyTotal).toBe(5);
  });

  it("rejects unknown parents", () => {
    expect(() => buildTree([row("a", "missing")])).toThrow(TreeError);
  });

  it("rejects duplicate ids", () => {
    expect(() => buildTree([row("a", null), row("a", null)])).toThrow(/Duplicate/);
  });

  it("rejects cycles", () => {
    expect(() => buildTree([row("root", null), row("x", "y"), row("y", "x")])).toThrow(/Cycle/);
  });

  it("returns an empty list for no rows", () => {
    expect(buildTree([])).toEqual([]);
  });
});

describe("pathTo", () => {
  const tree = buildTree([row("a", null), row("a1", "a"), row("a11", "a1"), row("b", null)]);
  it("returns the ancestor chain", () => {
    expect(pathTo(tree, "a11")).toEqual(["a", "a1", "a11"]);
  });
  it("returns [] for unknown ids", () => {
    expect(pathTo(tree, "zzz")).toEqual([]);
  });
});

describe("filterTree", () => {
  const tree = buildTree([
    row("motor", null),
    row("hall", "motor"),
    row("brakes", null),
    row("pads", "brakes"),
  ]);
  const label = (n: { row: BuildNodeRow }) => n.row.name;

  it("keeps matches and their ancestors", () => {
    const result = filterTree(tree, "HALL", label);
    expect(result.map((n) => n.row.id)).toEqual(["motor"]);
    expect(result[0]?.children.map((n) => n.row.id)).toEqual(["hall"]);
  });

  it("keeps all children of a matching node", () => {
    const result = filterTree(tree, "brakes", label);
    expect(result[0]?.children.map((n) => n.row.id)).toEqual(["pads"]);
  });

  it("returns everything for an empty query", () => {
    expect(filterTree(tree, "  ", label)).toHaveLength(2);
  });
});
