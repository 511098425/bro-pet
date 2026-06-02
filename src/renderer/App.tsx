import { useCallback, useEffect, useState } from 'react'
import type { PetEventType, PetState } from '../shared/types'
import { PetCanvas } from './pet/PetCanvas'

export function App() {
  const [state, setState] = useState<PetState | null>(null)

  useEffect(() => {
    window.petApi.getState().then(setState)
    const off = window.petApi.onState(setState)
    return off
  }, [])

  const onEvent = useCallback((type: Extract<PetEventType, 'pet' | 'drag'>) => {
    window.petApi.sendEvent({ type }).then(setState)
  }, [])

  return <PetCanvas state={state} onEvent={onEvent} />
}
