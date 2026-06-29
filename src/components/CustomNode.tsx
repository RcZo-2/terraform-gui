import React, { memo } from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import {
  Plus, Trash2, Edit3, Circle,
  AlertTriangle, RefreshCw, Component,
  Network, Map, Waypoints, Shield,
  Variable, Cloud, FileOutput, Hash, Database,
  Eye,
} from 'lucide-react';
import { clsx } from 'clsx';
import { DotNodeKind } from '@/lib/parseDot';

const CustomNode = ({ data, selected }: NodeProps) => {
  const { label, resourceType, action, moduleName, isHighlighted, isDimmed, kind } = data;
  const nodeKind: DotNodeKind = kind ?? 'resource';

  // ── Action indicator icon ──────────────────────────────────────────────────
  const getActionIcon = () => {
    switch (action) {
      case 'create': return <Plus className="w-4 h-4 text-emerald-500 font-bold" />;
      case 'delete': return <Trash2 className="w-4 h-4 text-red-500 font-bold" />;
      case 'update': return <Edit3 className="w-4 h-4 text-amber-500 font-bold" />;
      case 'replace': return <RefreshCw className="w-4 h-4 text-orange-500 font-bold" />;
      case 'read': return <Eye className="w-4 h-4 text-sky-400" />;
      default: return <Circle className="w-4 h-4 text-gray-500" />;
    }
  };

  // ── Card colour by kind + action ──────────────────────────────────────────
  const getCardStyle = () => {
    // Non-resource kinds get their own styles
    if (nodeKind === 'variable') {
      return 'bg-indigo-950/80 border-indigo-500/50 text-indigo-200';
    }
    if (nodeKind === 'provider') {
      return 'bg-teal-950/80 border-teal-500/50 text-teal-200';
    }
    if (nodeKind === 'output') {
      return 'bg-yellow-950/80 border-yellow-500/50 text-yellow-200';
    }
    if (nodeKind === 'local') {
      return 'bg-gray-800/80 border-gray-600/50 text-gray-300';
    }
    if (nodeKind === 'data') {
      return 'bg-sky-950/80 border-sky-500/50 text-sky-200';
    }

    // Resource: colour by action
    if (selected) return 'bg-gray-900 border-blue-500 ring-4 ring-blue-500/30 text-white';
    switch (action) {
      case 'create': return 'bg-emerald-950/80 border-emerald-500 text-white';
      case 'delete': return 'bg-red-950/80 border-red-500 text-white';
      case 'update': return 'bg-amber-950/80 border-amber-500 text-white';
      case 'replace': return 'bg-orange-950/80 border-orange-400 text-white';
      default: return 'bg-gray-900/80 border-white/15 text-white/80';
    }
  };

  // ── Service icon ───────────────────────────────────────────────────────────
  const getServiceIcon = () => {
    // Non-resource kinds
    if (nodeKind === 'variable') return <Variable className="w-5 h-5 text-indigo-400" />;
    if (nodeKind === 'provider') return <Cloud className="w-5 h-5 text-teal-400" />;
    if (nodeKind === 'output') return <FileOutput className="w-5 h-5 text-yellow-400" />;
    if (nodeKind === 'local') return <Hash className="w-5 h-5 text-gray-400" />;
    if (nodeKind === 'data') return <Database className="w-5 h-5 text-sky-400" />;

    // AWS service icon lookup
    const rt: string = resourceType ?? '';
    let iconSrc: string | null = null;

    // Compute
    if (rt.includes('instance') || rt.includes('ami')) iconSrc = '/aws-icon/Compute/EC2.svg';
    else if (rt.includes('autoscaling')) iconSrc = '/aws-icon/Compute/EC2-Auto-Scaling.svg';
    else if (rt.includes('lambda')) iconSrc = '/aws-icon/Compute/Lambda.svg';
    else if (rt.includes('ecs')) iconSrc = '/aws-icon/Containers/Elastic-Container-Service.svg';
    else if (rt.includes('eks')) iconSrc = '/aws-icon/Containers/Elastic-Kubernetes-Service.svg';
    else if (rt.includes('ecr')) iconSrc = '/aws-icon/Containers/Elastic-Container-Registry.svg';
    // Storage
    else if (rt.includes('s3_bucket')) iconSrc = '/aws-icon/Storage/Simple-Storage-Service.svg';
    else if (rt.includes('glacier')) iconSrc = '/aws-icon/Storage/Simple-Storage-Service-Glacier.svg';
    else if (rt.includes('ebs_volume')) iconSrc = '/aws-icon/Storage/Elastic-Block-Store.svg';
    else if (rt.includes('efs')) iconSrc = '/aws-icon/Storage/EFS.svg';
    // Database
    else if (rt.includes('db_') || rt.includes('rds')) iconSrc = '/aws-icon/Database/RDS.svg';
    else if (rt.includes('dynamodb')) iconSrc = '/aws-icon/Database/DynamoDB.svg';
    else if (rt.includes('elasticache')) iconSrc = '/aws-icon/Database/ElastiCache.svg';
    // Network
    else if (rt === 'aws_vpc' || rt.includes('vpc_peering_connection')) iconSrc = '/aws-icon/Networking-Content-Delivery/Virtual-Private-Cloud.svg';
    else if (rt.includes('vpc_endpoint')) iconSrc = '/aws-icon/Networking-Content-Delivery/PrivateLink.svg';
    else if (rt.includes('route53')) iconSrc = '/aws-icon/Networking-Content-Delivery/Route-53.svg';
    else if (rt.includes('cloudfront')) iconSrc = '/aws-icon/Networking-Content-Delivery/CloudFront.svg';
    else if (rt.includes('lb') || rt.includes('alb') || rt.includes('elb')) iconSrc = '/aws-icon/Networking-Content-Delivery/Elastic-Load-Balancing.svg';
    // Security
    else if (rt.includes('iam_role') || rt.includes('iam_policy') || rt.includes('iam_user') || rt.includes('iam_instance_profile')) iconSrc = '/aws-icon/Security-Identity-Compliance/Identity-and-Access-Management.svg';
    else if (rt.includes('cognito')) iconSrc = '/aws-icon/Security-Identity-Compliance/Cognito.svg';
    else if (rt.includes('kms')) iconSrc = '/aws-icon/Security-Identity-Compliance/Key-Management-Service.svg';
    else if (rt.includes('secretsmanager')) iconSrc = '/aws-icon/Security-Identity-Compliance/Secrets-Manager.svg';
    else if (rt.includes('cert')) iconSrc = '/aws-icon/Security-Identity-Compliance/Certificate-Manager.svg';
    else if (rt.includes('waf')) iconSrc = '/aws-icon/Security-Identity-Compliance/WAF.svg';
    // Integration / Messaging
    else if (rt.includes('api_gateway') || rt.includes('apigateway')) iconSrc = '/aws-icon/App-Integration/API-Gateway.svg';
    else if (rt.includes('sns')) iconSrc = '/aws-icon/App-Integration/Simple-Notification-Service.svg';
    else if (rt.includes('sqs')) iconSrc = '/aws-icon/App-Integration/Simple-Queue-Service.svg';
    // Management
    else if (rt.includes('cloudwatch')) iconSrc = '/aws-icon/Management-Governance/CloudWatch.svg';
    else if (rt.includes('trail')) iconSrc = '/aws-icon/Management-Governance/CloudTrail.svg';
    else if (rt.includes('networkfirewall')) iconSrc = '/aws-icon/Security-Identity-Compliance/Network-Firewall.svg';
    else if (rt.includes('bedrockagentcore') || rt.includes('bedrock')) iconSrc = '/aws-icon/Machine-Learning/Bedrock.svg';

    if (iconSrc) {
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={iconSrc} alt={rt} className="w-6 h-6 object-contain" />;
    }

    // Structural fallbacks
    if (rt.includes('vpc') || rt.includes('subnet')) return <Network className="w-5 h-5 text-purple-400" />;
    if (rt.includes('route_table')) return <Map className="w-5 h-5 text-purple-400" />;
    if (rt.includes('gateway') || rt.includes('eip')) return <Waypoints className="w-5 h-5 text-purple-400" />;
    if (rt.includes('security_group')) return <Shield className="w-5 h-5 text-red-400" />;

    return <Component className="w-5 h-5 text-gray-500" />;
  };

  // ── Kind pill ──────────────────────────────────────────────────────────────
  const kindPill = () => {
    if (nodeKind === 'variable') return { label: 'var', color: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' };
    if (nodeKind === 'provider') return { label: 'provider', color: 'bg-teal-500/20 text-teal-300 border-teal-500/30' };
    if (nodeKind === 'output') return { label: 'output', color: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30' };
    if (nodeKind === 'local') return { label: 'local', color: 'bg-gray-500/20 text-gray-300 border-gray-500/30' };
    if (nodeKind === 'data') return { label: 'data', color: 'bg-sky-500/20 text-sky-300 border-sky-500/30' };
    return null;
  };

  const pill = kindPill();

  return (
    <div
      className={clsx(
        'relative px-3 py-2 shadow-lg rounded-xl border min-w-[190px] max-w-[260px] transition-all duration-200',
        getCardStyle(),
        isDimmed && 'opacity-30 grayscale scale-95',
        isHighlighted && 'scale-105 shadow-2xl z-50',
        selected && 'ring-4 ring-blue-500/30',
      )}
    >
      {/* Module badge */}
      {moduleName && (
        <div className="absolute -top-3 left-2 bg-purple-900/90 text-purple-300 text-[9px] px-2 py-0.5 rounded-full border border-purple-500/40 font-semibold tracking-wide z-10 max-w-[90%] truncate shadow-sm">
          {moduleName}
        </div>
      )}

      <Handle type="target" position={Position.Left} className="!bg-white/30 !border-white/20 !w-2 !h-2" />

      <div className="flex items-center gap-2">
        {/* Service icon */}
        <div className="flex-shrink-0 p-1.5 bg-black/20 rounded-lg border border-white/10">
          {getServiceIcon()}
        </div>

        {/* Labels */}
        <div className="flex-1 min-w-0">
          {/* Kind pill (for non-resource nodes) */}
          {pill && (
            <span className={clsx('inline-block text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border mb-0.5', pill.color)}>
              {pill.label}
            </span>
          )}
          <div className="text-[10px] text-white/40 font-mono truncate leading-tight">
            {resourceType}
          </div>
          <div className="text-xs font-semibold truncate leading-tight">
            {label}
          </div>
        </div>

        {/* Action icon */}
        <div className="flex-shrink-0 ml-1">
          {getActionIcon()}
        </div>
      </div>

      <Handle type="source" position={Position.Right} className="!bg-white/30 !border-white/20 !w-2 !h-2" />
    </div>
  );
};

export default memo(CustomNode);
