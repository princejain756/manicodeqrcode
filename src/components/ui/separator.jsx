import React from 'react'

export function Separator({ className = '' }) {
  return <div className={["w-full h-px bg-border", className].filter(Boolean).join(' ')} />
}

