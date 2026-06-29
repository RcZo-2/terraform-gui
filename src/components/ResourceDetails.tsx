'use client';

import React, { useState, useEffect } from 'react';
import { Node } from 'reactflow';
import { Copy, X, Terminal, GripVertical, Variable, Cloud, FileOutput, Hash, Database, ChevronDown, ChevronRight, Search } from 'lucide-react';
import { DotNodeKind } from '@/lib/parseDot';

interface ResourceDetailsProps {
  node: Node | null;
  onClose: () => void;
}

const KIND_META: Record<DotNodeKind, { label: string; color: string }> = {
  resource: { label: 'Resource', color: 'text-white' },
  data: { label: 'Data Source', color: 'text-sky-400' },
  variable: { label: 'Variable', color: 'text-indigo-400' },
  provider: { label: 'Provider', color: 'text-teal-400' },
  output: { label: 'Output', color: 'text-yellow-400' },
  local: { label: 'Local', color: 'text-gray-400' },
  meta: { label: 'Meta', color: 'text-pink-400' },
};

export default function ResourceDetails({ node, onClose }: ResourceDetailsProps) {
  const [width, setWidth] = useState(400);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const newWidth = e.clientX - 16;
      if (newWidth >= 300 && newWidth <= 1200) setWidth(newWidth);
    };
    const handleMouseUp = () => setIsDragging(false);

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = 'none';
    } else {
      document.body.style.userSelect = '';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = '';
    };
  }, [isDragging]);

  if (!node) return null;

  const { address, details, kind } = node.data;
  const nodeKind: DotNodeKind = kind ?? 'resource';
  const kindInfo = KIND_META[nodeKind];

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const applyCommand = `terraform apply -target='${address}'`;
  const destroyCommand = `terraform destroy -target='${address}'`;

  return (
    <div
      className="absolute top-20 left-4 bg-gray-900/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl z-50 flex flex-row max-h-[80vh] overflow-hidden"
      style={{ width }}
    >
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex justify-between items-center px-4 py-3 border-b border-white/8 bg-black/20">
          <div className="flex items-center gap-2 overflow-hidden">
            <Terminal className="w-4 h-4 text-blue-400 flex-shrink-0" />
            <div className="overflow-hidden">
              <h3
                className="font-semibold text-white/90 truncate text-sm leading-tight"
                title={address}
              >
                {address}
              </h3>
              <span className={`text-[10px] font-bold uppercase tracking-wider ${kindInfo.color}`}>
                {kindInfo.label}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/30 hover:text-white/80 transition-colors flex-shrink-0 ml-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 custom-scrollbar">
          <div className="space-y-5">
            {/* Overview */}
            <div>
              <h4 className="text-[10px] uppercase tracking-widest font-bold text-white/30 mb-2">
                Overview
              </h4>
              <div className="bg-white/5 border border-white/8 rounded-xl p-3 text-sm space-y-2">
                <Row label="Address" value={address} mono />
                <Row label="Kind" value={kindInfo.label} />
                {details?.type && <Row label="Type" value={details.type} mono />}
                {details?.name && <Row label="Name" value={details.name} mono />}
                {details?.provider_name && <Row label="Provider" value={details.provider_name} />}
                {details?.change?.actions && (
                  <Row
                    label="Plan Action"
                    value={details.change.actions.join(', ').toUpperCase()}
                    badge
                  />
                )}
                {(details?.change?.after?.arn || details?.change?.before?.arn) && (
                  <div className="flex justify-between items-start group/arn">
                    <span className="text-white/40 flex-shrink-0 mr-2">ARN</span>
                    <div className="flex items-start gap-1 flex-wrap justify-end">
                      <span className="font-mono text-white/80 text-[10px] break-all text-right">
                        {details.change?.after?.arn || details.change?.before?.arn}
                      </span>
                      <button
                        onClick={() =>
                          copyToClipboard(
                            details.change?.after?.arn || details.change?.before?.arn,
                          )
                        }
                        className="opacity-0 group-hover/arn:opacity-100 p-1 rounded bg-white/10 hover:bg-white/20 text-white/50 hover:text-white transition-all flex-shrink-0"
                        title="Copy ARN"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Commands — only for resources that can be targeted */}
            {(nodeKind === 'resource' || nodeKind === 'data') && (
              <div>
                <h4 className="text-[10px] uppercase tracking-widest font-bold text-white/30 mb-2">
                  Commands
                </h4>
                <div className="grid grid-cols-1 gap-2">
                  <CopyButton
                    text={applyCommand}
                    className="text-emerald-300 bg-emerald-900/30 border-emerald-700/40 hover:bg-emerald-900/50"
                  />
                  <CopyButton
                    text={destroyCommand}
                    className="text-red-300 bg-red-900/30 border-red-700/40 hover:bg-red-900/50"
                  />
                </div>
              </div>
            )}

            {/* Attributes Diff */}
            {details?.change && (
              <AttributesDiff
                before={details.change.before}
                after={details.change.after}
              />
            )}

            {/* Raw JSON */}
            {details && (
              <div>
                <h4 className="text-[10px] uppercase tracking-widest font-bold text-white/30 mb-2">
                  Raw JSON
                </h4>
                <div className="relative group">
                  <button
                    onClick={() => copyToClipboard(JSON.stringify(details, null, 2))}
                    className="absolute right-2 top-2 p-1.5 bg-gray-700/60 rounded-lg hover:bg-gray-600/60 text-white/40 hover:text-white/80 opacity-0 group-hover:opacity-100 transition-all"
                    title="Copy JSON"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <pre className="text-[11px] bg-black/40 text-gray-300 p-4 rounded-xl overflow-x-auto font-mono border border-white/8 max-h-80 custom-scrollbar">
                    {JSON.stringify(details, null, 2)}
                  </pre>
                </div>
              </div>
            )}

            {!details && (
              <div className="bg-white/5 border border-white/8 rounded-xl p-4 text-center">
                <p className="text-white/30 text-xs">
                  No plan data for this node — it was found only in the DOT graph.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Resize handle */}
      <div
        className="w-3 cursor-col-resize flex items-center justify-center bg-white/3 hover:bg-white/8 transition-colors border-l border-white/8 select-none flex-shrink-0"
        onMouseDown={(e: React.MouseEvent) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        title="Drag to resize"
      >
        <GripVertical className="w-3 h-3 text-white/20" />
      </div>
    </div>
  );
}

// ── Small helpers ─────────────────────────────────────────────────────────────

function Row({
  label,
  value,
  mono,
  badge,
}: {
  label: string;
  value: string;
  mono?: boolean;
  badge?: boolean;
}) {
  return (
    <div className="flex justify-between items-center gap-2">
      <span className="text-white/40 flex-shrink-0">{label}</span>
      {badge ? (
        <span className="font-bold text-[10px] px-2 py-0.5 bg-white/10 rounded text-white/70">
          {value}
        </span>
      ) : (
        <span
          className={`text-white/80 text-right ${mono ? 'font-mono text-[11px]' : 'text-sm'} break-all`}
        >
          {value}
        </span>
      )}
    </div>
  );
}

function CopyButton({ text, className }: { text: string; className: string }) {
  const [copied, setCopied] = useState(false);

  const handleClick = () => {
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleClick}
      className={`group flex items-center justify-between px-3 py-2 text-xs font-mono border rounded-lg transition-all active:scale-[0.98] ${className}`}
    >
      <span className="truncate mr-2">{text}</span>
      <Copy className={`w-3.5 h-3.5 flex-shrink-0 transition-all ${copied ? 'text-emerald-400' : 'opacity-60 group-hover:opacity-100'}`} />
    </button>
  );
}

// ── Attributes Diff Component & Logic ─────────────────────────────────────────

interface DiffItem {
  key: string;
  type: 'added' | 'removed' | 'updated' | 'unchanged';
  oldValue: any;
  newValue: any;
}

function getDiff(before: any, after: any, prefix = ''): DiffItem[] {
  const isObject = (val: any) => val && typeof val === 'object' && !Array.isArray(val);

  const beforeObj = before && typeof before === 'object' ? before : {};
  const afterObj = after && typeof after === 'object' ? after : {};

  const allKeys = Array.from(new Set([...Object.keys(beforeObj), ...Object.keys(afterObj)])).sort();
  const diffs: DiffItem[] = [];

  for (const key of allKeys) {
    const path = prefix ? `${prefix}.${key}` : key;
    const hasBefore = key in beforeObj;
    const hasAfter = key in afterObj;
    const valBefore = beforeObj[key];
    const valAfter = afterObj[key];

    if (hasBefore && !hasAfter) {
      diffs.push({ key: path, type: 'removed', oldValue: valBefore, newValue: undefined });
    } else if (!hasBefore && hasAfter) {
      diffs.push({ key: path, type: 'added', oldValue: undefined, newValue: valAfter });
    } else {
      if (isObject(valBefore) && isObject(valAfter)) {
        diffs.push(...getDiff(valBefore, valAfter, path));
      } else if (JSON.stringify(valBefore) !== JSON.stringify(valAfter)) {
        diffs.push({ key: path, type: 'updated', oldValue: valBefore, newValue: valAfter });
      } else {
        diffs.push({ key: path, type: 'unchanged', oldValue: valBefore, newValue: valAfter });
      }
    }
  }

  return diffs;
}

function AttributesDiff({ before, after }: { before: any; after: any }) {
  const [showUnchanged, setShowUnchanged] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(true);

  const diffItems = React.useMemo(() => {
    return getDiff(before, after);
  }, [before, after]);

  const filteredItems = React.useMemo(() => {
    return diffItems.filter((item) => {
      if (!showUnchanged && item.type === 'unchanged') return false;
      if (searchTerm.trim() !== '') {
        return item.key.toLowerCase().includes(searchTerm.toLowerCase());
      }
      return true;
    });
  }, [diffItems, showUnchanged, searchTerm]);

  const changesCount = React.useMemo(() => {
    return diffItems.filter((item) => item.type !== 'unchanged').length;
  }, [diffItems]);

  const formatDiffValue = (val: any) => {
    if (val === undefined) return '';
    if (val === null) return 'null';
    if (typeof val === 'boolean') return val ? 'true' : 'false';
    if (typeof val === 'object') return JSON.stringify(val, null, 2);
    return String(val);
  };

  const copyToClipboard = (text: string) => {
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    navigator.clipboard.writeText(text);
  };

  return (
    <div className="border border-white/8 rounded-xl bg-white/5 overflow-hidden">
      {/* Header / Toggle */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-4 py-3 bg-black/20 hover:bg-black/30 transition-colors text-left"
      >
        <div className="flex items-center gap-2">
          {isOpen ? (
            <ChevronDown className="w-4 h-4 text-white/50" />
          ) : (
            <ChevronRight className="w-4 h-4 text-white/50" />
          )}
          <span className="font-semibold text-xs uppercase tracking-wider text-white/70">
            Attribute Changes ({changesCount})
          </span>
        </div>
      </button>

      {isOpen && (
        <div className="p-3 border-t border-white/8 space-y-3">
          {/* Controls */}
          <div className="flex flex-col sm:flex-row gap-2 justify-between items-stretch sm:items-center">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/40" />
              <input
                type="text"
                placeholder="Filter attributes..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-black/35 border border-white/8 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500/50 text-xs text-white placeholder:text-gray-500"
              />
            </div>
            {/* Show Unchanged checkbox */}
            <label className="flex items-center gap-2 cursor-pointer select-none py-1">
              <input
                type="checkbox"
                checked={showUnchanged}
                onChange={(e) => setShowUnchanged(e.target.checked)}
                className="w-3.5 h-3.5 rounded border border-white/20 bg-transparent text-blue-500 focus:ring-0"
              />
              <span className="text-[11px] text-white/50">Show unchanged</span>
            </label>
          </div>

          {/* List */}
          <div className="space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar pr-1">
            {filteredItems.length === 0 ? (
              <div className="text-center py-6 text-white/30 text-xs font-mono">
                {searchTerm ? 'No matching attributes' : 'No changes to attributes'}
              </div>
            ) : (
              filteredItems.map((item, idx) => (
                <div
                  key={`${item.key}-${idx}`}
                  className="flex flex-col gap-1 p-2 bg-black/25 rounded-lg border border-white/5 font-mono text-[11px] leading-relaxed relative group/item"
                >
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-semibold text-white/80 break-all pr-6">{item.key}</span>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => {
                          const val = item.type === 'removed' ? item.oldValue : item.newValue;
                          copyToClipboard(formatDiffValue(val));
                        }}
                        className="opacity-0 group-hover/item:opacity-100 p-0.5 rounded bg-white/10 hover:bg-white/20 text-white/40 hover:text-white transition-all"
                        title="Copy attribute value"
                      >
                        <Copy className="w-2.5 h-2.5" />
                      </button>
                      <span
                        className={[
                          'text-[9px] font-bold px-1.5 py-0.5 rounded uppercase font-sans',
                          item.type === 'added' && 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
                          item.type === 'removed' && 'bg-red-500/10 text-red-400 border border-red-500/20',
                          item.type === 'updated' && 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
                          item.type === 'unchanged' && 'bg-white/5 text-white/45',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {item.type}
                      </span>
                    </div>
                  </div>

                  {item.type === 'added' && (
                    <div className="text-emerald-300/90 whitespace-pre-wrap pl-2 border-l border-emerald-500/30">
                      + {formatDiffValue(item.newValue)}
                    </div>
                  )}
                  {item.type === 'removed' && (
                    <div className="text-red-300/90 line-through whitespace-pre-wrap pl-2 border-l border-red-500/30">
                      - {formatDiffValue(item.oldValue)}
                    </div>
                  )}
                  {item.type === 'updated' && (
                    <div className="flex flex-col gap-0.5 pl-2 border-l border-amber-500/30">
                      <div className="text-red-300/80 line-through">- {formatDiffValue(item.oldValue)}</div>
                      <div className="text-emerald-300/90">+ {formatDiffValue(item.newValue)}</div>
                    </div>
                  )}
                  {item.type === 'unchanged' && (
                    <div className="text-white/40 pl-2 border-l border-white/10 whitespace-pre-wrap">
                      {formatDiffValue(item.newValue)}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
