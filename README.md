# Terraform Visualizer

A Next.js web application for visualizing Terraform infrastructure — upload your plan JSON and graph DOT files to explore resources, dependency trees, and planned changes in an interactive diagram.

![Terraform Visualizer Preview](preview.png)

---

## 🚀 Key Features

### 1. Dual-File Upload
- **JSON + DOT Mode (Recommended):** Upload both a Terraform plan JSON file (`lab.json`) and a Terraform graph DOT file (`lab.dot`). The DOT file is parsed as the **authoritative dependency graph** — it comes directly from Terraform's own graph engine and is far more accurate than inferring edges from the JSON plan.
- **JSON-Only Mode (Fallback):** Upload just the plan JSON for backward-compatible operation. Dependencies are inferred from `configuration` expressions and `depends_on` blocks.
- A **mode badge** in the diagram toolbar shows which mode is active.

### 2. Interactive Diagram
- **Node Diagram:** Visualizes resources and their relationships using [React Flow](https://reactflow.dev/). The layout is automatically managed via a Directed Acyclic Graph engine (`dagre`).
- **Interactive Connections:** Click any resource node to automatically highlight it and its direct upstream (dependencies) and downstream (dependents) resources, while dimming the rest of the canvas. Click the canvas background to reset.
- **Smart Search & Center:** Quickly find resources by label, type, address, or module name. Selecting a result automatically centers and zooms the canvas onto the target node.
- **Navigation Controls:** Includes built-in zoom controls, fit-to-view, and an interactive minimap with action/kind-aware colour coding.

### 3. Node Types & Filtering
- **Resource nodes** (`aws_*`, `data.*`, etc.) are colour-coded by planned action (create → green, delete → red, update → amber, replace → orange, read → sky, no-op → gray).
- **Variable nodes** (indigo), **Provider nodes** (teal), **Output nodes** (yellow), **Local nodes** (gray), and **Meta nodes** are all rendered with distinct styles and icons.
- A **Filters panel** (top-right of diagram) lets you toggle node type visibility (Variables, Providers, Outputs, Locals, Meta nodes) and action types (Create, Update, Delete, Replace, Read, No-op).
- **"Changes Only" Toggle:** Instantly hide all `no-op` (unchanged) resources with a single click to focus purely on planned changes. Group nodes are automatically hidden when all their children are filtered out.

### 4. Module & Resource Grouping
- **Structure-based Clusters:** Resources are grouped into cluster nodes based on their parent Terraform module path.
- **Official AWS Icons:** Automatically maps AWS resource types to official AWS service icons (EC2, Lambda, ECS, EKS, ECR, S3, RDS, DynamoDB, VPC, VPC Endpoint/PrivateLink, Route 53, CloudFront, API Gateway, IAM, Cognito, KMS, Secrets Manager, WAF, SNS, SQS, CloudWatch, CloudTrail, Network Firewall, Bedrock AgentCore, and more).
- **Fallbacks:** Uses structured Lucide icons for common networking/security resources (subnets, route tables, security groups) and falls back to a generic component icon for unmapped types.

### 5. Resizable Detail Panel
- **Interactive Details:** Click any resource to open a detail drawer on the left side of the screen.
- **Drag-to-Resize:** Dynamically adjust the panel width (between 300px and 1200px) by grabbing the resizer handle.
- **Target Commands:** Instantly copies ready-to-run `terraform apply -target='...'` and `terraform destroy -target='...'` commands.
- **Structured Overview:** View essential attributes (Type, Name, Provider, Actions, ARN) at a glance.
- **Attribute Changes Diff:** View attribute-level changes between `before` and `after` configurations:
  - Additions (`+`), deletions (`-`), and updates (`~`) are highlighted with distinct colors.
  - Search filter lets you quickly find specific attributes by name.
  - A toggle allows revealing unchanged attributes for reference.
  - Quick-copy buttons let you copy individual attribute values on hover.
- **Interactive Raw JSON:** Explore the complete raw JSON representation with automatic formatting and quick-copy support.
- **DOT-only nodes:** Nodes found in the DOT graph but absent from the plan (e.g. data sources, unchanged resources) display gracefully without plan data.

---

## 🛠 Tech Stack

- **Framework:** [Next.js](https://nextjs.org) 16 (App Router, Standalone Mode)
- **UI Library:** React 19
- **Styling:** Tailwind CSS v4 (with PostCSS)
- **Visualization:** `reactflow` + `dagre` (Graph Layout)
- **Icons:** `lucide-react`
- **Runtime:** Node.js 22 (Alpine 3.21 minimal runner)

---

## 📁 Project Structure

- `src/app/` — Next.js App Router entry point
  - [page.tsx](src/app/page.tsx): Main dashboard — manages file state, dispatches to the right parser, renders upload or diagram view.
  - [globals.css](src/app/globals.css): Global dark theme and React Flow overrides.
- `src/components/` — Reusable React components
  - [FileUpload.tsx](src/components/FileUpload.tsx): Dual-zone drag-and-drop upload for JSON and DOT files with status badges and a Visualize button.
  - [Diagram.tsx](src/components/Diagram.tsx): React Flow canvas, dagre layout engine, node-kind filter panel, and search.
  - [CustomNode.tsx](src/components/CustomNode.tsx): Resource/variable/provider/output/local node design with AWS icons and highlight animations.
  - [GroupNode.tsx](src/components/GroupNode.tsx): Parent module cluster nodes.
  - [ResourceDetails.tsx](src/components/ResourceDetails.tsx): Resizable panel with commands, overview table, and raw JSON viewer.
- `src/lib/` — Core utilities
  - [parseDot.ts](src/lib/parseDot.ts): **New.** Parses Terraform graph DOT text into typed nodes and edges. Strips `[root]` prefixes and `(expand)` suffixes; infers node kinds from shape attributes and address patterns.
  - [parsePlan.ts](src/lib/parsePlan.ts): `parsePlanWithDot()` (DOT-driven, primary path) and `parsePlan()` (JSON-only, backward-compatible fallback).

---

## 🚀 Getting Started

> [!IMPORTANT]
> This repository uses **pnpm** exclusively as its package manager. Do not use `npm` or `yarn` to install dependencies, as they generate redundant lockfiles (such as `package-lock.json`) which have been removed to prevent version conflicts.

### Option A: Local Development

Install dependencies:

```bash
pnpm install
```

Run the development server:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Option B: Docker Container

This project uses a multi-stage production-optimized `Dockerfile` using Next.js standalone mode and a minimal `alpine:3.21` runner with only the Node.js runtime installed (omitting npm, yarn, and corepack) to reduce the container size to under 190MB.

Build the image (specify the platform corresponding to your host architecture, e.g., `linux/arm64` for Apple Silicon or `linux/amd64` for Intel):

```bash
# Build the image (example for Apple Silicon/ARM64)
docker build --no-cache --platform linux/arm64 -t terraform-gui .

# Run the container
docker run -p 3000:3000 terraform-gui
```

### Option C: Docker Compose

```bash
docker compose up -d
```

Open [http://localhost:3000](http://localhost:3000) once the container is ready.

---

## 📖 Usage

### Step 1 — Generate the files

In your Terraform workspace directory, run:

```bash
# Generate the plan
terraform plan -out lab.tfplan -var-file tfvars/lab.tfvar

# Export plan as JSON (resource changes + configuration)
terraform show -json lab.tfplan > lab.json

# Export dependency graph as DOT (authoritative edge data)
terraform graph -plan=lab.tfplan > lab.dot
```

### Step 2 — Upload

Open **Terraform Visualizer** and upload both files using the dual-zone upload screen:

| Zone | File | Purpose |
|------|------|---------|
| **JSON** (required) | `lab.json` | Resource change actions, before/after state, provider info |
| **DOT** (recommended) | `lab.dot` | Accurate dependency edges from Terraform's own graph engine |

Click **Visualize** once both files are loaded.

### Step 3 — Explore

- **Click a node** to open the detail panel and highlight its direct dependencies/dependents.
- **Use the search bar** (top-right) to jump to any resource by name, type, address, or module.
- **Use the Filters panel** to show or hide Variables, Providers, Outputs, Locals, and Meta nodes.
- **Drag the detail panel** resizer handle to adjust its width.
- **Click the canvas** to clear any selection highlight.
