export const FILE_TEASE_LINES = [
  '这个看起来很香，我可以吃吗？',
  '这是什么文件呀？要不要给我尝尝？',
  '我可以只读看一眼，不会乱动你的文件。'
]

export const PET_DRAG_FILE_TEASE_LINE = '要带我去看文件吗？靠近后把文件拖给我也可以。'

export function pickFileTeaseLine(rng: () => number = Math.random): string {
  const index = Math.min(FILE_TEASE_LINES.length - 1, Math.floor(rng() * FILE_TEASE_LINES.length))
  return FILE_TEASE_LINES[index]
}

export function shouldPromptWhileDraggingPet(distance: number, alreadyPrompted: boolean): boolean {
  return !alreadyPrompted && distance > 48
}
