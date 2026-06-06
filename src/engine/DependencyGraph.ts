import { tokenize, getCellsInRange } from './FormulaParser'

/**
 * Extract all cell references from a formula string (including expanding ranges)
 */
export function extractFormulaDependencies(formula: string): string[] {
  if (!formula.startsWith('=')) return []
  try {
    const expr = formula.slice(1).trim()
    const tokens = tokenize(expr)
    const deps = new Set<string>()

    tokens.forEach((t) => {
      if (t.type === 'CELL') {
        deps.add(t.value)
      } else if (t.type === 'RANGE') {
        const cells = getCellsInRange(t.value)
        cells.forEach((c) => deps.add(c))
      }
    })

    return Array.from(deps)
  } catch {
    return [] // Malformed formulas return no dependencies
  }
}

export class DependencyGraph {
  // Map of cell name -> set of cells it references (e.g. A1 depends on B1, C1)
  private dependencies = new Map<string, Set<string>>()

  // Map of cell name -> set of cells that reference it (e.g. B1 has dependents A1)
  private dependents = new Map<string, Set<string>>()

  constructor() {}

  /**
   * Clear the entire graph state
   */
  clear() {
    this.dependencies.clear()
    this.dependents.clear()
  }

  /**
   * Add a single directed dependency link
   */
  addDependency(cellKey: string, dependencyKey: string) {
    // Avoid self-references in graph logic (will be caught as circular, but safe to skip)
    if (cellKey === dependencyKey) return

    if (!this.dependencies.has(cellKey)) {
      this.dependencies.set(cellKey, new Set())
    }
    this.dependencies.get(cellKey)!.add(dependencyKey)

    if (!this.dependents.has(dependencyKey)) {
      this.dependents.set(dependencyKey, new Set())
    }
    this.dependents.get(dependencyKey)!.add(cellKey)
  }

  /**
   * Remove all dependency links originating from a cell
   */
  removeDependencies(cellKey: string) {
    const deps = this.dependencies.get(cellKey)
    if (!deps) return

    deps.forEach((depKey) => {
      const dependentsSet = this.dependents.get(depKey)
      if (dependentsSet) {
        dependentsSet.delete(cellKey)
        if (dependentsSet.size === 0) {
          this.dependents.delete(depKey)
        }
      }
    })

    this.dependencies.delete(cellKey)
  }

  /**
   * Update dependencies for a cell (remove old, add new ones)
   */
  updateDependencies(cellKey: string, formula: string) {
    this.removeDependencies(cellKey)
    const newDeps = extractFormulaDependencies(formula)
    newDeps.forEach((depKey) => {
      this.addDependency(cellKey, depKey)
    })
  }

  /**
   * Check if a cell is involved in any circular reference loop.
   * Runs a Depth-First Search (DFS) detecting back-edges.
   */
  hasCircularDependency(startKey: string): boolean {
    const visited = new Set<string>()
    const stack = new Set<string>()

    const dfs = (node: string): boolean => {
      visited.add(node)
      stack.add(node)

      const deps = this.dependencies.get(node)
      if (deps) {
        for (const dep of deps) {
          if (!visited.has(dep)) {
            if (dfs(dep)) return true
          } else if (stack.has(dep)) {
            return true // Found cycle!
          }
        }
      }

      stack.delete(node)
      return false
    }

    return dfs(startKey)
  }

  /**
   * Finds all nodes that directly or indirectly depend on the startKey.
   */
  getTransitiveDependents(startKey: string): Set<string> {
    const visited = new Set<string>()

    const dfs = (node: string) => {
      const children = this.dependents.get(node)
      if (children) {
        children.forEach((child) => {
          if (!visited.has(child)) {
            visited.add(child)
            dfs(child)
          }
        })
      }
    }

    dfs(startKey)
    return visited
  }

  /**
   * Sorts the given set of affected cells topologically so they can be evaluated in order.
   * Throws an error if a cycle is found.
   */
  getTopologicalSort(affectedCells: Set<string>): string[] {
    const visited = new Set<string>()
    const visiting = new Set<string>()
    const order: string[] = []

    const dfs = (node: string) => {
      if (visiting.has(node)) {
        throw new Error('CIRCULAR_REF')
      }
      if (visited.has(node)) return

      visiting.add(node)

      const deps = this.dependencies.get(node)
      if (deps) {
        deps.forEach((dep) => {
          // We only trace dependencies that are part of our evaluation subgraph
          if (affectedCells.has(dep)) {
            dfs(dep)
          }
        })
      }

      visiting.delete(node)
      visited.add(node)
      order.push(node)
    }

    // Traverse all affected nodes
    affectedCells.forEach((node) => {
      if (!visited.has(node)) {
        dfs(node)
      }
    })

    // DFS post-order returns dependencies first, so it's already in the evaluation order.
    // e.g., if A1 -> B1 -> C1, then topological evaluation order is: A1, B1, C1.
    // Let's verify: if C1 depends on B1, C1 is evaluated after B1.
    // In our DFS: dfs(C1) calls dfs(B1) calls dfs(A1).
    // Post-order push: A1 gets pushed first, then B1, then C1.
    // Order becomes: [A1, B1, C1]. This is exactly the topological evaluation order!
    return order
  }
}
