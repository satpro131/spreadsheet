import { useState } from 'react'
import { store } from './engine/SpreadsheetStore'
import { SpreadsheetGrid } from './components/SpreadsheetGrid'
import { Grid, HelpCircle, FileSpreadsheet, Download, RefreshCw } from 'lucide-react'

function App() {
  const [title, setTitle] = useState('Untitled Spreadsheet')
  const [showHelp, setShowHelp] = useState(false)

  const handleReset = () => {
    store.reset()
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden font-sans">
      {/* 1. Header Navigation Bar */}
      <header className="bg-slate-900 border-b border-slate-850 px-5 py-3 flex items-center justify-between shrink-0 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="bg-teal-500/10 text-teal-400 p-2 rounded-lg border border-teal-500/20">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="text-sm font-semibold text-slate-200 bg-transparent hover:bg-slate-800 focus:bg-slate-850 border border-transparent hover:border-slate-700 focus:border-teal-500 rounded px-2 py-0.5 outline-none transition-colors w-48 font-mono"
            />
            <div className="flex items-center gap-3 text-[11px] text-slate-400 px-2 mt-0.5">
              <span>File</span>
              <span>Edit</span>
              <span>View</span>
              <span>Help</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Refresh Action */}
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 bg-slate-850 hover:bg-slate-800 text-slate-300 hover:text-slate-100 text-xs px-3 py-1.5 rounded-lg border border-slate-750 transition-all font-medium"
            title="Reset Spreadsheet"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          {/* Help Toggle */}
          <button
            onClick={() => setShowHelp(!showHelp)}
            className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-all font-medium ${
              showHelp
                ? 'bg-teal-550 border-teal-650 text-white'
                : 'bg-slate-850 hover:bg-slate-800 border-slate-750 text-slate-350 hover:text-slate-100'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Help</span>
          </button>

          {/* Export Action */}
          <button
            onClick={() => store.exportCSV(`${title || 'spreadsheet'}.csv`)}
            className="flex items-center gap-1.5 bg-teal-500 hover:bg-teal-600 active:bg-teal-700 text-slate-950 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all shadow-md shadow-teal-550/15"
          >
            <Download className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Export</span>
          </button>
        </div>
      </header>

      {/* Help Modal Indicator overlay */}
      {showHelp && (
        <div className="bg-teal-950/80 border-b border-teal-800 px-6 py-4 text-sm shrink-0 flex items-start gap-4 transition-all animate-slideDown">
          <Grid className="w-6 h-6 text-teal-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="font-bold text-teal-300">Spreadsheet Quick Start Guide</h3>
            <p className="text-teal-200/80 text-xs leading-relaxed">
              Double-click a cell or highlight it and press <kbd className="bg-teal-900 border border-teal-750 px-1 py-0.5 rounded text-[10px] font-mono">Enter</kbd> to edit. 
              Confirm with <kbd className="bg-teal-900 border border-teal-750 px-1 py-0.5 rounded text-[10px] font-mono">Enter</kbd> or <kbd className="bg-teal-900 border border-teal-750 px-1 py-0.5 rounded text-[10px] font-mono">Tab</kbd>, and cancel with <kbd className="bg-teal-900 border border-teal-750 px-1 py-0.5 rounded text-[10px] font-mono">Esc</kbd>. 
              Use arithmetic expressions and formulas starting with <code className="bg-teal-900 px-1 py-0.5 rounded font-mono font-bold text-teal-350">=</code> like <code className="bg-teal-900 px-1 py-0.5 rounded font-mono font-bold text-teal-350">=SUM(A1:A5)</code> or <code className="bg-teal-900 px-1 py-0.5 rounded font-mono font-bold text-teal-350">=AVERAGE(B1:B10)</code>.
            </p>
          </div>
          <button
            onClick={() => setShowHelp(false)}
            className="text-teal-400 hover:text-teal-200 text-xs font-bold px-2 py-1 hover:bg-teal-900/40 rounded transition-colors self-center ml-auto"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 2. Main Content Workspace */}
      <main className="flex-1 flex flex-col min-h-0">
        <SpreadsheetGrid initialRows={100} initialCols={26} />
      </main>

      {/* 3. Footer Status Bar */}
      <footer className="bg-slate-900 border-t border-slate-850 px-5 py-2 flex items-center justify-between text-xs text-slate-450 shrink-0 font-mono">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-400"></span>
            Engine Active
          </span>
          <span className="border-l border-slate-800 h-3"></span>
          <span>Config: 26 cols × 100 rows</span>
        </div>
        <div className="text-slate-500">
          Double-click/Enter to edit • Click headers to select
        </div>
      </footer>
    </div>
  )
}

export default App
