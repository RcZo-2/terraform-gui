'use client';

import React, { ChangeEvent, useCallback, useState } from 'react';
import { Upload, FileJson, GitBranch, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';
import { TerraformPlan } from '@/lib/parsePlan';

interface FileUploadProps {
  onUpload: (plan: TerraformPlan, dotContent: string | null) => void;
}

interface FileZoneProps {
  id: string;
  accept: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  badge: string;
  required: boolean;
  loaded: boolean;
  loadedName: string | null;
  error: string | null;
  onFile: (file: File) => void;
}

function FileZone({
  id,
  accept,
  icon,
  title,
  subtitle,
  badge,
  required,
  loaded,
  loadedName,
  error,
  onFile,
}: FileZoneProps) {
  const [dragging, setDragging] = useState(false);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFile(file);
    // reset so the same file can be re-uploaded
    e.target.value = '';
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) onFile(file);
    },
    [onFile],
  );

  return (
    <label
      htmlFor={id}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={[
        'relative flex flex-col items-center justify-center w-full rounded-2xl border-2 border-dashed cursor-pointer transition-all duration-200 p-8 group',
        loaded
          ? 'border-emerald-400 bg-emerald-950/30'
          : dragging
          ? 'border-blue-400 bg-blue-950/40 scale-[1.01]'
          : error
          ? 'border-red-500 bg-red-950/20'
          : 'border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10',
      ].join(' ')}
    >
      {/* Badge */}
      <span
        className={[
          'absolute top-3 right-3 text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border',
          required
            ? 'border-blue-500/50 text-blue-400 bg-blue-500/10'
            : 'border-white/20 text-white/40 bg-white/5',
        ].join(' ')}
      >
        {badge}
      </span>

      {/* Status icon */}
      <div className="mb-4">
        {loaded ? (
          <CheckCircle2 className="w-12 h-12 text-emerald-400 drop-shadow-[0_0_12px_rgba(52,211,153,0.6)]" />
        ) : error ? (
          <AlertCircle className="w-12 h-12 text-red-400" />
        ) : (
          <div
            className={[
              'p-3 rounded-2xl transition-all duration-200',
              dragging ? 'bg-blue-500/20' : 'bg-white/10 group-hover:bg-white/15',
            ].join(' ')}
          >
            {icon}
          </div>
        )}
      </div>

      {/* Title / loaded name */}
      {loaded && loadedName ? (
        <>
          <p className="text-emerald-300 font-semibold text-sm text-center">{loadedName}</p>
          <p className="text-emerald-500/70 text-xs mt-1">Click to replace</p>
        </>
      ) : (
        <>
          <p className="text-white/80 font-semibold text-sm text-center">{title}</p>
          <p className="text-white/40 text-xs text-center mt-1">{subtitle}</p>
        </>
      )}

      {/* Error */}
      {error && (
        <p className="mt-3 text-red-400 text-xs font-medium text-center">{error}</p>
      )}

      <input
        id={id}
        type="file"
        accept={accept}
        className="hidden"
        onChange={handleChange}
      />
    </label>
  );
}

export default function FileUpload({ onUpload }: FileUploadProps) {
  const [plan, setPlan] = useState<TerraformPlan | null>(null);
  const [planName, setPlanName] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);

  const [dotContent, setDotContent] = useState<string | null>(null);
  const [dotName, setDotName] = useState<string | null>(null);
  const [dotError, setDotError] = useState<string | null>(null);

  const handleJsonFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const json = JSON.parse(text);
        if (!json.resource_changes && !json.planned_values) {
          setPlanError('Invalid Terraform plan file — missing "resource_changes".');
          setPlan(null);
          setPlanName(null);
          return;
        }
        setPlanError(null);
        setPlan(json as TerraformPlan);
        setPlanName(file.name);
      } catch {
        setPlanError('Could not parse JSON file.');
        setPlan(null);
        setPlanName(null);
      }
    };
    reader.readAsText(file);
  }, []);

  const handleDotFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (!text.includes('digraph') && !text.includes('->')) {
        setDotError('Does not look like a Terraform graph DOT file.');
        setDotContent(null);
        setDotName(null);
        return;
      }
      setDotError(null);
      setDotContent(text);
      setDotName(file.name);
    };
    reader.readAsText(file);
  }, []);

  const handleVisualize = () => {
    if (!plan) return;
    onUpload(plan, dotContent);
  };

  const canVisualize = !!plan;

  return (
    <div className="flex flex-col items-center w-full max-w-2xl mx-auto gap-6">
      {/* Upload zones */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
        <FileZone
          id="json-upload"
          accept=".json,application/json"
          icon={<FileJson className="w-8 h-8 text-blue-400" />}
          title="Drop your plan JSON"
          subtitle="terraform show -json lab.tfplan > lab.json"
          badge="Required"
          required={true}
          loaded={!!plan}
          loadedName={planName}
          error={planError}
          onFile={handleJsonFile}
        />
        <FileZone
          id="dot-upload"
          accept=".dot,.gv,text/vnd.graphviz"
          icon={<GitBranch className="w-8 h-8 text-purple-400" />}
          title="Drop your graph DOT"
          subtitle="terraform graph -plan=lab.tfplan > lab.dot"
          badge="Recommended"
          required={false}
          loaded={!!dotContent}
          loadedName={dotName}
          error={dotError}
          onFile={handleDotFile}
        />
      </div>

      {/* Mode indicator */}
      {canVisualize && (
        <p className="text-xs text-white/40 text-center">
          {dotContent
            ? '✦ DOT file detected — using precise dependency graph from Terraform'
            : '✦ JSON only — dependencies inferred from plan configuration block'}
        </p>
      )}

      {/* Visualize button */}
      <button
        onClick={handleVisualize}
        disabled={!canVisualize}
        className={[
          'flex items-center gap-2 px-8 py-3 rounded-xl font-semibold text-sm transition-all duration-200',
          canVisualize
            ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-lg shadow-blue-900/40 hover:shadow-blue-700/60 hover:scale-105 active:scale-100'
            : 'bg-white/5 text-white/25 cursor-not-allowed border border-white/10',
        ].join(' ')}
      >
        <Sparkles className="w-4 h-4" />
        Visualize
      </button>
    </div>
  );
}
