import { cn } from '@/lib/cn'
import { initials } from '@/lib/format'

const palette = [
  'bg-indigo-100 text-indigo-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-700',
  'bg-sky-100 text-sky-700',
  'bg-rose-100 text-rose-700',
  'bg-violet-100 text-violet-700',
]

const sizes = {
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-16 text-xl',
}

export function Avatar({
  name,
  size = 'md',
  className,
}: {
  name: string
  size?: keyof typeof sizes
  className?: string
}) {
  const colorIndex = name.split('').reduce((sum, character) => sum + character.charCodeAt(0), 0) % palette.length

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold',
        palette[colorIndex],
        sizes[size],
        className,
      )}
      title={name}
    >
      {initials(name)}
    </span>
  )
}
