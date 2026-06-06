# Interactive Spreadsheet Engine

A premium, high-performance, interactive spreadsheet application built in **React 19**, **TypeScript**, and **Tailwind CSS v4** featuring a robust formula evaluation engine, dynamic dependency tracking, and keyboard-driven navigation.

## Table of Contents
1. [Features](#features)
2. [Architecture Overview](#architecture-overview)
3. [Formula Parsing & Evaluation Strategy](#formula-parsing--evaluation-strategy)
4. [Dependency Tracking & Topological Sorting](#dependency-tracking--topological-sorting)
5. [Performance Optimization Techniques](#performance-optimization-techniques)
6. [Assumptions Made & Limitations](#assumptions-made--limitations)
7. [Getting Started](#getting-started)
8. [Testing](#testing)

---

## Features
- **Grid Rendering & Virtualization**: Efficiently handles $26 \times 100$ cells (and scales beyond) using 2D virtualized scrolling.
- **Formula Support**: Parsed via a custom recursive descent evaluator. Supports basic arithmetic operators (`+`, `-`, `*`, `/`), cell references (e.g. `=A1`), and range aggregate functions:
  - `=SUM(A1:A10)`
  - `=AVERAGE(B1:B5)`
- **Dynamic Dependency Tracking**: Automatic cascading updates triggered on cell change.
- **Cycle Detection**: Statically identifies circular loops (e.g. `A1 = B1` & `B1 = A1`) and marks involved cells with a `CIRCULAR REF` error indicator.
- **Keyboard Navigation**: Arrows, Tab/Shift+Tab, Enter/Shift+Enter selection control. Auto-scrolls active cells into view.
- **Premium UI / UX**: Modern dark theme with styled formula bars, coordinate displays, header highlights, and diagnostic drawer help guides.

---

## Architecture Overview
The application adheres to a strict **separation of concerns** between the state/computation layer and the UI rendering layer.

```
+--------------------------+
|  [React View Components]  |
|        (UI Layer)        |
+------------+-------------+
             |
             | Subscribes to cell keys (e.g. A1)
             v
+------------+-------------+
|    [SpreadsheetStore]    |
|       (State Store)      |
+------+-------------+-----+
       |             |
       | Delegates   | Evaluates
       | deps        | formulas
       v             v
+------+-----+ +-----+-----+
| Dependency | |  Formula  |
|   Graph    | |  Parser   |
+------------+ +-----------+
```

1. **State Store (`src/engine/SpreadsheetStore.ts`)**: Represents the central reactive manager. Cells data is held in standard Map objects. Updates are propagated to specific React components using custom Pub/Sub subscriptions bound to React's native `useSyncExternalStore` hooks.
2. **Formula Parser (`src/engine/FormulaParser.ts`)**: Pure tokenization and recursive expression evaluator. Handles operators precedence, parentheses, range bounds expansion, and floating math.
3. **Dependency Graph (`src/engine/DependencyGraph.ts`)**: Manages cell reference directed edges. Detects loop structures and returns topological evaluation paths.

---

## Formula Parsing & Evaluation Strategy
The parser splits calculations into:
1. **Tokenization**: Breaking formulas into lexical categories: `NUMBER`, `CELL`, `RANGE`, `FUNCTION`, `OP`, `LPAREN`, `RPAREN`, `COMMA`.
2. **Recursive Descent Parser**: Evaluates operators in order of precedence:
   - Primary: Parenthesis `()`, Unary `-`/`+`, Numbers, Cell values, and Aggregate functions.
   - Multiplication/Division: `*`, `/` (checks for division by zero, returning `#DIV/0!`).
   - Addition/Subtraction: `+`, `-`.
3. **Strict vs. Non-Strict Resolution**:
   - Math expressions (e.g., `=A1 + 10`) evaluate cells in **Strict Mode**. If `A1` contains text rather than a number, it halts and throws a `#VALUE!` error.
   - Aggregate functions (e.g., `=SUM(A1:A10)`) evaluate cell ranges in **Non-Strict Mode**. Blank cells or cells containing text strings are ignored, matching Excel behavior.

---

## Dependency Tracking & Topological Sorting
To ensure fast updates and correct evaluation orders, we implement an explicit **Directed Dependency Graph**:
1. **Dependency Extraction**: When a formula is committed (e.g. `=A1 + SUM(B1:B3)`), we tokenize it to find all cell references (`A1`, `B1`, `B2`, `B3`).
2. **Graph Updates**: Old dependency links are pruned, and new directed edges are added.
3. **Topological Sort**: If `A1` is edited, we fetch its transitive dependents (e.g., `B1` depends on `A1`, `C1` depends on `B1`). We sort the affected subgraph topologically using a Depth-First Search post-order algorithm.
   - This ensures `B1` is calculated *before* `C1` evaluates, avoiding stale or out-of-order references.
4. **Cycle Resolution**: If the topological sorter catches a cycle, the store runs a cycle-check on each affected node and displays `CIRCULAR REF` inside all cyclic cells.

---

## Performance Optimization Techniques
1. **Fine-Grained Subscriptions**: Standard state managers trigger global re-renders on every keystroke. By binding each cell component directly to its coordinate key using `useSyncExternalStore`, editing cell `A1` only re-renders `A1` and its direct dependents.
2. **2D Virtualization**: We virtualize rows and columns using `@tanstack/react-virtual`, rendering only visible cells (~300 nodes out of 2,600+).
3. **Evaluation Caching (Memoization)**: During topological calculations, evaluations are cached. If multiple formulas reference the same intermediate cell, it is evaluated exactly once per sweep transaction.

---

## Assumptions Made & Limitations
- **Case Insensitivity**: Cell references (e.g. `a1`, `A1`) and function names (`sum`, `SUM`) are fully normalized to uppercase.
- **Dynamic Sizing**: Grid supports custom initialization row and column numbers (defaulting to 26 × 100).
- **Aggregate Ignores Text**: Aggregate functions ignore text cells, but if a referenced cell contains a hard formula error (e.g., `#DIV/0!`), it propagates.
- **Copy-Paste**: In line with notes, advanced multi-cell styled copying and formatting was omitted to focus on high-fidelity performance.

---

## Getting Started

### Prerequisites
- Node.js (v18 or higher)
- npm

### Installation
Clone or navigate to the workspace directory and install dependencies:
```bash
npm install
```

### Running Locally (Dev Server)
Launch the development server:
```bash
npm run dev
```

### Production Build
Create the production bundle:
```bash
npm run build
```

---

## Testing
Run the comprehensive test suite verifying the parser, topological dependency sorts, cycle detection, and store calculations:
```bash
npm run test
```
All unit tests run in headless speed mode under Vitest.
