import { parseCellName, getCellName } from './utils'

export interface Token {
  type: 'NUMBER' | 'CELL' | 'RANGE' | 'FUNCTION' | 'OP' | 'LPAREN' | 'RPAREN' | 'COMMA' | 'EOF'
  value: string
}

/**
 * Tokenize a spreadsheet formula string
 */
export function tokenize(formula: string): Token[] {
  const tokens: Token[] = []
  let i = 0

  const isDigit = (c: string) => /[0-9]/.test(c)
  const isLetter = (c: string) => /[A-Za-z]/.test(c)

  while (i < formula.length) {
    const char = formula[i]

    // Skip whitespace
    if (/\s/.test(char)) {
      i++
      continue
    }

    if (char === '(') {
      tokens.push({ type: 'LPAREN', value: '(' })
      i++
      continue
    }

    if (char === ')') {
      tokens.push({ type: 'RPAREN', value: ')' })
      i++
      continue
    }

    if (char === ',') {
      tokens.push({ type: 'COMMA', value: ',' })
      i++
      continue
    }

    if (['+', '-', '*', '/'].includes(char)) {
      tokens.push({ type: 'OP', value: char })
      i++
      continue
    }

    // Number parsing (matches digits and decimals)
    if (isDigit(char) || char === '.') {
      let numStr = ''
      while (i < formula.length && (isDigit(formula[i]) || formula[i] === '.')) {
        numStr += formula[i]
        i++
      }
      tokens.push({ type: 'NUMBER', value: numStr })
      continue
    }

    // Alphabetic string parsing (Functions, Ranges, or Cells)
    if (isLetter(char)) {
      let str = ''
      while (
        i < formula.length &&
        (isLetter(formula[i]) || isDigit(formula[i]) || formula[i] === ':')
      ) {
        str += formula[i]
        i++
      }

      const upperStr = str.toUpperCase()

      // Function Names
      if (upperStr === 'SUM' || upperStr === 'AVERAGE') {
        tokens.push({ type: 'FUNCTION', value: upperStr })
        continue
      }

      // Ranges (e.g., A1:B10)
      if (str.includes(':')) {
        tokens.push({ type: 'RANGE', value: upperStr })
        continue
      }

      // Single Cell (e.g., A1)
      tokens.push({ type: 'CELL', value: upperStr })
      continue
    }

    throw new Error(`SYNTAX_ERROR: Unexpected character '${char}'`)
  }

  tokens.push({ type: 'EOF', value: '' })
  return tokens
}

/**
 * Returns list of A1 cell names in a range (e.g. A1:B2 -> [A1, B1, A2, B2])
 */
export function getCellsInRange(rangeStr: string): string[] {
  const parts = rangeStr.split(':')
  if (parts.length !== 2) return []

  const start = parseCellName(parts[0])
  const end = parseCellName(parts[1])

  if (!start || !end) return []

  const rowStart = Math.min(start.row, end.row)
  const rowEnd = Math.max(start.row, end.row)
  const colStart = Math.min(start.col, end.col)
  const colEnd = Math.max(start.col, end.col)

  const keys: string[] = []
  for (let r = rowStart; r <= rowEnd; r++) {
    for (let c = colStart; c <= colEnd; c++) {
      keys.push(getCellName(r, c))
    }
  }
  return keys
}

/**
 * Parses and evaluates formulas with operator precedence and function arguments
 */
class Parser {
  tokens: Token[]
  index = 0
  private getVal: (cellKey: string, strict: boolean) => number

  constructor(tokens: Token[], getVal: (cellKey: string, strict: boolean) => number) {
    this.tokens = tokens
    this.getVal = getVal
  }

  private peek(): Token {
    return this.tokens[this.index]
  }

  private consume(type?: string): Token {
    const t = this.peek()
    if (type && t.type !== type) {
      throw new Error(`SYNTAX_ERROR: Expected ${type}, got ${t.type}`)
    }
    this.index++
    return t
  }

  // expr = term (( "+" | "-" ) term)*
  parseExpression(): number {
    let result = this.parseTerm()
    while (
      this.peek().type === 'OP' &&
      (this.peek().value === '+' || this.peek().value === '-')
    ) {
      const op = this.consume().value
      const right = this.parseTerm()
      if (op === '+') {
        result += right
      } else {
        result -= right
      }
    }
    return result
  }

  // term = factor (( "*" | "/" ) factor)*
  parseTerm(): number {
    let result = this.parseFactor()
    while (
      this.peek().type === 'OP' &&
      (this.peek().value === '*' || this.peek().value === '/')
    ) {
      const op = this.consume().value
      const right = this.parseFactor()
      if (op === '*') {
        result *= right
      } else {
        if (right === 0) {
          throw new Error('DIV_BY_ZERO')
        }
        result /= right
      }
    }
    return result
  }

  // factor = NUMBER | CELL | FUNCTION | "(" expr ")" | "-" factor | "+" factor
  parseFactor(): number {
    const token = this.peek()

    if (token.type === 'OP' && token.value === '-') {
      this.consume()
      return -this.parseFactor()
    }

    if (token.type === 'OP' && token.value === '+') {
      this.consume()
      return this.parseFactor()
    }

    if (token.type === 'NUMBER') {
      return parseFloat(this.consume().value)
    }

    if (token.type === 'CELL') {
      const cellName = this.consume().value
      // In arithmetic, we strictly expect cell references to resolve to numeric values
      return this.getVal(cellName, true)
    }

    if (token.type === 'FUNCTION') {
      return this.parseFunctionCall()
    }

    if (token.type === 'LPAREN') {
      this.consume('LPAREN')
      const val = this.parseExpression()
      this.consume('RPAREN')
      return val
    }

    throw new Error(`SYNTAX_ERROR: Unexpected token '${token.value || token.type}'`)
  }

  parseFunctionCall(): number {
    const funcName = this.consume('FUNCTION').value
    this.consume('LPAREN')

    const token = this.peek()
    if (token.type === 'RANGE') {
      const rangeStr = this.consume('RANGE').value
      this.consume('RPAREN')

      const cellKeys = getCellsInRange(rangeStr)
      // Aggregate functions do NOT throw VALUE_ERROR for non-numeric cell values.
      // They just skip/ignore them or treat them as 0. We evaluate them non-strictly.
      const values: number[] = []
      
      for (const key of cellKeys) {
        try {
          const val = this.getVal(key, false)
          values.push(val)
        } catch (err: any) {
          // If a dependent cell throws a hard error (like circular, div by zero, value error), we propagate it.
          const msg = err.message || ''
          if (msg.startsWith('#') || msg === 'CIRCULAR REF') {
            throw err
          }
        }
      }

      if (funcName === 'SUM') {
        return values.reduce((sum, v) => sum + v, 0)
      } else if (funcName === 'AVERAGE') {
        if (values.length === 0) return 0
        return values.reduce((sum, v) => sum + v, 0) / values.length
      }
      throw new Error(`UNSUPPORTED_FUNCTION: ${funcName}`)
    } else {
      // Single expression or comma separated expressions (e.g. SUM(A1, B2))
      const exprValues: number[] = []
      exprValues.push(this.parseExpression())

      while (this.peek().type === 'COMMA') {
        this.consume('COMMA')
        exprValues.push(this.parseExpression())
      }

      this.consume('RPAREN')

      if (funcName === 'SUM') {
        return exprValues.reduce((sum, v) => sum + v, 0)
      } else if (funcName === 'AVERAGE') {
        if (exprValues.length === 0) return 0
        return exprValues.reduce((sum, v) => sum + v, 0) / exprValues.length
      }
      throw new Error(`UNSUPPORTED_FUNCTION: ${funcName}`)
    }
  }
}

/**
 * Main evaluation entry point.
 * Given a formula string (e.g. "=A1+B1") and a cell resolver, evaluates it to a number or throws.
 */
export function evaluateFormula(
  formula: string,
  getVal: (cellKey: string, strict: boolean) => number
): number {
  if (!formula.startsWith('=')) {
    throw new Error('NOT_A_FORMULA')
  }

  const expr = formula.slice(1).trim()
  if (expr === '') {
    return 0
  }

  const tokens = tokenize(expr)
  const parser = new Parser(tokens, getVal)
  const result = parser.parseExpression()

  if (parser.index < tokens.length - 1) {
    throw new Error('SYNTAX_ERROR: Trailing characters in expression')
  }

  return result
}
