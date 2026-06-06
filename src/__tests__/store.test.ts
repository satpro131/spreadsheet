import { describe, it, expect, beforeEach } from 'vitest'
import { store } from '../engine/SpreadsheetStore'

describe('SpreadsheetStore Unit Tests', () => {
  beforeEach(() => {
    // Reset state before each test
    store.reset()
  })

  it('should initialize with default data', () => {
    const a1 = store.getCell('A1')
    expect(a1.raw).toBe('150')
    expect(a1.value).toBe('150')

    const b2 = store.getCell('B2')
    expect(b2.raw).toBe('=SUM(A1:A2)')
    expect(b2.value).toBe('400')
  })

  it('should handle cell selection correctly', () => {
    store.setSelectedCell({ row: 2, col: 3 }) // D3
    expect(store.getSelectedRow()).toBe(2)
    expect(store.getSelectedCol()).toBe(3)
    expect(store.getSelectedCellName()).toBe('D3')

    // Selection should initialize editValue to the cell's raw value
    expect(store.getEditValue()).toBe('')
  })

  it('should update cell values on commitEdit', () => {
    store.setSelectedCell({ row: 0, col: 0 }) // A1
    expect(store.getEditValue()).toBe('150')

    store.setEditValue('999')
    expect(store.getEditValue()).toBe('999')

    store.commitEdit()
    expect(store.getIsEditing()).toBe(false)
    expect(store.getCell('A1').raw).toBe('999')
    expect(store.getCell('A1').value).toBe('999')
  })

  it('should cancel edits correctly', () => {
    store.setSelectedCell({ row: 0, col: 0 }) // A1
    store.setIsEditing(true)
    store.setEditValue('modified')
    expect(store.getEditValue()).toBe('modified')

    store.cancelEdit()
    expect(store.getIsEditing()).toBe(false)
    // Value should revert to original
    expect(store.getCell('A1').raw).toBe('150')
    expect(store.getEditValue()).toBe('150')
  })

  it('should evaluate actual formulas on commit', () => {
    store.setSelectedCell({ row: 4, col: 4 }) // E5
    store.setEditValue('=A1+A2')
    store.commitEdit()

    const e5 = store.getCell('E5')
    expect(e5.raw).toBe('=A1+A2')
    expect(e5.value).toBe('400')
  })

  it('should detect circular references on commit', () => {
    store.setSelectedCell({ row: 0, col: 0 }) // A1
    store.setEditValue('=B1')
    store.commitEdit()

    store.setSelectedCell({ row: 0, col: 1 }) // B1
    store.setEditValue('=A1')
    store.commitEdit()

    expect(store.getCell('A1').value).toBe('CIRCULAR REF')
    expect(store.getCell('B1').value).toBe('CIRCULAR REF')
  })
})
