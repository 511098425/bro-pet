import { useEffect, useState } from 'react'

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const [provider, setProvider] = useState<'anthropic' | 'openai-compatible'>('anthropic')
  const [model, setModel] = useState('claude-sonnet-4-6')
  const [baseUrl, setBaseUrl] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [hasKey, setHasKey] = useState(false)

  useEffect(() => {
    window.petApi.setHover(true)
    window.petApi.setSettingsActive(true)
    window.petApi.getSettings().then((s) => {
      setProvider(s.provider)
      setModel(s.model)
      setBaseUrl(s.baseUrl)
      setHasKey(s.hasKey)
    })
    return () => {
      window.petApi.setSettingsActive(false)
      window.petApi.setHover(false)
    }
  }, [])

  const save = async (): Promise<void> => {
    const res = await window.petApi.saveSettings({ provider, model, baseUrl, apiKey: apiKey || undefined })
    setHasKey(res.hasKey)
    setProvider(res.provider)
    setBaseUrl(res.baseUrl)
    setApiKey('')
    onClose()
  }

  return (
    <div
      onPointerEnter={() => window.petApi.setHover(true)}
      onPointerLeave={() => window.petApi.setHover(false)}
      style={{
        position: 'absolute',
        left: 16,
        top: 52,
        width: 320,
        background: 'rgba(20,20,28,0.92)',
        borderRadius: 8,
        padding: 14,
        color: '#fff',
        font: '13px sans-serif',
        boxShadow: '0 10px 28px rgba(0,0,0,0.28)'
      }}
    >
      <div style={{ fontWeight: 600, marginBottom: 8 }}>设置</div>
      <label style={{ display: 'block', marginBottom: 10 }}>
        API 协议
        <select
          value={provider}
          onChange={(e) => setProvider(e.target.value as 'anthropic' | 'openai-compatible')}
          style={{ boxSizing: 'border-box', width: '100%', marginTop: 4, padding: 6, borderRadius: 6, border: 'none' }}
        >
          <option value="anthropic">Anthropic</option>
          <option value="openai-compatible">OpenAI 兼容</option>
        </select>
      </label>
      <label>
        模型
        <input
          value={model}
          onChange={(e) => setModel(e.target.value)}
          style={{ boxSizing: 'border-box', width: '100%', marginTop: 4, padding: 6, borderRadius: 6, border: 'none' }}
        />
      </label>
      <label style={{ display: 'block', marginTop: 10 }}>
        API 地址
        <input
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          placeholder="留空使用 Anthropic 默认地址"
          style={{ boxSizing: 'border-box', width: '100%', marginTop: 4, padding: 6, borderRadius: 6, border: 'none' }}
        />
      </label>
      <label style={{ display: 'block', marginTop: 10 }}>
        Anthropic API Key {hasKey && <span style={{ color: '#8be28b' }}>（已配置）</span>}
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder={hasKey ? '留空则不修改' : 'sk-ant-...'}
          style={{ boxSizing: 'border-box', width: '100%', marginTop: 4, padding: 6, borderRadius: 6, border: 'none' }}
        />
      </label>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button onClick={() => void save()}>保存</button>
        <button onClick={onClose}>关闭</button>
      </div>
    </div>
  )
}
