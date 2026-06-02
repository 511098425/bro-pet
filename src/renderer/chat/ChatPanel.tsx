import { useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '../../shared/types'

interface Props {
  onTalking: (talking: boolean) => void
}

export function ChatPanel({ onTalking }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState('')
  const idRef = useRef('')

  useEffect(() => {
    const offDelta = window.petApi.onChatDelta(({ id, text }) => {
      if (id !== idRef.current) return
      setStreaming((s) => s + text)
    })
    const offDone = window.petApi.onChatDone(({ id, full }) => {
      if (id !== idRef.current) return
      setMessages((m) => [...m, { role: 'assistant', content: full }])
      setStreaming('')
      onTalking(false)
    })
    return () => {
      offDelta()
      offDone()
    }
  }, [onTalking])

  const send = async (): Promise<void> => {
    const text = input.trim()
    if (!text) return
    const next: ChatMessage[] = [...messages, { role: 'user', content: text }]
    setMessages(next)
    setInput('')
    onTalking(true)
    const { id } = await window.petApi.startChat(next)
    idRef.current = id
  }

  return (
    <div
      onPointerEnter={() => window.petApi.setHover(true)}
      onPointerLeave={() => window.petApi.setHover(false)}
      style={{
        position: 'absolute',
        right: 16,
        bottom: 16,
        width: 320,
        maxHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
        background: 'rgba(20,20,28,0.82)',
        borderRadius: 8,
        padding: 10,
        color: '#fff',
        font: '13px sans-serif'
      }}
    >
      <div style={{ overflowY: 'auto', flex: 1 }}>
        {messages.map((m, i) => (
          <div key={`${m.role}-${i}`} style={{ textAlign: m.role === 'user' ? 'right' : 'left', margin: '4px 0' }}>
            <span
              style={{
                background: m.role === 'user' ? '#3a6df0' : '#444',
                padding: '4px 8px',
                borderRadius: 8,
                display: 'inline-block'
              }}
            >
              {m.content}
            </span>
          </div>
        ))}
        {streaming && (
          <div style={{ textAlign: 'left', margin: '4px 0' }}>
            <span style={{ background: '#444', padding: '4px 8px', borderRadius: 8, display: 'inline-block' }}>{streaming}▌</span>
          </div>
        )}
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void send()
          }}
          placeholder="和 Bro 说点什么…"
          style={{ flex: 1, borderRadius: 8, border: 'none', padding: '6px 8px' }}
        />
        <button onClick={() => void send()}>发送</button>
      </div>
    </div>
  )
}
