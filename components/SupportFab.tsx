'use client'

import Link from 'next/link'
import { Phone } from 'lucide-react'

export default function SupportFab() {
  return (
    <Link
      href="/support"
      className="fixed z-40 flex items-center justify-center rounded-full bg-white transition-transform active:scale-95"
      style={{
        bottom: 'calc(80px + env(safe-area-inset-bottom))',
        right: '16px',
        width: '52px',
        height: '52px',
        border: '2px solid #15803d',
        boxShadow: '0 4px 16px rgba(21,128,61,0.25)'
      }}
      title="Talk to a Pharmacist"
      aria-label="Call or WhatsApp a pharmacist"
    >
      <Phone size={21} color="#15803d" aria-hidden="true" />
    </Link>
  )
}
