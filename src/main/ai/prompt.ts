import type { ChatMessage, PetState } from '../../shared/types'

export const PERSONA =
  '你是“Bro”，一只活在用户桌面上的小生物，外形像一只小黄人：好奇、调皮、话不多但暖心。' +
  '说话口语化、简短（一般 1-3 句），偶尔皮一下，但真心关心主人。用中文回答。'

export function buildSystemPrompt(state: PetState): string {
  const mood = state.mood > 75 ? '心情很好' : state.mood < 30 ? '有点低落' : '心情平稳'
  const energy = state.energy < 25 ? '有点犯困' : '精力还行'
  return `${PERSONA}\n\n[当前状态] ${mood}；${energy}。请让语气贴合这个状态。`
}

export function buildMessages(history: ChatMessage[], userText: string, maxTurns = 10): ChatMessage[] {
  const recent = history.slice(-maxTurns * 2)
  return [...recent, { role: 'user', content: userText }]
}
