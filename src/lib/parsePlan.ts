import { Node, Edge } from 'reactflow';
import { DotGraph, DotNode, DotNodeKind } from './parseDot';

// ---------------------------------------------------------------------------
// Terraform Plan JSON types
// ---------------------------------------------------------------------------

export interface TerraformPlan {
  resource_changes?: ResourceChange[];
  configuration?: {
    root_module?: {
      resources?: ResourceConfig[];
    };
  };
}

export interface ResourceChange {
  address: string;
  type: string;
  name: string;
  provider_name: string;
  change: {
    actions: string[];
    before: Record<string, unknown>;
    after: Record<string, unknown>;
  };
}

export interface ResourceConfig {
  address: string;
  expressions?: Record<string, unknown>;
  depends_on?: string[];
}

// ---------------------------------------------------------------------------
// Action helper
// ---------------------------------------------------------------------------

function resolveAction(actions: string[]): string {
  if (actions.includes('create')) return 'create';
  if (actions.includes('delete')) return 'delete';
  if (actions.includes('update')) return 'update';
  if (actions.includes('read')) return 'read';
  return 'no-op';
}

// ---------------------------------------------------------------------------
// DOT-driven parsing (primary path)
// ---------------------------------------------------------------------------

export const parsePlanWithDot = (
  plan: TerraformPlan,
  dotGraph: DotGraph,
): { nodes: Node[]; edges: Edge[] } => {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  // Build lookup for resource_changes by address
  const changeMap = new Map<string, ResourceChange>();
  if (plan.resource_changes) {
    for (const rc of plan.resource_changes) {
      changeMap.set(rc.address, rc);
    }
  }

  // Track which group nodes we've already created
  const groupsCreated = new Set<string>();

  // Process each DOT node
  for (const dotNode of dotGraph.nodes) {
    const { address, kind, modulePath, resourceType, resourceName, label } = dotNode;

    // Determine group id
    const groupId = modulePath
      ? `group-${modulePath}-${resourceType ?? kind}`
      : `group-root-${resourceType ?? kind}`;

    // Create group node if needed (only for resource/data/meta kinds)
    if (['resource', 'data', 'output', 'local'].includes(kind) && !groupsCreated.has(groupId)) {
      groupsCreated.add(groupId);
      nodes.push({
        id: groupId,
        type: 'group',
        position: { x: 0, y: 0 },
        data: { label: resourceType ?? kind },
        style: {
          backgroundColor: 'rgba(240, 240, 240, 0.2)',
          border: '1px dashed #ccc',
          borderRadius: '8px',
        },
      });
    }

    // Find action from plan
    const change = changeMap.get(address);
    const action = change ? resolveAction(change.change.actions) : 'no-op';

    // Build node data
    const nodeData: Record<string, unknown> = {
      label: resourceName ?? label,
      resourceName: resourceName ?? label,
      resourceType: resourceType ?? kind,
      address,
      action,
      details: change ?? null,
      moduleName: modulePath,
      kind,
    };

    const reactNode: Node = {
      id: address,
      position: { x: 0, y: 0 },
      data: nodeData,
      type: 'custom',
    };

    // Only set parentNode for resource/data kinds (not vars/providers which float)
    if (['resource', 'data', 'output', 'local'].includes(kind)) {
      reactNode.parentNode = groupId;
      reactNode.extent = 'parent';
    }

    nodes.push(reactNode);
  }

  // Build edges from DOT graph
  for (const dotEdge of dotGraph.edges) {
    // Only draw edges where both endpoints exist in our node set
    const srcNode = dotGraph.nodeMap.get(dotEdge.source);
    const tgtNode = dotGraph.nodeMap.get(dotEdge.target);
    if (!srcNode || !tgtNode) continue;

    edges.push({
      id: `${dotEdge.source}→${dotEdge.target}`,
      // In DOT: "A -> B" means A depends on B (B is the dependency)
      // In React Flow we want: dependency (B) is the source, dependent (A) is the target
      // i.e. arrows flow FROM dependency TO dependent
      source: dotEdge.target,
      target: dotEdge.source,
      type: 'smoothstep',
      animated: true,
    });
  }

  // Deduplicate edges
  const seenEdges = new Set<string>();
  const uniqueEdges = edges.filter((e) => {
    const key = `${e.source}→${e.target}`;
    if (seenEdges.has(key)) return false;
    seenEdges.add(key);
    return true;
  });

  return { nodes, edges: uniqueEdges };
};

// ---------------------------------------------------------------------------
// Legacy JSON-only parsing (fallback / backward-compat)
// ---------------------------------------------------------------------------

export const parsePlan = (plan: TerraformPlan): { nodes: Node[]; edges: Edge[] } => {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const addressToIdMap: Record<string, string> = {};

  if (!plan || !plan.resource_changes) {
    return { nodes, edges };
  }

  const groupNodesMap: Record<string, boolean> = {};

  plan.resource_changes.forEach((resource) => {
    const id = resource.address;
    addressToIdMap[resource.address] = id;

    const actions = resource.change.actions;
    const actionType = resolveAction(actions);

    let parentNode: string | undefined = undefined;
    const parts = id.split('.');
    const modulePrefixes: string[] = [];
    let i = 0;
    while (i < parts.length - 1 && parts[i] === 'module') {
      modulePrefixes.push(`module.${parts[i + 1]}`);
      i += 2;
    }
    if (modulePrefixes.length > 0) {
      parentNode = modulePrefixes.join('.');
    }

    const groupId = parentNode
      ? `group-${parentNode}-${resource.type}`
      : `group-${resource.type}`;

    if (!groupNodesMap[groupId]) {
      groupNodesMap[groupId] = true;
      nodes.push({
        id: groupId,
        type: 'group',
        position: { x: 0, y: 0 },
        data: { label: resource.type },
        style: {
          backgroundColor: 'rgba(240, 240, 240, 0.2)',
          border: '1px dashed #ccc',
          borderRadius: '8px',
        },
      });
    }

    nodes.push({
      id,
      position: { x: 0, y: 0 },
      data: {
        label: resource.name,
        resourceName: resource.name,
        resourceType: resource.type,
        address: resource.address,
        action: actionType,
        details: resource,
        moduleName: parentNode,
        kind: 'resource',
      },
      type: 'custom',
      parentNode: groupId,
      extent: 'parent',
    });
  });

  // Helper to recursively find dependencies in expressions
  const findReferences = (expr: unknown, dependencies: Set<string>) => {
    if (!expr) return;
    if (Array.isArray(expr)) {
      expr.forEach((item) => findReferences(item, dependencies));
    } else if (typeof expr === 'object' && expr !== null) {
      const obj = expr as Record<string, unknown>;
      if (obj.references && Array.isArray(obj.references)) {
        obj.references.forEach((ref: string) => dependencies.add(ref));
      }
      Object.values(obj).forEach((val) => findReferences(val, dependencies));
    }
  };

  const processModule = (mod: Record<string, unknown>, pathPrefix = '') => {
    if (!mod) return;

    if (mod.resources && Array.isArray(mod.resources)) {
      (mod.resources as ResourceConfig[]).forEach((config) => {
        const sourceId = pathPrefix ? `${pathPrefix}.${config.address}` : config.address;
        if (!addressToIdMap[sourceId]) return;

        const dependencies = new Set<string>();
        findReferences(config.expressions, dependencies);

        if (config.depends_on && Array.isArray(config.depends_on)) {
          (config.depends_on as string[]).forEach((dep) => {
            let resolvedDep = dep;
            if (pathPrefix && !dep.startsWith('module.')) {
              resolvedDep = `${pathPrefix}.${dep}`;
            }
            if (addressToIdMap[resolvedDep]) dependencies.add(resolvedDep);
            else if (addressToIdMap[dep]) dependencies.add(dep);
          });
        }

        dependencies.forEach((targetAddress) => {
          let resolvedTarget = targetAddress;
          if (pathPrefix && !targetAddress.startsWith('module.')) {
            resolvedTarget = `${pathPrefix}.${targetAddress}`;
          }
          if (addressToIdMap[resolvedTarget]) {
            resolvedTarget = addressToIdMap[resolvedTarget];
          } else if (addressToIdMap[targetAddress]) {
            resolvedTarget = addressToIdMap[targetAddress];
          }

          if (sourceId !== resolvedTarget) {
            edges.push({
              id: `${resolvedTarget}-${sourceId}`,
              source: resolvedTarget,
              target: sourceId,
              type: 'smoothstep',
              animated: true,
            });
          }
        });
      });
    }

    if (mod.child_modules && Array.isArray(mod.child_modules)) {
      (mod.child_modules as Record<string, unknown>[]).forEach((childMod) => {
        const parts = (childMod.address as string).split('.');
        const moduleName = parts[parts.length - 1];
        const newPrefix = pathPrefix
          ? `${pathPrefix}.module.${moduleName}`
          : `module.${moduleName}`;
        processModule(childMod, newPrefix);
      });
    }

    if (mod.module_calls && typeof mod.module_calls === 'object') {
      Object.keys(mod.module_calls as Record<string, unknown>).forEach((callName) => {
        const callObj = (mod.module_calls as Record<string, unknown>)[callName] as Record<string, unknown>;
        const newPrefix = pathPrefix ? `${pathPrefix}.module.${callName}` : `module.${callName}`;
        if (callObj.module) {
          processModule(callObj.module as Record<string, unknown>, newPrefix);
        }
      });
    }
  };

  if (plan.configuration?.root_module) {
    processModule(plan.configuration.root_module as Record<string, unknown>);
  }

  const uniqueEdges = edges.filter(
    (edge, index, self) =>
      index === self.findIndex((t) => t.source === edge.source && t.target === edge.target),
  );

  return { nodes, edges: uniqueEdges };
};
