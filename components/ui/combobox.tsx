"use client"

import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox"
import { CheckIcon, ChevronDownIcon } from "lucide-react"

import { cn } from "@/lib/utils"

const Combobox = ComboboxPrimitive.Root
const ComboboxList = ComboboxPrimitive.List

/** Text input with an optional fixed prefix and a button that opens the list. */
function ComboboxInput({
  className,
  prefix,
  ...props
}: Omit<ComboboxPrimitive.Input.Props, "prefix"> & { prefix?: string }) {
  return (
    <ComboboxPrimitive.InputGroup
      data-slot="combobox-input-group"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border border-line bg-page px-3 text-sm text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-turf data-disabled:opacity-60",
        className
      )}
    >
      {prefix && <span aria-hidden="true">{prefix}</span>}
      <ComboboxPrimitive.Input
        data-slot="combobox-input"
        className="w-full min-w-0 bg-transparent py-2.5 outline-none placeholder:text-ink-muted"
        {...props}
      />
      <ComboboxPrimitive.Trigger aria-label="Show options" className="shrink-0">
        <ChevronDownIcon className="size-4 text-ink-muted" />
      </ComboboxPrimitive.Trigger>
    </ComboboxPrimitive.InputGroup>
  )
}

/** The option list, shown below the input. It scrolls beyond 15rem. */
function ComboboxContent({ className, ...props }: ComboboxPrimitive.Popup.Props) {
  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner sideOffset={4} className="z-50 outline-none">
        <ComboboxPrimitive.Popup
          data-slot="combobox-content"
          className={cn(
            "max-h-[min(15rem,var(--available-height))] w-(--anchor-width) overflow-y-auto overscroll-contain rounded-lg border border-line bg-page p-1 text-ink shadow-lg outline-none",
            className
          )}
          {...props}
        />
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  )
}

function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
  return (
    <ComboboxPrimitive.Empty
      data-slot="combobox-empty"
      className={cn("px-2 py-1.5 text-sm text-ink-muted empty:hidden", className)}
      {...props}
    />
  )
}

function ComboboxItem({ className, children, ...props }: ComboboxPrimitive.Item.Props) {
  return (
    <ComboboxPrimitive.Item
      data-slot="combobox-item"
      className={cn(
        "flex cursor-default items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm outline-none select-none data-highlighted:bg-row-hover data-selected:font-semibold",
        className
      )}
      {...props}
    >
      {children}
      <ComboboxPrimitive.ItemIndicator>
        <CheckIcon className="size-4 text-turf" />
      </ComboboxPrimitive.ItemIndicator>
    </ComboboxPrimitive.Item>
  )
}

export {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
}
