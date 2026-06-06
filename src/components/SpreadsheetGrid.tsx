import React, { useRef, useState, useEffect } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { store, useSelectionState } from '../engine/SpreadsheetStore'
import { getColumnLetter } from '../engine/utils'
import { FormulaBar } from './FormulaBar'
import { Cell } from './Cell'

interface SpreadsheetGridProps {
  initialRows?: number
  initialCols?: number
}

export const SpreadsheetGrid: React.FC<SpreadsheetGridProps> = ({
  initialRows = 100,
  initialCols = 26,
}) => {
  const [rowCount] = useState(initialRows)
  const [colCount] = useState(initialCols)

  // Subscribe to selection coordinates to highlight headers
  const selectedRow = useSelectionState((s) => s.getSelectedRow())
  const selectedCol = useSelectionState((s) => s.getSelectedCol())

  // Scroll tracking for header locking
  const parentRef = useRef<HTMLDivElement>(null)
  const [scrollState, setScrollState] = useState({ scrollLeft: 0, scrollTop: 0 })

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget
    setScrollState({
      scrollLeft: target.scrollLeft,
      scrollTop: target.scrollTop,
    })
  }

  // Row and Column Virtualizers
  const rowVirtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 32, // Row height: 32px
    overscan: 10,
  })

  const colVirtualizer = useVirtualizer({
    horizontal: true,
    count: colCount,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 120, // Column width: 120px
    overscan: 5,
  })

  const colHeaderHeight = 32
  const rowHeaderWidth = 55

  // Header click helper: selecting first cell of that column/row
  const handleColHeaderClick = (colIndex: number) => {
    store.setSelectedCell({ row: 0, col: colIndex })
  }

  const handleRowHeaderClick = (rowIndex: number) => {
    store.setSelectedCell({ row: rowIndex, col: 0 })
  }

  // Auto-scroll selected cell into view
  useEffect(() => {
    if (selectedRow === null || selectedCol === null || !parentRef.current) return

    const container = parentRef.current
    const viewportWidth = container.clientWidth
    const viewportHeight = container.clientHeight

    const cellLeft = selectedCol * 120
    const cellTop = selectedRow * 32

    const visibleWidth = viewportWidth - rowHeaderWidth
    const visibleHeight = viewportHeight - colHeaderHeight

    let newScrollLeft = container.scrollLeft
    let newScrollTop = container.scrollTop

    // Check vertical bounds
    if (cellTop < container.scrollTop) {
      newScrollTop = cellTop
    } else if (cellTop + 32 > container.scrollTop + visibleHeight) {
      newScrollTop = cellTop + 32 - visibleHeight
    }

    // Check horizontal bounds
    if (cellLeft < container.scrollLeft) {
      newScrollLeft = cellLeft
    } else if (cellLeft + 120 > container.scrollLeft + visibleWidth) {
      newScrollLeft = cellLeft + 120 - visibleWidth
    }

    if (newScrollTop !== container.scrollTop || newScrollLeft !== container.scrollLeft) {
      container.scrollTo({
        top: newScrollTop,
        left: newScrollLeft,
      })
    }
  }, [selectedRow, selectedCol])

  // Viewport keydown listener
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const isEditing = store.getIsEditing()
    if (isEditing) return

    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault()
        store.moveSelection('up', rowCount, colCount)
        break
      case 'ArrowDown':
        e.preventDefault()
        store.moveSelection('down', rowCount, colCount)
        break
      case 'ArrowLeft':
        e.preventDefault()
        store.moveSelection('left', rowCount, colCount)
        break
      case 'ArrowRight':
        e.preventDefault()
        store.moveSelection('right', rowCount, colCount)
        break
      case 'Tab':
        e.preventDefault()
        if (e.shiftKey) {
          store.moveSelection('left', rowCount, colCount)
        } else {
          store.moveSelection('right', rowCount, colCount)
        }
        break
      case 'Enter':
        e.preventDefault()
        if (selectedRow !== null && selectedCol !== null) {
          if (e.shiftKey) {
            store.moveSelection('up', rowCount, colCount)
          } else {
            store.setIsEditing(true)
          }
        }
        break
      case 'Backspace':
      case 'Delete':
        if (selectedRow !== null && selectedCol !== null) {
          store.setEditValue('')
          store.commitEdit()
        }
        break
    }
  }

  return (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100 flex-1">
      {/* Formula Bar Section */}
      <FormulaBar />

      {/* Grid Container */}
      <div className="relative flex-1 overflow-hidden p-4 flex flex-col">
        <div className="text-xs text-slate-400 mb-2 flex items-center justify-between">
          <span>Grid Size: {rowCount} Rows × {colCount} Columns</span>
          <span className="text-teal-400 font-medium">Double-click a cell or press Enter to edit</span>
        </div>

        {/* Scroll Viewport */}
        <div
          ref={parentRef}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          className="flex-1 overflow-auto border border-slate-700 bg-slate-950 rounded-lg relative shadow-2xl focus:outline-none"
          tabIndex={0}
        >
          {/* Scroll Canvas */}
          <div
            style={{
              height: `${rowVirtualizer.getTotalSize() + colHeaderHeight}px`,
              width: `${colVirtualizer.getTotalSize() + rowHeaderWidth}px`,
              position: 'relative',
            }}
          >
            {/* 1. TOP-LEFT CORNER CELL */}
            <div
              className="absolute border-r border-b border-slate-700 bg-slate-800 text-slate-400 font-semibold select-none flex items-center justify-center text-xs font-mono"
              style={{
                top: `${scrollState.scrollTop}px`,
                left: `${scrollState.scrollLeft}px`,
                width: `${rowHeaderWidth}px`,
                height: `${colHeaderHeight}px`,
                zIndex: 40,
              }}
            >
              ◢
            </div>

            {/* 2. COLUMN HEADERS (A, B, C...) */}
            {colVirtualizer.getVirtualItems().map((virtualCol) => {
              const colIndex = virtualCol.index
              const label = getColumnLetter(colIndex)
              const isColSelected = selectedCol === colIndex

              return (
                <div
                  key={`col-header-${colIndex}`}
                  onClick={() => handleColHeaderClick(colIndex)}
                  className={`absolute border-r border-b border-slate-700 text-xs font-semibold select-none flex items-center justify-center font-mono cursor-pointer transition-colors ${
                    isColSelected
                      ? 'bg-teal-500 text-slate-950 font-bold'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                  style={{
                    top: `${scrollState.scrollTop}px`,
                    left: `${virtualCol.start + rowHeaderWidth}px`,
                    width: `${virtualCol.size}px`,
                    height: `${colHeaderHeight}px`,
                    zIndex: 30,
                  }}
                >
                  {label}
                </div>
              )
            })}

            {/* 3. ROW HEADERS (1, 2, 3...) */}
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const rowIndex = virtualRow.index
              const label = rowIndex + 1
              const isRowSelected = selectedRow === rowIndex

              return (
                <div
                  key={`row-header-${rowIndex}`}
                  onClick={() => handleRowHeaderClick(rowIndex)}
                  className={`absolute border-r border-b border-slate-700 text-xs font-semibold select-none flex items-center justify-center font-mono cursor-pointer transition-colors ${
                    isRowSelected
                      ? 'bg-teal-500 text-slate-950 font-bold'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                  style={{
                    top: `${virtualRow.start + colHeaderHeight}px`,
                    left: `${scrollState.scrollLeft}px`,
                    width: `${rowHeaderWidth}px`,
                    height: `${virtualRow.size}px`,
                    zIndex: 30,
                  }}
                >
                  {label}
                </div>
              )
            })}

            {/* 4. DATA CELLS */}
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const r = virtualRow.index
              return colVirtualizer.getVirtualItems().map((virtualCol) => {
                const c = virtualCol.index
                return (
                  <Cell
                    key={`cell-${r}-${c}`}
                    row={r}
                    col={c}
                    style={{
                      top: `${virtualRow.start + colHeaderHeight}px`,
                      left: `${virtualCol.start + rowHeaderWidth}px`,
                      width: `${virtualCol.size}px`,
                      height: `${virtualRow.size}px`,
                    }}
                  />
                )
              })
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
