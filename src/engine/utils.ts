/**
 * Convert a 0-based column index to spreadsheet letters (A, B, C, ..., Z, AA, AB, ...)
 */
export function getColumnLetter(colIndex: number): string {
  let temp = colIndex
  let letter = ''
  while (temp >= 0) {
    letter = String.fromCharCode((temp % 26) + 65) + letter
    temp = Math.floor(temp / 26) - 1
  }
  return letter
}

/**
 * Convert spreadsheet column letters to 0-based column index
 */
export function getColumnIndex(colLetter: string): number {
  let colIndex = 0
  const clean = colLetter.toUpperCase()
  for (let i = 0; i < clean.length; i++) {
    colIndex = colIndex * 26 + (clean.charCodeAt(i) - 64)
  }
  return colIndex - 1
}

/**
 * Parse a cell name like "A1" or "B20" into 0-based { row, col }
 */
export function parseCellName(cellName: string): { row: number; col: number } | null {
  const match = cellName.toUpperCase().match(/^([A-Z]+)([0-9]+)$/)
  if (!match) return null
  const colLetter = match[1]
  const rowNumber = parseInt(match[2], 10)
  return {
    row: rowNumber - 1,
    col: getColumnIndex(colLetter),
  }
}

/**
 * Convert 0-based row and col indices to cell name (e.g. 0, 0 -> "A1")
 */
export function getCellName(row: number, col: number): string {
  return `${getColumnLetter(col)}${row + 1}`
}
