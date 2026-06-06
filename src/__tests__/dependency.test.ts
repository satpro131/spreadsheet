import { describe, it, expect, beforeEach } from 'vitest'
import { DependencyGraph, extractFormulaDependencies } from '../engine/DependencyGraph'

describe('Dependency Graph Unit Tests', () => {
  let graph: DependencyGraph

  beforeEach(() => {
    graph = new DependencyGraph()
  })

  describe('extractFormulaDependencies', () => {
    it('should extract cell references correctly', () => {
      const deps = extractFormulaDependencies('=A1 + B2 * 3')
      expect(deps).toContain('A1')
      expect(deps).toContain('B2')
      expect(deps.length).toBe(2)
    })

    it('should expand and extract range references correctly', () => {
      const deps = extractFormulaDependencies('=SUM(A1:B2)')
      expect(deps).toContain('A1')
      expect(deps).toContain('B1')
      expect(deps).toContain('A2')
      expect(deps).toContain('B2')
      expect(deps.length).toBe(4)
    })

    it('should return empty array for non-formula text', () => {
      const deps = extractFormulaDependencies('Hello World')
      expect(deps.length).toBe(0)
    })
  })

  describe('Graph Mechanics', () => {
    it('should record dependencies and dependents correctly', () => {
      graph.updateDependencies('B1', '=A1 + 5')
      
      const dependentsOfA1 = graph.getTransitiveDependents('A1')
      expect(dependentsOfA1).toContain('B1')
      expect(dependentsOfA1.size).toBe(1)
    })

    it('should find transitive dependents', () => {
      // B1 depends on A1, C1 depends on B1.
      graph.updateDependencies('B1', '=A1 + 5')
      graph.updateDependencies('C1', '=B1 * 2')

      const dependentsOfA1 = graph.getTransitiveDependents('A1')
      expect(dependentsOfA1).toContain('B1')
      expect(dependentsOfA1).toContain('C1')
      expect(dependentsOfA1.size).toBe(2)
    })

    it('should clear old dependencies when a formula changes', () => {
      graph.updateDependencies('B1', '=A1 + A2')
      expect(graph.getTransitiveDependents('A2')).toContain('B1')

      // Change formula of B1 to depend only on C1
      graph.updateDependencies('B1', '=C1 + 10')
      expect(graph.getTransitiveDependents('A2')).not.toContain('B1')
      expect(graph.getTransitiveDependents('C1')).toContain('B1')
    })

    it('should detect circular references', () => {
      // A1 depends on B1, B1 depends on A1.
      graph.updateDependencies('A1', '=B1')
      graph.updateDependencies('B1', '=A1')

      expect(graph.hasCircularDependency('A1')).toBe(true)
      expect(graph.hasCircularDependency('B1')).toBe(true)
    })

    it('should sort affected cells topologically', () => {
      // A1 changes.
      // B1 depends on A1, C1 depends on B1.
      // E1 depends on A1.
      graph.updateDependencies('B1', '=A1 + 1')
      graph.updateDependencies('C1', '=B1 + 2')
      graph.updateDependencies('E1', '=A1 + 3')

      const affected = graph.getTransitiveDependents('A1') // { B1, C1, E1 }
      const order = graph.getTopologicalSort(affected)

      // Evaluation order:
      // - B1 must be evaluated before C1
      // - E1 can be evaluated anytime relative to B1/C1, but must be after A1's change
      const bIndex = order.indexOf('B1')
      const cIndex = order.indexOf('C1')
      const eIndex = order.indexOf('E1')

      expect(bIndex).toBeGreaterThan(-1)
      expect(cIndex).toBeGreaterThan(-1)
      expect(eIndex).toBeGreaterThan(-1)

      expect(bIndex).toBeLessThan(cIndex) // B1 before C1!
    })
  })
})
