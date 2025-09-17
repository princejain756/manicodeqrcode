import React, { createContext, useContext, useMemo, useState } from 'react'

const TabsContext = createContext(null)
const cn = (...cls) => cls.filter(Boolean).join(' ')

export function Tabs({ defaultValue, value: valueProp, onValueChange, className = '', children }) {
  const [valueState, setValueState] = useState(defaultValue)
  const value = valueProp ?? valueState
  const setValue = onValueChange ?? setValueState
  const ctx = useMemo(() => ({ value, setValue }), [value])
  return (
    <TabsContext.Provider value={ctx}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  )
}

export function TabsList({ className = '', children }) {
  return (
    <div className={cn('inline-flex items-center justify-center rounded-md bg-muted p-1 text-muted-foreground', className)}>
      {children}
    </div>
  )
}

export function TabsTrigger({ className = '', value, children }) {
  const ctx = useContext(TabsContext)
  const active = ctx?.value === value
  return (
    <button
      type="button"
      onClick={() => ctx?.setValue?.(value)}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
        active ? 'bg-background text-foreground shadow' : 'text-muted-foreground hover:text-foreground',
        className
      )}
    >
      {children}
    </button>
  )
}

export function TabsContent({ className = '', value, children }) {
  const ctx = useContext(TabsContext)
  const active = ctx?.value === value
  return (
    <div className={cn('mt-2', className)} hidden={!active}>
      {active ? children : null}
    </div>
  )}

