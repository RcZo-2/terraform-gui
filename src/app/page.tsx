'use client';

import React, { useState } from 'react';
import { Node, Edge } from 'reactflow';
import { TerraformPlan, parsePlan, parsePlanWithDot } from '@/lib/parsePlan';
import { parseDot } from '@/lib/parseDot';
import FileUpload from '@/components/FileUpload';
import Diagram from '@/components/Diagram';
import ResourceDetails from '@/components/ResourceDetails';
import EasterEggCar from '@/components/EasterEggCar';
import { RefreshCw, LayoutTemplate, GitBranch } from 'lucide-react';

export default function Home() {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [usingDot, setUsingDot] = useState(false);

  const handleUpload = (plan: TerraformPlan, dotContent: string | null) => {
    if (dotContent) {
      const dotGraph = parseDot(dotContent);
      const { nodes: parsedNodes, edges: parsedEdges } = parsePlanWithDot(plan, dotGraph);
      setNodes(parsedNodes);
      setEdges(parsedEdges);
      setUsingDot(true);
    } else {
      const { nodes: parsedNodes, edges: parsedEdges } = parsePlan(plan);
      setNodes(parsedNodes);
      setEdges(parsedEdges);
      setUsingDot(false);
    }
  };

  const handleNodeClick = (node: Node) => {
    setSelectedNode(node);
  };

  const handleReload = () => {
    setNodes([]);
    setEdges([]);
    setSelectedNode(null);
    setUsingDot(false);
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-between relative overflow-hidden bg-[#0a0f1e]">
      <EasterEggCar />
      {nodes.length === 0 ? (
        /* ── Landing / Upload Screen ── */
        <div className="relative flex flex-col items-center justify-center flex-1 w-full px-6 py-16">
          {/* Ambient glow orbs */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full bg-blue-700/10 blur-[120px]" />
            <div className="absolute -bottom-40 -right-40 w-[600px] h-[600px] rounded-full bg-violet-700/10 blur-[120px]" />
          </div>

          <div className="relative z-10 mb-12 text-center">
            <div className="inline-flex items-center justify-center p-4 rounded-2xl mb-6 bg-gradient-to-br from-blue-600/20 to-violet-600/20 border border-white/10 shadow-xl shadow-blue-900/20">
              <LayoutTemplate className="w-12 h-12 text-blue-400" />
            </div>
            <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight text-white mb-4 bg-gradient-to-br from-white to-white/60 bg-clip-text text-transparent">
              Terraform Visualizer
            </h1>
            <p className="text-lg text-white/50 max-w-2xl mx-auto leading-relaxed">
              Upload your Terraform plan JSON and graph DOT files to visualize
              resources, dependencies, and planned changes in an interactive diagram.
            </p>

            {/* Command hint */}
            <div className="mt-8 inline-block text-left bg-white/5 border border-white/10 rounded-xl px-5 py-3">
              <p className="text-[11px] text-white/30 mb-1.5 font-medium uppercase tracking-wider">Generate both files</p>
              <code className="text-xs text-emerald-300 font-mono leading-relaxed">
                terraform plan -out lab.tfplan -var-file tfvars/lab.tfvar<br />
                terraform show -json lab.tfplan &gt; lab.json<br />
                terraform graph -plan=lab.tfplan &gt; lab.dot
              </code>
            </div>
          </div>

          <div className="relative z-10 w-full max-w-2xl">
            <FileUpload onUpload={handleUpload} />
          </div>
        </div>
      ) : (
        /* ── Diagram Screen ── */
        <div className="w-full h-screen absolute inset-0">
          <Diagram
            initialNodes={nodes}
            initialEdges={edges}
            onNodeClick={handleNodeClick}
          />

          {/* Top-left controls */}
          <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
            <button
              onClick={handleReload}
              className="flex items-center space-x-2 px-4 py-2 bg-gray-900/90 backdrop-blur-sm rounded-xl shadow-lg border border-white/10 hover:bg-gray-800/90 transition-colors group"
              title="Upload new plan"
            >
              <RefreshCw className="w-4 h-4 text-gray-400 group-hover:rotate-180 transition-transform duration-500" />
              <span className="text-sm font-medium text-gray-300">Load New Plan</span>
            </button>

            {/* Mode badge */}
            <div
              className={[
                'flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium',
                usingDot
                  ? 'bg-purple-900/40 border-purple-500/30 text-purple-300'
                  : 'bg-gray-900/60 border-white/10 text-white/40',
              ].join(' ')}
            >
              <GitBranch className="w-3.5 h-3.5" />
              {usingDot ? 'DOT graph mode' : 'JSON-only mode'}
            </div>
          </div>

          {selectedNode && (
            <ResourceDetails
              node={selectedNode}
              onClose={() => setSelectedNode(null)}
            />
          )}
        </div>
      )}
    </main>
  );
}
