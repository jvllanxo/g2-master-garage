import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { filterTree, type TreeNode } from "../domain/tree";
import { currentLocale, nodeLabel } from "../i18n";
import { useAppStore } from "../store/appStore";

interface Props {
  roots: readonly TreeNode[];
}

export function PartsTree({ roots }: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());

  const visible = useMemo(
    () => filterTree(roots, query, (n) => nodeLabel(n.row, locale)),
    [roots, query, locale],
  );
  const searching = query.trim() !== "";

  const toggle = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <aside className="flex w-80 shrink-0 flex-col border-r border-zinc-800 bg-zinc-900/60">
      <div className="border-b border-zinc-800 p-3">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
          {t("tree.title")}
        </h2>
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
          }}
          placeholder={t("tree.search")}
          className="w-full rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-sm placeholder:text-zinc-500"
        />
      </div>
      <div className="flex-1 overflow-y-auto py-1" role="tree">
        {visible.length === 0 ? (
          <p className="p-3 text-sm text-zinc-500">{t("tree.empty")}</p>
        ) : (
          visible.map((node) => (
            <TreeItem
              key={node.row.id}
              node={node}
              depth={0}
              collapsed={searching ? new Set() : collapsed}
              onToggle={toggle}
            />
          ))
        )}
      </div>
    </aside>
  );
}

interface ItemProps {
  node: TreeNode;
  depth: number;
  collapsed: ReadonlySet<string>;
  onToggle: (id: string) => void;
}

function TreeItem({ node, depth, collapsed, onToggle }: ItemProps) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const selectedNodeId = useAppStore((s) => s.selectedNodeId);
  const selectNode = useAppStore((s) => s.selectNode);
  const { row, children } = node;
  const isOpen = !collapsed.has(row.id);
  const hasChildren = children.length > 0;
  const selected = selectedNodeId === row.id;

  return (
    <div role="treeitem" aria-expanded={hasChildren ? isOpen : undefined} aria-selected={selected}>
      <div
        className={`flex cursor-pointer items-center gap-1 py-1 pr-2 text-sm ${selected ? "bg-sky-900/60 text-white" : "hover:bg-zinc-800"}`}
        style={{ paddingLeft: `${String(depth * 14 + 6)}px` }}
        onClick={() => {
          selectNode(row.id);
        }}
      >
        <button
          type="button"
          className={`w-4 text-zinc-500 ${hasChildren ? "" : "invisible"}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggle(row.id);
          }}
          aria-label={isOpen ? "collapse" : "expand"}
        >
          {isOpen ? "▾" : "▸"}
        </button>
        <span className={row.kind === "system" ? "font-medium" : ""}>{nodeLabel(row, locale)}</span>
        {row.status && row.status !== "stock" && (
          <span className="rounded bg-sky-900 px-1 text-[10px] text-sky-200">
            {t(`status.${row.status}`)}
          </span>
        )}
        {node.toVerifyTotal > 0 && (
          <span
            className="ml-auto rounded-full bg-amber-900/70 px-1.5 text-[10px] text-amber-200"
            title={t("verify.to_verify")}
          >
            {node.toVerifyTotal}
          </span>
        )}
      </div>
      {hasChildren &&
        isOpen &&
        children.map((child) => (
          <TreeItem
            key={child.row.id}
            node={child}
            depth={depth + 1}
            collapsed={collapsed}
            onToggle={onToggle}
          />
        ))}
    </div>
  );
}
