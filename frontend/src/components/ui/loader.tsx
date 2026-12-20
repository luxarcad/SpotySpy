import type * as React from 'react'
import { motion } from 'motion/react'
import { cn } from '@/lib/utils'

interface LoaderProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string
  subtitle?: string
  size?: 'sm' | 'md' | 'lg'
}

export default function Loader({
  title = 'Preparando tu biblioteca...',
  subtitle = 'Sincronizando pistas, portadas y ecualizador',
  size = 'md',
  className,
  ...props
}: LoaderProps) {
  const sizeConfig = {
    sm: { container: 'size-20', titleClass: 'text-sm font-medium', subtitleClass: 'text-xs', spacing: 'space-y-1.5', maxWidth: 'max-w-52' },
    md: { container: 'size-32', titleClass: 'text-base font-medium', subtitleClass: 'text-sm', spacing: 'space-y-2.5', maxWidth: 'max-w-64' },
    lg: { container: 'size-40', titleClass: 'text-lg font-semibold', subtitleClass: 'text-base', spacing: 'space-y-3', maxWidth: 'max-w-72' },
  }

  const config = sizeConfig[size]

  return (
    <div className={cn('flex flex-col items-center justify-center gap-6 p-8', className)} {...props}>
      <motion.div
        animate={{ scale: [1, 1.03, 1] }}
        className={cn('relative', config.container)}
        transition={{ duration: 4, repeat: Number.POSITIVE_INFINITY, ease: [0.4, 0, 0.6, 1] }}
      >
        <motion.div
          animate={{ rotate: [0, 360] }}
          className="absolute inset-0 rounded-full"
          style={{
            background: 'conic-gradient(from 0deg, transparent 0deg, #ff4ecd 90deg, transparent 180deg)',
            mask: 'radial-gradient(circle at 50% 50%, transparent 35%, black 37%, black 39%, transparent 41%)',
            WebkitMask: 'radial-gradient(circle at 50% 50%, transparent 35%, black 37%, black 39%, transparent 41%)',
            opacity: 0.9,
          }}
          transition={{ duration: 2.8, repeat: Number.POSITIVE_INFINITY, ease: 'linear' }}
        />

        <motion.div
          animate={{ rotate: [0, 360] }}
          className="absolute inset-0 rounded-full"
          style={{
            background: 'conic-gradient(from 0deg, transparent 0deg, #7f5cff 120deg, rgba(255, 78, 205, 0.5) 240deg, transparent 360deg)',
            mask: 'radial-gradient(circle at 50% 50%, transparent 42%, black 44%, black 48%, transparent 50%)',
            WebkitMask: 'radial-gradient(circle at 50% 50%, transparent 42%, black 44%, black 48%, transparent 50%)',
            opacity: 0.95,
          }}
          transition={{ duration: 2.3, repeat: Number.POSITIVE_INFINITY, ease: [0.4, 0, 0.6, 1] }}
        />

        <motion.div
          animate={{ rotate: [0, -360] }}
          className="absolute inset-0 rounded-full"
          style={{
            background: 'conic-gradient(from 180deg, transparent 0deg, #58e6a9 55deg, transparent 110deg)',
            mask: 'radial-gradient(circle at 50% 50%, transparent 52%, black 54%, black 56%, transparent 58%)',
            WebkitMask: 'radial-gradient(circle at 50% 50%, transparent 52%, black 54%, black 56%, transparent 58%)',
            opacity: 0.55,
          }}
          transition={{ duration: 3.8, repeat: Number.POSITIVE_INFINITY, ease: [0.4, 0, 0.6, 1] }}
        />
      </motion.div>

      <motion.div
        animate={{ opacity: 1, y: 0 }}
        initial={{ opacity: 0, y: 10 }}
        transition={{ delay: 0.2, duration: 0.6 }}
        className={cn('text-center', config.spacing, config.maxWidth)}
      >
        <h2 className={cn(config.titleClass, 'tracking-tight text-white/95')}>{title}</h2>
        <p className={cn(config.subtitleClass, 'text-white/60')}>{subtitle}</p>
      </motion.div>
    </div>
  )
}