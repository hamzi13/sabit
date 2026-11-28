import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import { Select } from 'radix-ui'
import type { ReactNode } from 'react'

interface GlassSelectProps<Value extends string> {
  value: Value
  options: readonly { value: Value; label: string; disabled?: boolean }[]
  onValueChange: (value: Value) => void
  id?: string
  label?: string
  placeholder?: string
  required?: boolean
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
  compact?: boolean
  icon?: ReactNode
  errorId?: string
}

export function GlassSelect<Value extends string>({
  value,
  options,
  onValueChange,
  id,
  label,
  placeholder,
  required,
  disabled,
  invalid,
  describedBy,
  compact = false,
  icon,
  errorId,
}: GlassSelectProps<Value>) {
  return (
    <Select.Root
      value={value}
      onValueChange={(nextValue) => onValueChange(nextValue as Value)}
      required={required}
      disabled={disabled}
    >
      <Select.Trigger
        id={id}
        aria-label={label}
        aria-invalid={invalid || Boolean(errorId) || undefined}
        aria-describedby={describedBy ?? errorId}
        className={`glass-select-trigger liquid-glass${compact ? ' glass-select-compact' : ''}`}
        data-glass
      >
        {icon}
        <Select.Value placeholder={placeholder} />
        <Select.Icon className="glass-select-chevron" asChild>
          <ChevronDown size={16} aria-hidden="true" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          className="glass-select-menu liquid-glass glass-wash"
          position="popper"
          align={compact ? 'end' : 'start'}
          sideOffset={8}
          collisionPadding={12}
          data-glass
        >
          <Select.ScrollUpButton className="glass-select-scroll">
            <ChevronUp size={15} aria-hidden="true" />
          </Select.ScrollUpButton>
          <Select.Viewport className="glass-select-options">
            {options.map((option) => (
              <Select.Item
                className="glass-select-option"
                key={option.value}
                value={option.value}
                disabled={option.disabled}
              >
                <Select.ItemText>{option.label}</Select.ItemText>
                <Select.ItemIndicator className="glass-select-check">
                  <Check size={16} aria-hidden="true" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
          <Select.ScrollDownButton className="glass-select-scroll">
            <ChevronDown size={15} aria-hidden="true" />
          </Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  )
}
