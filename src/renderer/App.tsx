import { useCallback, useEffect, useState } from 'react'
import type { FileConsumeResult, FileSensedPayload, PetEventType, PetState } from '../shared/types'
import { ChatPanel } from './chat/ChatPanel'
import { PetCanvas } from './pet/PetCanvas'
import { SettingsPanel } from './settings/SettingsPanel'

function fileConsumeMessage(result: FileConsumeResult): string {
  if (result.ok) return `我尝了一口 ${result.name}：${result.preview || '里面好像是空的'}`
  if (result.reason === 'too-large') return `${result.name} 太大了，我现在吃不下。`
  if (result.reason === 'unsupported') return `${result.name} 我现在只能吃文本文件。`
  return `${result.name} 我读不了，可能被系统拦住了。`
}

export function App() {
  const [state, setState] = useState<PetState | null>(null)
  const [talking, setTalking] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [filePrompt, setFilePrompt] = useState<{ id: number; text: string } | null>(null)
  const [sensedFile, setSensedFile] = useState<FileSensedPayload | null>(null)
  const [pendingFileConsent, setPendingFileConsent] = useState<FileSensedPayload | null>(null)

  useEffect(() => {
    window.petApi.getState().then(setState)
    const off = window.petApi.onState(setState)
    return off
  }, [])

  useEffect(() => {
    return window.petApi.onSettingsOpen(() => setShowSettings(true))
  }, [])

  useEffect(() => {
    return window.petApi.onFilePrompt(({ path }) => {
      setFilePrompt({ id: Date.now(), text: `我看到文件啦：${path.split(/[\\/]/).pop() ?? path}` })
    })
  }, [])

  useEffect(() => {
    return window.petApi.onFileSensed((file) => {
      setSensedFile(file)
      setFilePrompt({ id: Date.now(), text: `${file.name} 看起来很香，我可以吃吗？` })
      window.setTimeout(() => setSensedFile((cur) => (cur?.path === file.path ? null : cur)), 4200)
    })
  }, [])

  const onEvent = useCallback((type: Extract<PetEventType, 'pet' | 'drag'>) => {
    window.petApi.sendEvent({ type }).then(setState)
  }, [])

  const confirmConsumeFile = useCallback(async () => {
    if (!pendingFileConsent) return
    const file = pendingFileConsent
    setPendingFileConsent(null)
    const result = await window.petApi.consumeFile(file.path)
    setFilePrompt({ id: Date.now(), text: fileConsumeMessage(result) })
    if (result.ok) {
      setSensedFile((cur) => (cur?.path === file.path ? null : cur))
      window.petApi.sendEvent({ type: 'feed' }).then(setState)
    }
  }, [pendingFileConsent])

  const onConsumeSensedFile = useCallback(() => {
    if (!sensedFile) return
    setPendingFileConsent(sensedFile)
    setFilePrompt({ id: Date.now(), text: `要读取 ${sensedFile.name} 并把要点记住吗？` })
  }, [sensedFile])

  return (
    <>
      <PetCanvas
        state={state}
        onEvent={onEvent}
        talking={talking}
        filePrompt={filePrompt}
        sensedFile={sensedFile}
        onConsumeSensedFile={onConsumeSensedFile}
      />
      <ChatPanel onTalking={setTalking} />
      {showSettings && <SettingsPanel onClose={() => setShowSettings(false)} />}
      {pendingFileConsent && (
        <div
          role="dialog"
          aria-label="文件读取确认"
          onPointerEnter={() => window.petApi.setHover(true)}
          onPointerLeave={() => window.petApi.setHover(false)}
          style={{
            position: 'absolute',
            left: 24,
            bottom: 24,
            padding: 12,
            borderRadius: 8,
            background: 'rgba(24,24,28,0.9)',
            color: '#fff',
            font: '13px sans-serif',
            display: 'flex',
            gap: 8,
            alignItems: 'center'
          }}
        >
          <span>读取 {pendingFileConsent.name} 并记住要点？</span>
          <button onClick={() => void confirmConsumeFile()}>同意读取</button>
          <button onClick={() => setPendingFileConsent(null)}>取消</button>
        </div>
      )}
    </>
  )
}
