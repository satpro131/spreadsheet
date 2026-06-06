import React from 'react'
import { Check, X } from 'lucide-react'
import { store, useSelectionState } from '../engine/SpreadsheetStore'

export const FormulaBar: React.FC = () => {
  // Subscribe to selection state
  const selectedCellName = useSelectionState((s) => s.getSelectedCellName())
  const editValue = useSelectionState((s) => s.getEditValue())
  const isEditing = useSelectionState((s) => s.getIsEditing())
  const isDisabled = !selectedCellName

  const handleChange = (val: string) => {
    store.setEditValue(val)
  }

  const handleCommit = () => {
    store.commitEdit()
  }

  const handleCancel = () => {
    store.cancelEdit()
  }

  return (
    <div className="flex items-center gap-2 bg-slate-800 border-y border-slate-700 px-4 py-2 text-sm w-full shadow-md">
      {/* Cell Reference Indicator */}
      <div className="flex items-center justify-center font-mono font-bold bg-slate-900 border border-slate-700 text-teal-400 rounded px-3 py-1.5 min-w-[60px] text-center shadow-inner">
        {selectedCellName || '--'}
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-1 border-r border-slate-700 pr-2">
        <button
          onClick={handleCancel}
          disabled={isDisabled}
          className="p-1.5 rounded hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
          title="Cancel Edit (Esc)"
        >
          <X className="w-4 h-4" />
        </button>
        <button
          onClick={handleCommit}
          disabled={isDisabled}
          className="p-1.5 rounded hover:bg-emerald-950/40 text-slate-400 hover:text-emerald-400 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
          title="Confirm Edit (Enter)"
        >
          <Check className="w-4 h-4" />
        </button>
      </div>

      {/* fx icon */}
      <div className="flex items-center font-serif italic font-bold text-slate-500 select-none pl-1">
        f<span className="text-[10px] not-italic align-sub">x</span>
      </div>

      {/* Input Field */}
      <input
        type="text"
        value={editValue}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            handleCommit()
          } else if (e.key === 'Escape') {
            handleCancel()
          }
        }}
        onFocus={() => {
          // If not currently editing, set to editing mode
          if (selectedCellName && !isEditing) {
            store.setIsEditing(true)
          }
        }}
        disabled={isDisabled}
        placeholder={
          selectedCellName
            ? "Enter text, number, or formula (e.g., =SUM(A1:A5))"
            : "Select a cell to start editing"
        }
        className="flex-1 bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-slate-100 placeholder-slate-500 font-mono focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition-colors shadow-inner disabled:opacity-50"
      />
    </div>
  )
}
