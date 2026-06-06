import { describe, it, expect, beforeEach } from 'vitest'
import { evaluateFormula, getCellsInRange } from '../engine/FormulaParser'
import { store } from '../engine/SpreadsheetStore'

describe('Spreadsheet Regression Tests', () => {
  beforeEach(() => {
    store.reset()
  })

  describe('Deep Dependency Propagation (Chaining)', () => {
    it('should propagate values correctly down a long chain of dependents', () => {
      // Set up: A1 -> B1 -> C1 -> D1 -> E1 -> F1
      store.setSelectedCell({ row: 0, col: 0 }) // A1
      store.setEditValue('10')
      store.commitEdit()

      store.setSelectedCell({ row: 0, col: 1 }) // B1
      store.setEditValue('=A1+1')
      store.commitEdit()

      store.setSelectedCell({ row: 0, col: 2 }) // C1
      store.setEditValue('=B1*2')
      store.commitEdit()

      store.setSelectedCell({ row: 0, col: 3 }) // D1
      store.setEditValue('=C1-5')
      store.commitEdit()

      store.setSelectedCell({ row: 0, col: 4 }) // E1
      store.setEditValue('=D1/2')
      store.commitEdit()

      store.setSelectedCell({ row: 0, col: 5 }) // F1
      store.setEditValue('=E1+100')
      store.commitEdit()

      // Initial check:
      // A1 = 10
      // B1 = 11
      // C1 = 22
      // D1 = 17
      // E1 = 8.5
      // F1 = 108.5
      expect(store.getCell('F1').value).toBe('108.5')

      // Modify source node A1 to 20
      store.setSelectedCell({ row: 0, col: 0 }) // A1
      store.setEditValue('20')
      store.commitEdit()

      // Chain should update:
      // A1 = 20
      // B1 = 21
      // C1 = 42
      // D1 = 37
      // E1 = 18.5
      // F1 = 118.5
      expect(store.getCell('F1').value).toBe('118.5')
      expect(store.getCell('C1').value).toBe('42')
    })
  })

  describe('Formula Syntax and Precedence Edge Cases', () => {
    const mockResolver = (cellKey: string): number => {
      if (cellKey === 'A1') return 5
      return 0
    }

    it('should respect complex mathematical operator precedence', () => {
      // 5 + 3 * -2 - 10 / (2 + 3) => 5 + (-6) - 10 / 5 => -1 - 2 => -3
      expect(evaluateFormula('=5 + 3 * -2 - 10 / (2 + 3)', mockResolver)).toBe(-3)
      
      // -5 * -2 + 3 * (4 / (1 + 1)) => 10 + 3 * (4 / 2) => 10 + 3 * 2 => 10 + 6 => 16
      expect(evaluateFormula('=-5 * -2 + 3 * (4 / (1 + 1))', mockResolver)).toBe(16)
    })

    it('should throw SYNTAX_ERROR on missing parenthesis or operators', () => {
      expect(() => evaluateFormula('=SUM(A1:A2', mockResolver)).toThrow('SYNTAX_ERROR')
      expect(() => evaluateFormula('=5 + * 2', mockResolver)).toThrow('SYNTAX_ERROR')
      expect(() => evaluateFormula('=A1 B1', mockResolver)).toThrow('SYNTAX_ERROR')
    })

    it('should handle lowercase formulas and cell references', () => {
      // Lowercase "=sum(a1:a1)" -> "=SUM(A1:A1)"
      const mockStoreResolver = (_key: string, _strict: boolean) => 10
      expect(evaluateFormula('=sum(a1:a1)', mockStoreResolver)).toBe(10)
      expect(evaluateFormula('=a1*2', mockStoreResolver)).toBe(20)
    })
  })

  describe('Cycle Detection Edge Cases', () => {
    it('should handle large cycle loops gracefully', () => {
      // A1 -> B1 -> C1 -> D1 -> A1
      store.setSelectedCell({ row: 0, col: 0 }) // A1
      store.setEditValue('=B1')
      store.commitEdit()

      store.setSelectedCell({ row: 0, col: 1 }) // B1
      store.setEditValue('=C1')
      store.commitEdit()

      store.setSelectedCell({ row: 0, col: 2 }) // C1
      store.setEditValue('=D1')
      store.commitEdit()

      store.setSelectedCell({ row: 0, col: 3 }) // D1
      store.setEditValue('=A1')
      store.commitEdit()

      // All cells in the cycle must reflect circular dependency
      expect(store.getCell('A1').value).toBe('CIRCULAR REF')
      expect(store.getCell('B1').value).toBe('CIRCULAR REF')
      expect(store.getCell('C1').value).toBe('CIRCULAR REF')
      expect(store.getCell('D1').value).toBe('CIRCULAR REF')

      // Breaking the cycle: Set D1 to a raw number
      store.setSelectedCell({ row: 0, col: 3 }) // D1
      store.setEditValue('100')
      store.commitEdit()

      // The cycle should resolve and propagate values:
      // D1 = 100
      // C1 = D1 = 100
      // B1 = C1 = 100
      // A1 = B1 = 100
      expect(store.getCell('D1').value).toBe('100')
      expect(store.getCell('C1').value).toBe('100')
      expect(store.getCell('B1').value).toBe('100')
      expect(store.getCell('A1').value).toBe('100')
    })
  })

  describe('Range Coordinates Resolution Edge Cases', () => {
    it('should resolve ranges with inverted coordinates correctly', () => {
      // Range start and end coordinates can be inverted (e.g. B2:A1 instead of A1:B2)
      const rangeInverted = getCellsInRange('B2:A1')
      expect(rangeInverted).toContain('A1')
      expect(rangeInverted).toContain('B1')
      expect(rangeInverted).toContain('A2')
      expect(rangeInverted).toContain('B2')
      expect(rangeInverted.length).toBe(4)
    })

    it('should ignore non-numeric cells inside aggregates but propagate errors', () => {
      store.setSelectedCell({ row: 0, col: 0 }) // A1
      store.setEditValue('10')
      store.commitEdit()

      store.setSelectedCell({ row: 0, col: 1 }) // B1 (Text cell)
      store.setEditValue('Non-Numeric Text')
      store.commitEdit()

      store.setSelectedCell({ row: 0, col: 2 }) // C1 (Empty cell)
      store.setEditValue('')
      store.commitEdit()

      store.setSelectedCell({ row: 0, col: 3 }) // D1 (Formula cell)
      store.setEditValue('=SUM(A1:C1)')
      store.commitEdit()

      // SUM should sum A1 (10) and ignore B1 and C1. Should yield 10.
      expect(store.getCell('D1').value).toBe('10')

      // Now set B1 to an error value (division by zero)
      store.setSelectedCell({ row: 0, col: 1 }) // B1
      store.setEditValue('=10/0')
      store.commitEdit()

      expect(store.getCell('B1').value).toBe('#DIV/0!')

      // SUM should propagate the division error!
      store.setSelectedCell({ row: 0, col: 3 }) // D1
      store.setEditValue('=SUM(A1:C1)')
      store.commitEdit()

      expect(store.getCell('D1').value).toBe('#DIV/0!')
    })
  })

  describe('Severing Dependencies', () => {
    it('should sever dependency links when a formula is overwritten by a static value', () => {
      store.setSelectedCell({ row: 0, col: 0 }) // A1
      store.setEditValue('50')
      store.commitEdit()

      store.setSelectedCell({ row: 0, col: 1 }) // B1
      store.setEditValue('=A1+10')
      store.commitEdit()

      expect(store.getCell('B1').value).toBe('60')

      // Overwrite B1 with static text
      store.setSelectedCell({ row: 0, col: 1 }) // B1
      store.setEditValue('Static value')
      store.commitEdit()

      expect(store.getCell('B1').value).toBe('Static value')

      // Change A1. B1 should NOT recalculate or change because it no longer depends on A1
      store.setSelectedCell({ row: 0, col: 0 }) // A1
      store.setEditValue('100')
      store.commitEdit()

      expect(store.getCell('B1').value).toBe('Static value')
    })
  })
})
