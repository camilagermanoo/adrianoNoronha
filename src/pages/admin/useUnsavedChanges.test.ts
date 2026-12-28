import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useUnsavedChanges } from './useUnsavedChanges'

const leavePage = () => {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

describe('useUnsavedChanges', () => {
  it('asks before leaving the page only while something is not saved', () => {
    const { result } = renderHook(() => useUnsavedChanges())

    expect(result.current.hasUnsaved).toBe(false)
    expect(leavePage()).toBe(false)

    act(() => result.current.onDirtyChange('ilha-tour', true))
    act(() => result.current.onDirtyChange('rapel', true))
    expect(result.current.hasUnsaved).toBe(true)
    expect(leavePage()).toBe(true)

    act(() => result.current.onDirtyChange('ilha-tour', false))
    expect(result.current.hasUnsaved).toBe(true)
    act(() => result.current.onDirtyChange('rapel', false))
    expect(result.current.hasUnsaved).toBe(false)
    expect(leavePage()).toBe(false)
  })
})
