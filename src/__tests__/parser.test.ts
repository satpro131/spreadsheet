import { describe, it, expect } from 'vitest'
import { evaluateFormula, tokenize, getCellsInRange } from '../engine/FormulaParser'

describe('Formula Parser Unit Tests', () => {
  // Mock resolver for cell references
  const mockResolver = (cellKey: string, strict: boolean): number => {
    if (cellKey === 'A1') return 10
    if (cellKey === 'A2') return 20
    if (cellKey === 'B1') return 5
    if (cellKey === 'B2') return 0 // useful for division by zero
    if (cellKey === 'C1') return NaN // non-numeric cell

    if (strict && isNaN(Number(cellKey))) {
      throw new Error('VALUE_ERROR')
    }
    return 0
  }

  describe('Tokenizer', () => {
    it('should tokenize numbers, operators, and parenthesis', () => {
      const tokens = tokenize('1.5 + 2 * (3 - 4)')
      expect(tokens[0]).toEqual({ type: 'NUMBER', value: '1.5' })
      expect(tokens[1]).toEqual({ type: 'OP', value: '+' })
      expect(tokens[2]).toEqual({ type: 'NUMBER', value: '2' })
      expect(tokens[3]).toEqual({ type: 'OP', value: '*' })
      expect(tokens[4]).toEqual({ type: 'LPAREN', value: '(' })
      expect(tokens[8]).toEqual({ type: 'RPAREN', value: ')' })
    })

    it('should tokenize cell references and functions', () => {
      const tokens = tokenize('SUM(A1:A10) + B2')
      expect(tokens[0]).toEqual({ type: 'FUNCTION', value: 'SUM' })
      expect(tokens[1]).toEqual({ type: 'LPAREN', value: '(' })
      expect(tokens[2]).toEqual({ type: 'RANGE', value: 'A1:A10' })
      expect(tokens[3]).toEqual({ type: 'RPAREN', value: ')' })
      expect(tokens[4]).toEqual({ type: 'OP', value: '+' })
      expect(tokens[5]).toEqual({ type: 'CELL', value: 'B2' })
    })
  })

  describe('Range utilities', () => {
    it('should expand cell range coordinates correctly', () => {
      const range = getCellsInRange('A1:B3')
      expect(range).toEqual(['A1', 'B1', 'A2', 'B2', 'A3', 'B3'])
    })
  })

  describe('Evaluation', () => {
    it('should evaluate simple math correctly', () => {
      expect(evaluateFormula('=5 + 3 * 2', mockResolver)).toBe(11)
      expect(evaluateFormula('=(5 + 3) * 2', mockResolver)).toBe(16)
      expect(evaluateFormula('=-5 + 10', mockResolver)).toBe(5)
    })

    it('should resolve cell references in math', () => {
      expect(evaluateFormula('=A1 + A2', mockResolver)).toBe(30)
      expect(evaluateFormula('=A1 * B1 - 10', mockResolver)).toBe(40)
    })

    it('should throw error on division by zero', () => {
      expect(() => evaluateFormula('=A1 / B2', mockResolver)).toThrow('DIV_BY_ZERO')
    })

    it('should evaluate SUM aggregates correctly', () => {
      // A1 = 10, B1 = 5. SUM(A1:B1) -> 10 + 5 = 15
      expect(evaluateFormula('=SUM(A1:B1)', mockResolver)).toBe(15)
    })

    it('should evaluate AVERAGE aggregates correctly', () => {
      // A1 = 10, A2 = 20. AVERAGE(A1:A2) -> 15
      expect(evaluateFormula('=AVERAGE(A1:A2)', mockResolver)).toBe(15)
    })

    it('should support multiple arguments in function call', () => {
      // SUM(10, 20, 30) -> 60
      expect(evaluateFormula('=SUM(10, 20, 30)', mockResolver)).toBe(60)
    })
  })
})
