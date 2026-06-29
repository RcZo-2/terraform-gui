'use client';

import React, { useCallback, useEffect, useState } from 'react';
import ReactFlow, {
  Node,
  Edge,
  useNodesState,
  useEdgesState,
  Controls,
  Background,
  MiniMap,
  ReactFlowProvider,
  Position,
  NodeMouseHandler,
  Panel,
  useReactFlow,
} from 'reactflow';
import 'reactflow/dist/style.css';
import dagre from 'dagre';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import CustomNode from './CustomNode';
import GroupNode from './GroupNode';
import { DotNodeKind } from '@/lib/parseDot';

const nodeTypes = {
  custom: CustomNode,
  group: GroupNode,
};

interface DiagramProps {
  initialNodes: Node[];
  initialEdges: Edge[];
  onNodeClick: (node: Node) => void;
}

// ── Layout ────────────────────────────────────────────────────────────────────

const getLayoutedElements = (nodes: Node[], edges: Edge[]) => {
  const dagreGraph = new dagre.graphlib.Graph({ compound: true });
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({ rankdir: 'LR', nodesep: 40, ranksep: 160 });

  nodes.forEach((node) => {
    if (node.type === 'group') {
      dagreGraph.setNode(node.id, { label: node.data.label });
    } else {
      dagreGraph.setNode(node.id, { width: 260, height: 72 });
    }
  });

  nodes.forEach((node) => {
    if (node.parentNode) {
      dagreGraph.setParent(node.id, node.parentNode);
    }
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  const layoutedNodes = nodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    if (!nodeWithPosition) return node;

    const newNode = {
      ...node,
      targetPosition: Position.Left,
      sourcePosition: Position.Right,
      position: {
        x: nodeWithPosition.x - (node.type === 'group' ? nodeWithPosition.width! / 2 : 130),
        y: nodeWithPosition.y - (node.type === 'group' ? nodeWithPosition.height! / 2 : 36),
      },
      style: node.type === 'group'
        ? { ...node.style, width: nodeWithPosition.width, height: nodeWithPosition.height }
        : node.style,
    };

    if (newNode.parentNode) {
      const parentPos = dagreGraph.node(newNode.parentNode);
      if (parentPos) {
        newNode.position.x -= parentPos.x - parentPos.width! / 2;
        newNode.position.y -= parentPos.y - parentPos.height! / 2;
      }
    }

    return newNode;
  });

  return { nodes: layoutedNodes, edges };
};

// ── Kinds to filter ───────────────────────────────────────────────────────────

type KindFilter = DotNodeKind | 'all';

interface FilterOption {
  kind: DotNodeKind;
  label: string;
  color: string;
}

const FILTER_OPTIONS: FilterOption[] = [
  { kind: 'variable', label: 'Variables', color: 'bg-indigo-500' },
  { kind: 'provider', label: 'Providers', color: 'bg-teal-500' },
  { kind: 'output', label: 'Outputs', color: 'bg-yellow-500' },
  { kind: 'local', label: 'Locals', color: 'bg-gray-500' },
  { kind: 'meta', label: 'Meta nodes', color: 'bg-pink-500' },
];

const ACTION_OPTIONS = [
  { id: 'create',  label: 'Create',  color: 'bg-emerald-500', dot: '#10b981' },
  { id: 'update',  label: 'Update',  color: 'bg-amber-500',   dot: '#f59e0b' },
  { id: 'delete',  label: 'Delete',  color: 'bg-red-500',     dot: '#ef4444' },
  { id: 'replace', label: 'Replace', color: 'bg-orange-500',  dot: '#f97316' },
  { id: 'read',    label: 'Read',    color: 'bg-sky-500',     dot: '#38bdf8' },
  { id: 'no-op',   label: 'No-op',   color: 'bg-gray-600',    dot: '#6b7280' },
];

// ── Inner flow ────────────────────────────────────────────────────────────────

const LayoutFlow = ({ initialNodes, initialEdges, onNodeClick }: DiagramProps) => {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const { setCenter, getNode } = useReactFlow();
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<Node[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [hiddenKinds, setHiddenKinds] = useState<Set<DotNodeKind>>(
    new Set(['variable', 'provider', 'output', 'local', 'meta']),
  );
  // Default: "changes only" mode ON — hide no-op resources
  const [hiddenActions, setHiddenActions] = useState<Set<string>>(new Set(['no-op']));

  // Apply layout + filter when props or filters change
  useEffect(() => {
    // Filter out hidden kinds (and their group parents if needed)
    const visibleNodes = initialNodes.filter((n) => {
      const kind: DotNodeKind = n.data?.kind ?? 'resource';
      const action = n.data?.action;

      if (hiddenKinds.has(kind)) return false;
      // For resource/data nodes: apply action filter
      if (kind === 'resource' || kind === 'data') {
        const act: string = action ?? 'no-op';
        if (hiddenActions.has(act)) return false;
      }

      // If it's a group node, check if it has at least one visible child
      if (n.type === 'group') {
        const hasVisibleChild = initialNodes.some((child) => {
          if (child.parentNode !== n.id) return false;
          const childKind: DotNodeKind = child.data?.kind ?? 'resource';
          if (hiddenKinds.has(childKind)) return false;
          if (childKind === 'resource' || childKind === 'data') {
            const childAct: string = child.data?.action ?? 'no-op';
            if (hiddenActions.has(childAct)) return false;
          }
          return true;
        });
        return hasVisibleChild;
      }
      return true;
    });

    const visibleIds = new Set(visibleNodes.map((n) => n.id));

    // ReactFlow requires every parentNode reference to exist in the nodes array.
    // If a group was filtered out but a child survived, strip the parentNode so
    // the child renders as a standalone node instead of crashing.
    const safeVisibleNodes = visibleNodes.map((n) => {
      if (n.parentNode && !visibleIds.has(n.parentNode)) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { parentNode: _removed, ...rest } = n;
        return rest as Node;
      }
      return n;
    });

    const visibleEdges = initialEdges.filter(
      (e) => visibleIds.has(e.source) && visibleIds.has(e.target),
    );

    const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(
      safeVisibleNodes,
      visibleEdges,
    );
    setNodes(layoutedNodes);
    setEdges(layoutedEdges);
  }, [initialNodes, initialEdges, hiddenKinds, hiddenActions, setNodes, setEdges]);

  const toggleKind = (kind: DotNodeKind) => {
    setHiddenKinds((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });
  };

  const toggleAction = (action: string) => {
    setHiddenActions((prev) => {
      const next = new Set(prev);
      if (next.has(action)) next.delete(action);
      else next.add(action);
      return next;
    });
  };

  // "Changes only" quick toggle: hides no-op, shows everything else
  const changesOnlyActive = hiddenActions.has('no-op') &&
    !hiddenActions.has('create') && !hiddenActions.has('update') &&
    !hiddenActions.has('delete') && !hiddenActions.has('replace') && !hiddenActions.has('read');

  const toggleChangesOnly = () => {
    if (changesOnlyActive) {
      // show all including no-op
      setHiddenActions(new Set());
    } else {
      // hide only no-op
      setHiddenActions(new Set(['no-op']));
    }
  };

  // ── Highlight logic ─────────────────────────────────────────────────────────
  const highlightNodeAndConnections = useCallback(
    (nodeId: string | null) => {
      setEdges((eds) => {
        let connectedNodeIds = new Set<string>();
        if (nodeId) {
          const connectedEdges = eds.filter(
            (e) => e.source === nodeId || e.target === nodeId,
          );
          connectedNodeIds = new Set(connectedEdges.flatMap((e) => [e.source, e.target]));
          connectedNodeIds.add(nodeId);
        }

        setNodes((nds) =>
          nds.map((n) => {
            if (!nodeId)
              return { ...n, data: { ...n.data, isHighlighted: false, isDimmed: false } };
            return {
              ...n,
              data: {
                ...n.data,
                isHighlighted: connectedNodeIds.has(n.id),
                isDimmed: !connectedNodeIds.has(n.id),
              },
            };
          }),
        );

        return eds.map((e) => {
          if (!nodeId)
            return {
              ...e,
              style: { ...e.style, opacity: 1, strokeWidth: 1, stroke: '#4b5563' },
              animated: true,
              zIndex: 0,
            };
          const isConnected = e.source === nodeId || e.target === nodeId;
          return {
            ...e,
            style: {
              ...e.style,
              opacity: isConnected ? 1 : 0.15,
              strokeWidth: isConnected ? 2.5 : 1,
              stroke: isConnected ? '#60a5fa' : '#374151',
            },
            animated: isConnected,
            zIndex: isConnected ? 10 : 0,
          };
        });
      });
    },
    [setNodes, setEdges],
  );

  const onNodeClickCallback: NodeMouseHandler = useCallback(
    (_, node) => {
      onNodeClick(node);
      highlightNodeAndConnections(node.id);
    },
    [onNodeClick, highlightNodeAndConnections],
  );

  const onPaneClick = useCallback(() => {
    highlightNodeAndConnections(null);
  }, [highlightNodeAndConnections]);

  // ── Search ──────────────────────────────────────────────────────────────────
  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const term = e.target.value;
    setSearchTerm(term);
    if (term.trim() === '') {
      setSearchResults([]);
      return;
    }
    const lowerTerm = term.toLowerCase();
    const results = nodes.filter((n) => {
      const d = n.data;
      if (!d || n.type === 'group') return false;
      const matchLabel =
        d.label && typeof d.label === 'string' && d.label.toLowerCase().includes(lowerTerm);
      const matchType =
        d.resourceType &&
        typeof d.resourceType === 'string' &&
        d.resourceType.toLowerCase().includes(lowerTerm);
      const matchModule =
        d.moduleName &&
        typeof d.moduleName === 'string' && d.moduleName.toLowerCase().includes(lowerTerm);
      const matchAddress =
        d.address &&
        typeof d.address === 'string' &&
        d.address.toLowerCase().includes(lowerTerm);
      return matchLabel || matchType || matchModule || matchAddress;
    });
    setSearchResults(results.slice(0, 12));
  };

  const handleSelectSearchResult = (node: Node) => {
    setSearchTerm('');
    setSearchResults([]);
    const flowNode = getNode(node.id);
    if (flowNode) {
      const x = flowNode.positionAbsolute?.x ?? flowNode.position.x;
      const y = flowNode.positionAbsolute?.y ?? flowNode.position.y;
      setCenter(x + (flowNode.width ?? 260) / 2, y + (flowNode.height ?? 72) / 2, {
        zoom: 1.2,
        duration: 800,
      });
      onNodeClick(flowNode);
      highlightNodeAndConnections(flowNode.id);
    }
  };

  return (
    <div className="w-full h-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClickCallback}
        onPaneClick={onPaneClick}
        nodeTypes={nodeTypes}
        fitView
        attributionPosition="bottom-right"
        style={{ background: '#0a0f1e' }}
      >
        {/* Search + Filter panel (top-right) */}
        <Panel position="top-right" className="flex flex-col gap-2" style={{ minWidth: 300 }}>
          {/* Search box */}
          <div className="bg-gray-900/90 backdrop-blur-sm border border-white/10 rounded-xl shadow-lg p-2 relative">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="text"
                placeholder="Search resource…"
                value={searchTerm}
                onChange={handleSearch}
                className="w-full pl-9 pr-4 py-2 bg-gray-800/50 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/50 text-sm text-white placeholder:text-gray-500"
              />
            </div>

            {searchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-gray-900 border border-white/10 rounded-xl shadow-xl max-h-60 overflow-y-auto z-50">
                {searchResults.map((result, i) => (
                  <div
                    key={`${result.id}-${i}`}
                    onClick={() => handleSelectSearchResult(result)}
                    className="px-4 py-2.5 hover:bg-white/5 cursor-pointer flex flex-col text-sm truncate border-b last:border-0 border-white/5"
                  >
                    <span className="font-medium text-white/90 truncate">
                      {result.data?.label || 'Unknown'}
                    </span>
                    {result.data?.resourceType && (
                      <span className="text-xs text-white/40 truncate mt-0.5 font-mono">
                        {result.data.resourceType}
                        {result.data.moduleName ? ` · ${result.data.moduleName}` : ''}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Filter toggle button */}
          <button
            onClick={() => setShowFilters((p) => !p)}
            className="self-end flex items-center gap-1.5 px-3 py-1.5 bg-gray-900/90 border border-white/10 rounded-lg text-xs text-white/60 hover:text-white/90 hover:bg-white/5 transition-all"
          >
            {showFilters ? <X className="w-3.5 h-3.5" /> : <SlidersHorizontal className="w-3.5 h-3.5" />}
            Filters
          </button>

          {/* Filter checkboxes */}
          {showFilters && (
            <div className="bg-gray-900/90 backdrop-blur-sm border border-white/10 rounded-xl shadow-lg p-3 flex flex-col gap-4">
              <div>
                <p className="text-[10px] text-white/30 uppercase tracking-wider font-bold mb-2">
                  Node Types
                </p>
                {FILTER_OPTIONS.map(({ kind, label, color }) => {
                  const visible = !hiddenKinds.has(kind);
                  return (
                    <label key={kind} className="flex items-center gap-2.5 cursor-pointer group mb-1.5">
                      <div
                        onClick={() => toggleKind(kind)}
                        className={[
                          'w-4 h-4 rounded border flex items-center justify-center transition-all',
                          visible ? `${color} border-transparent` : 'border-white/20 bg-transparent',
                        ].join(' ')}
                      >
                        {visible && (
                          <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 10 8">
                            <path d="M1 4l3 3 5-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </div>
                      <span className="text-xs text-white/70 group-hover:text-white/90">{label}</span>
                    </label>
                  );
                })}
              </div>

              <div className="border-t border-white/5 pt-3">
                <p className="text-[10px] text-white/30 uppercase tracking-wider font-bold mb-2">
                  Plan Changes
                </p>

                {/* Quick toggle */}
                <button
                  onClick={toggleChangesOnly}
                  className={[
                    'w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-all mb-2.5',
                    changesOnlyActive
                      ? 'bg-blue-500/20 border-blue-500/50 text-blue-300'
                      : 'bg-white/5 border-white/10 text-white/50 hover:text-white/80',
                  ].join(' ')}
                >
                  <span>Changes only</span>
                  <span className={['w-7 h-3.5 rounded-full relative transition-all', changesOnlyActive ? 'bg-blue-500' : 'bg-white/20'].join(' ')}>
                    <span className={['absolute top-0.5 w-2.5 h-2.5 bg-white rounded-full shadow transition-all', changesOnlyActive ? 'left-3.5' : 'left-0.5'].join(' ')} />
                  </span>
                </button>

                {ACTION_OPTIONS.map(({ id, label, color, dot }) => {
                  const visible = !hiddenActions.has(id);
                  return (
                    <label key={id} className="flex items-center gap-2 cursor-pointer group mb-1.5" onClick={() => toggleAction(id)}>
                      <div
                        className={[
                          'w-4 h-4 rounded border flex items-center justify-center transition-all flex-shrink-0',
                          visible ? `${color} border-transparent` : 'border-white/20 bg-transparent',
                        ].join(' ')}
                      >
                        {visible && (
                          <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 10 8">
                            <path d="M1 4l3 3 5-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </div>
                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: dot }} />
                      <span className="text-xs text-white/70 group-hover:text-white/90">{label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </Panel>

        <Controls />
        <MiniMap
          pannable
          zoomable
          style={{ backgroundColor: '#0d1224' }}
          maskColor="rgba(0,0,0,0.5)"
          nodeColor={(n) => {
            const kind = n.data?.kind;
            if (kind === 'variable') return '#6366f1';
            if (kind === 'provider') return '#14b8a6';
            if (kind === 'output') return '#eab308';
            if (kind === 'data') return '#38bdf8';
            const action = n.data?.action;
            if (action === 'create') return '#10b981';
            if (action === 'delete') return '#ef4444';
            if (action === 'update') return '#f59e0b';
            return '#6b7280';
          }}
        />
        <Background gap={20} size={1} color="#1f2937" />
      </ReactFlow>
    </div>
  );
};

export default function Diagram(props: DiagramProps) {
  return (
    <ReactFlowProvider>
      <LayoutFlow {...props} />
    </ReactFlowProvider>
  );
}
