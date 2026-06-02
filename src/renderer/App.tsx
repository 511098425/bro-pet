import { useCallback, useEffect, useState } from 'react'
import type { PetEventType, PetState } from '../shared/types'
import { ChatPanel } from './chat/ChatPanel'
import { PetCanvas } from './pet/PetCanvas'
import { SettingsPanel } from './settings/SettingsPanel'

export function App() {
  const [state, setState] = useState<PetState | null>(null)
  const [talking, setTalking] = useState(false)
  const [showSettings, setShowSettings] = useState(false)

  useEffect(() => {
    window.petApi.getState().then(setState)
    const off = window.petApi.onState(setState)
    return off
  }, [])

  const onEvent = useCallback((type: Extract<PetEventType, 'pet' | 'drag'>) => {
    window.petApi.sendEvent({ type }).then(setState)
  }, [])

  return (
    <>
      <PetCanvas state={state} onEvent={onEvent} talking={talking} />
      <ChatPanel onTalking={setTalking} />
      {showSettings && <SettingsPanel onClose={() => setShowSettings(false)} />}
      <button
        onPointerEnter={() => window.petApi.setHover(true)}
        onPointerLeave={() => window.petApi.setHover(false)}
        onClick={() => setShowSettings((v) => !v)}
        title="设置"
        style={{
          position: 'absolute',
          left: 16,
          top: 16,
          width: 32,
          height: 32,
          borderRadius: 8,
          border: 'none',
          background: 'rgba(20,20,28,0.72)',
          color: '#fff',
          fontSize: 16,
          cursor: 'pointer'
        }}
      >
        ⚙
      </button>
    </>
  )
}
