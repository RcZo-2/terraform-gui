/**
 * parseDot.ts
 *
 * Parses a Terraform graph DOT file (output of `terraform graph -plan=...`)
 * into a typed graph structure that the visualizer can consume.
 *
 * DOT format patterns we handle:
 *   Node:  "[root] <address> (expand)" [label = "...", shape = "box|note|diamond"]
 *   Edge:  "[root] A (expand)" -> "[root] B (expand)"
 */

export type DotNodeKind = 'resource' | 'data' | 'variable' | 'provider' | 'meta' | 'output' | 'local';

export interface DotNode {
  /** Raw DOT id string (with [root] prefix & suffix) */
  rawId: string;
  /** Clean Terraform address, e.g. "module.foo.aws_vpc.bar" */
  address: string;
  /** Label from the DOT file */
  label: string;
  /** Node kind inferred from shape + address */
  kind: DotNodeKind;
  /** The module path if this resource belongs to a module */
  modulePath: string | undefined;
  /** The Terraform resource type, e.g. "aws_vpc" */
  resourceType: string | undefined;
  /** The resource logical name, e.g. "gaia_vpc" */
  resourceName: string | undefined;
}

export interface DotEdge {
  /** Clean Terraform address of the source (the dependency) */
  source: string;
  /** Clean Terraform address of the target (the dependent) */
  target: string;
}

export interface DotGraph {
  nodes: DotNode[];
  edges: DotEdge[];
  /** Lookup map: clean address → DotNode */
  nodeMap: Map<string, DotNode>;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Strip the [root] prefix and the trailing (expand)/(close)/... suffix */
function stripDecoration(raw: string): string {
  // Remove leading/trailing quotes
  let s = raw.trim().replace(/^"|"$/g, '');
  // Remove [root] prefix
  s = s.replace(/^\[root\]\s*/, '');
  // Remove trailing state suffixes like (expand), (close), (close-expanded), (meta.count-boundary etc)
  s = s.replace(/\s*\([^)]*\)\s*$/, '').trim();
  return s;
}

function inferKind(address: string, shape: string): DotNodeKind {
  if (shape === 'note') return 'variable'; // var.* nodes
  if (shape === 'diamond') return 'provider'; // provider[...] nodes

  // shape === 'box' — infer further from address
  if (/^(meta\.|module\.[^.]+\s*\(close\)|root\s*output)/.test(address)) return 'meta';
  if (address.startsWith('var.') || address.includes('.var.')) return 'variable';
  if (address.startsWith('output.') || address.includes('.output.')) return 'output';
  if (address.startsWith('local.') || address.includes('.local.')) return 'local';
  if (address.startsWith('data.') || address.includes('.data.')) return 'data';
  if (address.startsWith('provider[') || address.includes('.provider[')) return 'provider';
  // Catch-all meta patterns
  if (
    address.endsWith('(close)') ||
    address.endsWith('(close-expanded)') ||
    address.includes('meta.')
  ) return 'meta';

  return 'resource';
}

/** Extract module path, resource type, and resource name from a Terraform address */
function parseAddress(address: string): {
  modulePath: string | undefined;
  resourceType: string | undefined;
  resourceName: string | undefined;
} {
  // Split by '.' but be careful of provider[...] which contains dots
  // address examples:
  //   "module.gaia_api_network.aws_vpc.gaia_vpc"
  //   "aws_s3_bucket.cloudtrail_bucket"
  //   "data.aws_caller_identity.current"
  //   "module.foo.data.aws_iam_policy_document.bar"

  const parts = address.split('.');

  // Collect module segments
  const moduleParts: string[] = [];
  let i = 0;
  while (i < parts.length - 1 && parts[i] === 'module') {
    moduleParts.push(`module.${parts[i + 1]}`);
    i += 2;
  }

  const modulePath = moduleParts.length > 0 ? moduleParts.join('.') : undefined;
  const rest = parts.slice(i);

  if (rest.length === 0) return { modulePath, resourceType: undefined, resourceName: undefined };

  // data.TYPE.NAME
  if (rest[0] === 'data' && rest.length >= 3) {
    return {
      modulePath,
      resourceType: `data.${rest[1]}`,
      resourceName: rest[2],
    };
  }

  // TYPE.NAME
  if (rest.length >= 2) {
    return {
      modulePath,
      resourceType: rest[0],
      resourceName: rest[1],
    };
  }

  return { modulePath, resourceType: rest[0], resourceName: undefined };
}

// ---------------------------------------------------------------------------
// Main parser
// ---------------------------------------------------------------------------

export function parseDot(dotContent: string): DotGraph {
  const nodes: DotNode[] = [];
  const edges: DotEdge[] = [];
  const nodeMap = new Map<string, DotNode>();

  // ---------- Parse node declarations ----------
  // Pattern:  "..." [label = "...", shape = "..."]
  const nodeRegex = /^[\t ]*("(?:[^"\\]|\\.)*")\s*\[([^\]]*)\]/gm;

  let match: RegExpExecArray | null;

  while ((match = nodeRegex.exec(dotContent)) !== null) {
    const rawId = match[1]; // e.g. "[root] aws_s3_bucket.foo (expand)"
    const attrStr = match[2]; // e.g. label = "...", shape = "box"

    // Extract shape
    const shapeMatch = /shape\s*=\s*"([^"]*)"/.exec(attrStr);
    const shape = shapeMatch ? shapeMatch[1] : 'box';

    // Extract label
    const labelMatch = /label\s*=\s*"([^"]*)"/.exec(attrStr);
    const label = labelMatch ? labelMatch[1] : rawId;

    const address = stripDecoration(rawId);
    if (!address) continue;

    const kind = inferKind(address, shape);
    const { modulePath, resourceType, resourceName } = parseAddress(address);

    const node: DotNode = {
      rawId,
      address,
      label,
      kind,
      modulePath,
      resourceType,
      resourceName,
    };

    nodes.push(node);
    nodeMap.set(address, node);
  }

  // ---------- Parse edge declarations ----------
  // Pattern:  "..." -> "..."
  const edgeRegex = /^[\t ]*("(?:[^"\\]|\\.)*")\s*->\s*("(?:[^"\\]|\\.)*")/gm;

  while ((match = edgeRegex.exec(dotContent)) !== null) {
    const sourceRaw = match[1];
    const targetRaw = match[2];

    const source = stripDecoration(sourceRaw);
    const target = stripDecoration(targetRaw);

    if (source && target && source !== target) {
      edges.push({ source, target });
    }
  }

  return { nodes, edges, nodeMap };
}
