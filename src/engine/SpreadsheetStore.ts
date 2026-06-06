import { useSyncExternalStore } from 'react'
import { getCellName } from './utils'
import { evaluateFormula } from './FormulaParser'
import { DependencyGraph } from './DependencyGraph'

export interface CellState {
  raw: string
  value: string
  error?: string
}

const EMPTY_CELL: CellState = { raw: '', value: '' }

export class SpreadsheetStore {
  private cells = new Map<string, CellState>()
  private dependencyGraph = new DependencyGraph()
  private selectedCell: { row: number; col: number } | null = null
  private isEditing = false
  private editValue = ''

  private cellListeners = new Map<string, Set<() => void>>()
  private selectionListeners = new Set<() => void>()

  constructor() {
    this.reset()
  }

  reset() {
    this.cells.clear()
    this.dependencyGraph.clear()

    this.cells.set('A1', { raw: '150', value: '150' })
    this.cells.set('A2', { raw: '250', value: '250' })
    this.cells.set('B1', { raw: 'Monthly Sales', value: 'Monthly Sales' })
    this.cells.set('B2', { raw: '=SUM(A1:A2)', value: '' })

    this.selectedCell = null
    this.isEditing = false
    this.editValue = ''

    // Register dependencies for B2
    this.dependencyGraph.updateDependencies('B2', '=SUM(A1:A2)')

    // Recalculate
    this.recalculateAllFormulas()

    // Notify listeners
    this.cellListeners.forEach((_, key) => this.notifyCell(key))
    this.notifySelection()
  }


  // --- Getters ---
  getCell(cellKey: string): CellState {
    return this.cells.get(cellKey) || EMPTY_CELL
  }

  getSelectedRow(): number | null {
    return this.selectedCell ? this.selectedCell.row : null
  }

  getSelectedCol(): number | null {
    return this.selectedCell ? this.selectedCell.col : null
  }

  getSelectedCellName(): string {
    return this.selectedCell ? getCellName(this.selectedCell.row, this.selectedCell.col) : ''
  }

  getIsEditing(): boolean {
    return this.isEditing
  }

  getEditValue(): string {
    return this.editValue
  }

  // --- Setters / Actions ---
  setSelectedCell(selected: { row: number; col: number } | null) {
    const oldSelected = this.selectedCell
    this.selectedCell = selected

    if (selected) {
      const cellKey = getCellName(selected.row, selected.col)
      this.editValue = this.getCell(cellKey).raw
    } else {
      this.editValue = ''
    }
    this.isEditing = false

    // Notify listeners for the cells affected (old and new selected cells)
    // so they re-render their visual focus borders
    if (oldSelected) {
      this.notifyCell(getCellName(oldSelected.row, oldSelected.col))
    }
    if (selected) {
      this.notifyCell(getCellName(selected.row, selected.col))
    }

    this.notifySelection()
  }

  moveSelection(direction: 'up' | 'down' | 'left' | 'right', rowCount = 100, colCount = 26) {
    if (!this.selectedCell) {
      this.setSelectedCell({ row: 0, col: 0 })
      return
    }

    let { row, col } = this.selectedCell

    switch (direction) {
      case 'up':
        if (row > 0) row--
        break
      case 'down':
        if (row < rowCount - 1) row++
        break
      case 'left':
        if (col > 0) col--
        break
      case 'right':
        if (col < colCount - 1) col++
        break
    }

    this.setSelectedCell({ row, col })
  }

  setEditValue(val: string) {
    this.editValue = val
    this.notifySelection()
  }

  setIsEditing(editing: boolean) {
    if (this.isEditing === editing) return
    this.isEditing = editing
    this.notifySelection()
  }

  private evaluationCache = new Map<string, { value: string; error?: string }>()

  evaluateCell(cellKey: string, activeStack: string[] = []): { value: string; error?: string } {
    if (this.evaluationCache.has(cellKey)) {
      return this.evaluationCache.get(cellKey)!
    }

    const cell = this.cells.get(cellKey) || EMPTY_CELL
    if (!cell.raw.startsWith('=')) {
      return { value: cell.raw }
    }

    if (activeStack.includes(cellKey)) {
      const errRes = { value: 'CIRCULAR REF', error: 'CIRCULAR REF' }
      this.evaluationCache.set(cellKey, errRes)
      return errRes
    }

    try {
      const numVal = evaluateFormula(cell.raw, (refKey, strict) => {
        const resolved = this.evaluateCell(refKey, [...activeStack, cellKey])
        if (resolved.error) {
          throw new Error(resolved.error)
        }
        const valStr = resolved.value
        if (!valStr || valStr.trim() === '') {
          return 0
        }
        const num = Number(valStr)
        if (isNaN(num)) {
          if (strict) {
            throw new Error('VALUE_ERROR')
          }
          return 0
        }
        return num
      })

      const res = { value: String(numVal) }
      this.evaluationCache.set(cellKey, res)
      return res
    } catch (err: any) {
      const errMsg = err.message || ''
      let res: { value: string; error?: string }
      if (errMsg === 'DIV_BY_ZERO' || errMsg === '#DIV/0!') {
        res = { value: '#DIV/0!', error: '#DIV/0!' }
      } else if (errMsg === 'VALUE_ERROR' || errMsg === '#VALUE!') {
        res = { value: '#VALUE!', error: '#VALUE!' }
      } else if (errMsg === 'CIRCULAR REF' || errMsg === '#CIRCULAR!') {
        res = { value: 'CIRCULAR REF', error: 'CIRCULAR REF' }
      } else {
        res = { value: '#ERROR!', error: '#ERROR!' }
      }
      this.evaluationCache.set(cellKey, res)
      return res
    }
  }

  recalculateAllFormulas() {
    // Clear memoized evaluation cache
    this.evaluationCache.clear()

    // Collect all formula keys
    const formulaKeys: string[] = []
    this.cells.forEach((cell, key) => {
      if (cell.raw.startsWith('=')) {
        formulaKeys.push(key)
      }
    })

    // Evaluate each formula cell and update if changed
    formulaKeys.forEach((key) => {
      const oldCell = this.getCell(key)
      const evaluated = this.evaluateCell(key)

      const newCell: CellState = {
        raw: oldCell.raw,
        value: evaluated.value,
        error: evaluated.error,
      }

      if (
        oldCell.value !== newCell.value ||
        oldCell.error !== newCell.error
      ) {
        this.cells.set(key, newCell)
        this.notifyCell(key)
      }
    })
  }

  commitEdit() {
    if (!this.selectedCell) return
    const cellKey = getCellName(this.selectedCell.row, this.selectedCell.col)

    // Save the raw edit value
    const oldCell = this.getCell(cellKey)
    const newCell: CellState = {
      raw: this.editValue,
      value: this.editValue,
    }

    if (oldCell.raw !== newCell.raw) {
      this.cells.set(cellKey, newCell)
      this.notifyCell(cellKey)
    }

    this.isEditing = false

    // Update dependency links in the graph for this cell
    this.dependencyGraph.updateDependencies(cellKey, this.editValue)

    // Get all downstream dependent cells
    const affected = this.dependencyGraph.getTransitiveDependents(cellKey)

    // We evaluate the edited cell itself followed by its dependents
    const allAffected = new Set(affected)
    allAffected.add(cellKey)

    let evaluationOrder: string[] = []
    let hasCycle = false

    try {
      evaluationOrder = this.dependencyGraph.getTopologicalSort(allAffected)
    } catch {
      hasCycle = true
    }

    if (hasCycle) {
      // If a cycle is detected, mark all involved cells in the cycle as CIRCULAR REF
      allAffected.forEach((key) => {
        if (this.dependencyGraph.hasCircularDependency(key)) {
          const old = this.getCell(key)
          this.cells.set(key, {
            raw: old.raw,
            value: 'CIRCULAR REF',
            error: 'CIRCULAR REF',
          })
          this.notifyCell(key)
        }
      })
    } else {
      // Clear evaluation cache for this evaluation sweep
      this.evaluationCache.clear()

      // Evaluate cells in correct topological order
      evaluationOrder.forEach((key) => {
        const oldCell = this.getCell(key)
        const evaluated = this.evaluateCell(key)

        const updatedCell: CellState = {
          raw: oldCell.raw,
          value: evaluated.value,
          error: evaluated.error,
        }

        if (
          oldCell.value !== updatedCell.value ||
          oldCell.error !== updatedCell.error
        ) {
          this.cells.set(key, updatedCell)
          this.notifyCell(key)
        }
      })
    }

    this.notifySelection()
  }

  cancelEdit() {
    if (!this.selectedCell) return
    const cellKey = getCellName(this.selectedCell.row, this.selectedCell.col)
    this.editValue = this.getCell(cellKey).raw
    this.isEditing = false
    this.notifySelection()
  }

  exportCSV(fileName = 'spreadsheet.csv') {
    if (this.cells.size === 0) {
      alert('Spreadsheet is empty. Nothing to export.')
      return
    }

    let maxRow = 0
    let maxCol = 0
    let hasData = false

    // Find bounding box of cells containing data
    this.cells.forEach((cell, key) => {
      if (cell.raw.trim() !== '') {
        const match = key.match(/^([A-Z]+)([0-9]+)$/)
        if (match) {
          const colLetter = match[1]
          const rowNum = parseInt(match[2], 10) - 1

          let colIndex = 0
          for (let i = 0; i < colLetter.length; i++) {
            colIndex = colIndex * 26 + (colLetter.charCodeAt(i) - 64)
          }
          colIndex = colIndex - 1

          if (rowNum > maxRow) maxRow = rowNum
          if (colIndex > maxCol) maxCol = colIndex
          hasData = true
        }
      }
    })

    if (!hasData) {
      alert('Spreadsheet has no content to export.')
      return
    }

    // Build CSV content
    const csvRows: string[] = []
    for (let r = 0; r <= maxRow; r++) {
      const rowCells: string[] = []
      for (let c = 0; c <= maxCol; c++) {
        const cellKey = getCellName(r, c)
        const cell = this.getCell(cellKey)
        const val = cell.error || cell.value || ''

        const escaped = val.replace(/"/g, '""')
        if (escaped.includes(',') || escaped.includes('\n') || escaped.includes('"')) {
          rowCells.push(`"${escaped}"`)
        } else {
          rowCells.push(escaped)
        }
      }
      csvRows.push(rowCells.join(','))
    }

    const csvContent = csvRows.join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', fileName)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  // --- Subscriptions ---
  subscribeToCell(cellKey: string, callback: () => void): () => void {
    if (!this.cellListeners.has(cellKey)) {
      this.cellListeners.set(cellKey, new Set())
    }
    this.cellListeners.get(cellKey)!.add(callback)

    return () => {
      const listeners = this.cellListeners.get(cellKey)
      if (listeners) {
        listeners.delete(callback)
        if (listeners.size === 0) {
          this.cellListeners.delete(cellKey)
        }
      }
    }
  }

  subscribeToSelection(callback: () => void): () => void {
    this.selectionListeners.add(callback)
    return () => {
      this.selectionListeners.delete(callback)
    }
  }

  private notifyCell(cellKey: string) {
    const listeners = this.cellListeners.get(cellKey)
    if (listeners) {
      listeners.forEach((cb) => cb())
    }
  }

  private notifySelection() {
    this.selectionListeners.forEach((cb) => cb())
  }
}

// --- Singleton / Global Store instance ---
export const store = new SpreadsheetStore()

// --- React Hooks to subscribe to state slices ---

/**
 * Hook to subscribe to a single cell's state.
 * Only re-renders when this cell's raw, value, or error changes.
 */
export function useCellState(cellKey: string): CellState {
  return useSyncExternalStore(
    (callback) => store.subscribeToCell(cellKey, callback),
    () => store.getCell(cellKey),
    () => store.getCell(cellKey)
  )
}

/**
 * Hook to subscribe to general selection properties.
 * Re-renders only when selection coordinates, edit state, or formula text changes.
 */
export function useSelectionState<T>(selector: (s: SpreadsheetStore) => T): T {
  return useSyncExternalStore(
    (callback) => store.subscribeToSelection(callback),
    () => selector(store),
    () => selector(store)
  )
}
