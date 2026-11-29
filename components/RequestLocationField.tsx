'use client'

import { useState } from 'react'
import { MapPin, Loader2 } from 'lucide-react'

export default function RequestLocationField({
  value,
  onChange,
}: {
  value: string
  onChange: (location: string) => void
}) {
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')

  const shareCurrentLocation = () => {
    setLocationError('')
    if (!navigator.geolocation) {
      setLocationError('Location sharing is not available on this device.')
      return
    }

    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        onChange(`https://maps.google.com/?q=${coords.latitude},${coords.longitude}`)
        setLocating(false)
      },
      () => {
        setLocationError('Could not get your location. Enter it below instead.')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    )
  }

  return (
    <div>
      <label className="text-[11px] font-[600] text-gray-500 uppercase tracking-wider mb-1.5 block">
        Your location <span className="normal-case font-[400] text-gray-400">(required)</span>
      </label>
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Enter area, landmark, or address"
        maxLength={300}
        style={{ fontSize: '16px' }}
        className="w-full border border-gray-200 rounded-xl px-4 py-3 text-[14px] text-[#0f2318] placeholder:text-gray-400 outline-none focus:border-[#15803d] focus:ring-2 focus:ring-[#15803d]/10 transition-all bg-[#f8faf8]"
      />
      <button
        type="button"
        onClick={shareCurrentLocation}
        disabled={locating}
        className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-[600] text-[#15803d] disabled:opacity-60"
      >
        {locating ? <Loader2 size={14} className="animate-spin" /> : <MapPin size={14} />}
        {locating ? 'Getting location…' : 'Use my current location'}
      </button>
      {locationError && <p className="mt-1 text-[11px] text-red-600">{locationError}</p>}
    </div>
  )
}
