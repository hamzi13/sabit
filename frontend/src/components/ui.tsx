import {
  Dialog as DialogPrimitive,
  Slot,
  Tooltip as TooltipPrimitive,
} from 'radix-ui'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'
import {
  useState,
  type ComponentPropsWithRef,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react'

export const spring = { type: 'spring' as const, stiffness: 380, damping: 39 }

export function Button({
  asChild,
  variant = 'primary',
  className = '',
  ...props
}: ComponentPropsWithRef<'button'> & {
  asChild?: boolean
  variant?: 'primary' | 'outline'
}) {
  const Component = asChild ? Slot.Root : 'button'
  return (
    <Component className={`button button-${variant} ${className}`} {...props} />
  )
}
export function Card(props: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={`surface ${props.className ?? ''}`} />
}
export function Badge(props: HTMLAttributes<HTMLSpanElement>) {
  return <span {...props} className={`badge ${props.className ?? ''}`} />
}
export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`skeleton ${className}`} />
}
export function Tooltip({
  label,
  children,
}: {
  label: string
  children: ReactElement
}) {
  return (
    <TooltipPrimitive.Provider delayDuration={350}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            className="tooltip liquid-glass"
            sideOffset={8}
            collisionPadding={12}
          >
            {label}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  )
}
export function Sheet({
  trigger,
  title,
  description,
  children,
  modal = false,
  open: controlledOpen,
  onOpenChange,
}: {
  trigger?: ReactElement
  title: string
  description: string
  children: ReactNode
  modal?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [internalOpen, setInternalOpen] = useState(false)
  const open = controlledOpen ?? internalOpen
  const reduce = useReducedMotion()
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange ?? setInternalOpen}>
      {trigger && <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger>}
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay forceMount asChild>
              <motion.div
                className="sheet-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
              />
            </DialogPrimitive.Overlay>
            <DialogPrimitive.Content forceMount asChild>
              <motion.section
                className={`${modal ? 'dialog-content' : 'sheet-content'} liquid-glass glass-wash`}
                data-glass
                initial={{
                  opacity: 0,
                  x: reduce || modal ? 0 : 28,
                  y: modal && !reduce ? 8 : 0,
                }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                exit={{
                  opacity: 0,
                  x: reduce || modal ? 0 : 28,
                  y: modal && !reduce ? 6 : 0,
                }}
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              >
                <div className="sheet-heading">
                  <DialogPrimitive.Title>{title}</DialogPrimitive.Title>
                  <DialogPrimitive.Close asChild>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Close panel"
                    >
                      <X size={20} />
                    </button>
                  </DialogPrimitive.Close>
                </div>
                <DialogPrimitive.Description className="form-hint">
                  {description}
                </DialogPrimitive.Description>
                <div className="sheet-body">{children}</div>
              </motion.section>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  )
}
