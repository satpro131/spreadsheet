import React, { useRef, useEffect } from 'react'
import { store, useCellState, useSelectionState } from '../engine/SpreadsheetStore'
import { getCellName } from '../engine/utils'

interface CellProps {
  row: number
  col: number
  style: React.CSSProperties
}

export const Cell: React.FC<CellProps> = ({ row, col, style }) => {
  const cellKey = getCellName(row, col)
  const cellState = useCellState(cellKey)

  // Selection states
  const isSelected = useSelectionState(
    (s) => s.getSelectedRow() === row && s.getSelectedCol() === col
  )
  const isEditing = useSelectionState(
    (s) => isSelected && s.getIsEditing()
  )
  const editValue = useSelectionState(
    (s) => (isSelected ? s.getEditValue() : '')
  )

  const inputRef = useRef<HTMLInputElement>(null)

  // Focus and select input text when entering edit mode
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isEditing])

  const handleMouseDown = (e: React.MouseEvent) => {
    // Only select on left click
    if (e.button !== 0) return
    
    // If double clicking, handled by double click listener.
    // If single clicking a cell that is already selected, don't re-select
    if (isSelected) return

    store.setSelectedCell({ row, col })
  }

  const handleDoubleClick = () => {
    store.setIsEditing(true)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      store.commitEdit()
      if (e.shiftKey) {
        store.moveSelection('up')
      } else {
        store.moveSelection('down')
      }
    } else if (e.key === 'Tab') {
      e.preventDefault()
      store.commitEdit()
      if (e.shiftKey) {
        store.moveSelection('left')
      } else {
        store.moveSelection('right')
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      store.cancelEdit()
    }
  }

  const handleBlur = () => {
    // Commit changes when clicking outside
    store.commitEdit()
  }

  // Determine formatting classes based on value types
  const displayValue = cellState.error || cellState.value || ''
  const isError = !!cellState.error
  const isFormula = cellState.raw.startsWith('=')
  const isNumeric = !isNaN(Number(displayValue)) && displayValue.trim() !== ''

  let textAlignment = 'text-left'
  if (isNumeric) textAlignment = 'text-right'
  else if (isFormula) textAlignment = 'text-left' // Formulas display left/center depending on evaluation

  let cellColorClass = 'text-slate-100'
  if (isError) {
    cellColorClass = 'text-rose-450 font-bold bg-rose-950/20'
  } else if (isFormula) {
    cellColorClass = 'text-teal-400 font-medium'
  }

  return (
    <div
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
      className={`absolute border-r border-b border-slate-800 px-2 py-1 text-xs flex items-center select-none font-mono cursor-cell overflow-hidden whitespace-nowrap transition-all ${
        isSelected
          ? 'ring-2 ring-teal-500 z-20 bg-slate-800/80 shadow-md'
          : 'hover:bg-slate-900/60 bg-slate-950/20'
      } ${textAlignment} ${cellColorClass}`}
      style={style}
      title={`${cellKey}: ${cellState.raw}`}
    >
      {isEditing ? (
        <input
          ref={inputRef}
          type="text"
          value={editValue}
          onChange={(e) => store.setEditValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          className="w-full h-full bg-slate-900 text-slate-100 font-mono text-xs focus:outline-none border-none p-0"
        />
      ) : (
        <span className="truncate w-full">
          {displayValue}
        </span>
      )}

      {/* Blue tiny fill handle box on active cell */}
      {isSelected && !isEditing && (
        <div className="absolute right-0 bottom-0 w-2 h-2 bg-teal-400 cursor-se-resize border border-slate-900" />
      )}
    </div>
  )
}
