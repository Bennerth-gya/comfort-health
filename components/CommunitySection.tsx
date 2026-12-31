'use client'

import { useState } from 'react'
import {
  ArrowRight,
  CheckCircle,
  Heart,
  HeartHandshake,
  Loader2,
  MessageSquareHeart,
  Package,
  Send,
  Sparkles,
  Star,
} from 'lucide-react'
import RequestLocationField from '@/components/RequestLocationField'
import { getPharmacyWhatsAppLink } from '@/lib/whatsapp-link'

// ── STAR RATING COMPONENT ─────────────────────────────────
function StarRating({
  value,
  onChange
}: {
  value: number
  onChange: (rating: number) => void
}) {
  const [hovered, setHovered] = useState(0)

  return (
    <div className="flex gap-1" role="group" aria-label="Star rating">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          onMouseEnter={() => setHovered(star)}
          onMouseLeave={() => setHovered(0)}
          className="p-1 transition-transform active:scale-90"
          aria-label={`${star} star${star > 1 ? 's' : ''}`}
        >
          <Star
            size={26}
            className="transition-colors duration-100"
            fill={(hovered || value) >= star ? '#fbbf24' : 'none'}
            color={(hovered || value) >= star ? '#fbbf24' : '#d1d5db'}
            strokeWidth={1.5}
          />
        </button>
      ))}
    </div>
  )
}

// ── REVIEW FORM ───────────────────────────────────────────
function ReviewForm() {
  const [name, setName] = useState('')
  const [rating, setRating] = useState(0)
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState<
    'idle' | 'loading' | 'success' | 'error'
  >('idle')
  const [errorMsg, setErrorMsg] = useState('')

  const maxChars = 500

  const handleSubmit = async () => {
    setErrorMsg('')

    if (!name.trim()) {
      setErrorMsg('Please enter your name')
      return
    }
    if (rating === 0) {
      setErrorMsg('Please tap a star to rate your experience')
      return
    }
    if (message.trim().length < 10) {
      setErrorMsg('Please write a bit more about your experience')
      return
    }

    setStatus('loading')

    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, rating, message })
      })

      const data = await res.json()

      if (!res.ok) {
        setErrorMsg(data.error || 'Something went wrong')
        setStatus('error')
        return
      }

      setStatus('success')
      // Reset form
      setName('')
      setRating(0)
      setMessage('')

    } catch {
      setErrorMsg('No internet connection. Please try again.')
      setStatus('error')
    }
  }

  if (status === 'success') {
    return (
      <div className="flex flex-col items-center justify-center py-8 gap-3">
        <div className="w-14 h-14 bg-[#f0fdf4] rounded-full flex items-center justify-center">
          <CheckCircle size={28} color="#15803d" />
        </div>
        <div className="text-center">
          <p className="font-[700] text-[#0f2318] text-[15px] mb-1">
            Thank you! 🎉
          </p>
          <p className="text-gray-500 text-[12px] leading-relaxed">
            Your review has been submitted and will appear 
            on the site after our team approves it.
          </p>
        </div>
        <button
          onClick={() => setStatus('idle')}
          className="text-[#15803d] text-[12px] font-[600] underline underline-offset-2"
        >
          Write another review
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">

      {/* Name input */}
      <div>
        <label className="text-[11px] font-[600] text-gray-500 uppercase tracking-wider mb-1.5 block">
          Your name
        </label>
        <input
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="e.g. Kwame A."
          maxLength={50}
          className="
            w-full border border-gray-200 rounded-xl
            px-4 py-3 text-[14px] text-[#0f2318]
            placeholder:text-gray-400 font-[500]
            outline-none focus:border-[#15803d] 
            focus:ring-2 focus:ring-[#15803d]/10
            transition-all bg-[#f8faf8]
          "
          style={{ fontSize: '16px' }}
        />
      </div>

      {/* Star rating */}
      <div>
        <label className="text-[11px] font-[600] text-gray-500 uppercase tracking-wider mb-1.5 block">
          Your rating
        </label>
        <div className="flex items-center gap-3">
          <StarRating value={rating} onChange={setRating} />
          {rating > 0 && (
            <span className="text-[12px] text-gray-500 font-[500]">
              {['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent!'][rating]}
            </span>
          )}
        </div>
      </div>

      {/* Message textarea */}
      <div>
        <label className="text-[11px] font-[600] text-gray-500 uppercase tracking-wider mb-1.5 block">
          Your experience
        </label>
        <textarea
          value={message}
          onChange={e => {
            if (e.target.value.length <= maxChars) {
              setMessage(e.target.value)
            }
          }}
          placeholder="Tell others about your experience with Comfort Health..."
          rows={3}
          className="
            w-full border border-gray-200 rounded-xl
            px-4 py-3 text-[14px] text-[#0f2318]
            placeholder:text-gray-400 font-[400]
            outline-none focus:border-[#15803d]
            focus:ring-2 focus:ring-[#15803d]/10
            transition-all resize-none bg-[#f8faf8]
          "
          style={{ fontSize: '16px' }}
        />
        <p className="text-[10px] text-gray-400 text-right mt-1">
          {message.length}/{maxChars}
        </p>
      </div>

      {/* Error message */}
      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
          <p className="text-red-600 text-[12px] font-[500]">{errorMsg}</p>
        </div>
      )}

      {/* Submit button */}
      <button
        onClick={handleSubmit}
        disabled={status === 'loading'}
        className="
          w-full flex items-center justify-center gap-2
          bg-[#15803d] hover:bg-[#166534] 
          active:scale-[0.98] active:bg-[#14532d]
          disabled:opacity-60 disabled:cursor-not-allowed
          transition-all duration-100
          rounded-xl py-3.5 text-white
          text-[14px] font-[700]
        "
      >
        {status === 'loading' ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            Submitting...
          </>
        ) : (
          <>
            <Send size={15} />
            Share my experience
          </>
        )}
      </button>

    </div>
  )
}

// ── PRODUCT REQUEST FORM ──────────────────────────────────
function ProductRequestForm() {
  const [name, setName] = useState('')
  const [productName, setProductName] = useState('')
  const [reason, setReason] = useState('')
  const [location, setLocation] = useState('')
  const [whatsappHref, setWhatsappHref] = useState('')
  const [status, setStatus] = useState<
    'idle' | 'loading' | 'success' | 'error'
  >('idle')
  const [errorMsg, setErrorMsg] = useState('')

  const handleSubmit = async () => {
    setErrorMsg('')

    if (!name.trim()) {
      setErrorMsg('Please enter your name')
      return
    }
    if (!productName.trim()) {
      setErrorMsg('Please enter the medicine or product name')
      return
    }
    if (!location.trim()) {
      setErrorMsg('Please enter or share your location')
      return
    }

    setStatus('loading')

    try {
      const res = await fetch('/api/product-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, productName, reason, location })
      })

      const data = await res.json()

      if (!res.ok) {
        setErrorMsg(data.error || 'Something went wrong')
        setStatus('error')
        return
      }

      setStatus('success')
      setWhatsappHref(getPharmacyWhatsAppLink(
        `Hi, I just submitted a product request.\nName: ${name.trim()}\nProduct: ${productName.trim()}\nLocation: ${location.trim()}${reason.trim() ? `\nNote: ${reason.trim()}` : ''}\nI would like to continue with any clarifications here.`,
      ))
      setName('')
      setProductName('')
      setReason('')
      setLocation('')

    } catch {
      setErrorMsg('No internet connection. Please try again.')
      setStatus('error')
    }
  }

  if (status === 'success') {
    return (
      <div className="flex flex-col items-center justify-center py-8 gap-3">
        <div className="w-14 h-14 bg-[#f0fdf4] rounded-full flex items-center justify-center">
          <CheckCircle size={28} color="#15803d" />
        </div>
        <div className="text-center">
          <p className="font-[700] text-[#0f2318] text-[15px] mb-1">
            Request received! 💊
          </p>
          <p className="text-gray-500 text-[12px] leading-relaxed">
            We will review your request and try to 
            add it to our pharmacy as soon as possible.
          </p>
        </div>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl bg-[#25d366] px-4 py-3 text-[13px] font-[700] text-white"
        >
          Continue with pharmacist on WhatsApp
        </a>
        <button
          onClick={() => setStatus('idle')}
          className="text-[#15803d] text-[12px] font-[600] underline underline-offset-2"
        >
          Request another product
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">

      {/* Name input */}
      <div>
        <label className="text-[11px] font-[600] text-gray-500 uppercase tracking-wider mb-1.5 block">
          Your name
        </label>
        <input
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder=""
          maxLength={50}
          className="
            w-full border border-gray-200 rounded-xl
            px-4 py-3 text-[14px] text-[#0f2318]
            placeholder:text-gray-400 font-[500]
            outline-none focus:border-[#15803d]
            focus:ring-2 focus:ring-[#15803d]/10
            transition-all bg-[#f8faf8]
          "
          style={{ fontSize: '16px' }}
        />
      </div>

      {/* Product name input */}
      <div>
        <label className="text-[11px] font-[600] text-gray-500 uppercase tracking-wider mb-1.5 block">
          Medicine or product name
        </label>
        <input
          type="text"
          value={productName}
          onChange={e => setProductName(e.target.value)}
          placeholder=""
          maxLength={100}
          className="
            w-full border border-gray-200 rounded-xl
            px-4 py-3 text-[14px] text-[#0f2318]
            placeholder:text-gray-400 font-[500]
            outline-none focus:border-[#15803d]
            focus:ring-2 focus:ring-[#15803d]/10
            transition-all bg-[#f8faf8]
          "
          style={{ fontSize: '16px' }}
        />
      </div>

      <RequestLocationField value={location} onChange={setLocation} />

      {/* Reason — optional */}
      <div>
        <label className="text-[11px] font-[600] text-gray-500 uppercase tracking-wider mb-1.5 block">
          Additional details
        </label>
        <textarea
          value={reason}
          onChange={e => setReason(e.target.value)}
          placeholder=""
          rows={2}
          maxLength={300}
          className="
            w-full border border-gray-200 rounded-xl
            px-4 py-3 text-[14px] text-[#0f2318]
            placeholder:text-gray-400 font-[400]
            outline-none focus:border-[#15803d]
            focus:ring-2 focus:ring-[#15803d]/10
            transition-all resize-none bg-[#f8faf8]
          "
          style={{ fontSize: '16px' }}
        />
      </div>

      {/* Error */}
      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
          <p className="text-red-600 text-[12px] font-[500]">{errorMsg}</p>
        </div>
      )}

      {/* Submit */}
      <button
        onClick={handleSubmit}
        disabled={status === 'loading'}
        className="
          w-full flex items-center justify-center gap-2
          bg-[#0f2318] hover:bg-[#1a3d2a]
          active:scale-[0.98]
          disabled:opacity-60 disabled:cursor-not-allowed
          transition-all duration-100
          rounded-xl py-3.5 text-white
          text-[14px] font-[700]
        "
      >
        {status === 'loading' ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            Sending request...
          </>
        ) : (
          <>
            <Package size={15} />
            Request this product
          </>
        )}
      </button>

    </div>
  )
}

// ── MAIN COMMUNITY SECTION COMPONENT ─────────────────────
export default function CommunitySection() {
  return (
    <section className="mb-5 px-3 py-4 md:mb-8 md:px-0 md:py-6" aria-labelledby="community-heading">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 max-w-2xl">
          <p className="mb-2 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.17em] text-[#15803d] md:text-[11px]">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#e8f4eb]"><MessageSquareHeart size={15} /></span>
            Better, together
          </p>
          <h2 id="community-heading" className="text-[28px] font-bold leading-tight tracking-[-0.04em] text-[#173323] md:text-[38px]">
            A little connection. <span className="text-[#15803d]">A whole lot of care.</span>
          </h2>
          <p className="mt-2 max-w-xl text-[13px] leading-6 text-[#5c7063] md:text-[15px]">
            Share what made a difference, or tell us what you would love to find. Your voice helps us care for our community better.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
          <article className="relative overflow-hidden rounded-[24px] border border-[#eadbd2] bg-[#f8eee8] p-4 sm:p-6 md:p-7">
            <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full border border-[#dcbfb0]/50 sm:h-56 sm:w-56" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-5 -top-5 h-32 w-32 rounded-full border border-[#dcbfb0]/40 sm:h-44 sm:w-44" />
            <div className="relative">
              <div className="mb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.13em] text-[#9b614b]">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-white/75"><Heart size={16} /></span>
                Your story, our inspiration
              </div>
              <h3 className="text-[23px] font-bold leading-tight tracking-[-0.03em] text-[#173323] sm:text-[27px]">
                Good experiences deserve to be shared.
              </h3>
              <p className="mt-2 max-w-lg text-[12px] leading-5 text-[#6e655f] sm:text-[13px] sm:leading-6">
                A helpful conversation, the right product, or a little peace of mind — we would love to hear about it.
              </p>

              <div className="my-5 flex items-center gap-3 rounded-2xl border border-white/80 bg-white/75 p-3.5 shadow-[0_8px_24px_-18px_rgba(74,48,35,0.35)] sm:p-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#eaf4ec] text-[#15803d]"><HeartHandshake size={20} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-bold text-[#173323]">Every story matters</p>
                  <p className="mt-0.5 text-[11px] leading-4 text-[#66736a]">Your review appears after our team approves it.</p>
                </div>
                <div aria-label="Five stars" className="flex shrink-0 text-[#d39a32]">
                  {Array.from({ length: 5 }, (_, index) => <Star key={index} size={13} fill="currentColor" />)}
                </div>
              </div>

              <div className="rounded-2xl border border-white/80 bg-white p-4 shadow-[0_12px_28px_-24px_rgba(23,51,35,0.4)] sm:p-5">
                <div className="mb-3 flex items-center gap-2 border-b border-[#edf1ee] pb-3">
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#fff8e8] text-[#c28c1d]"><Star size={16} fill="currentColor" /></span>
                  <div>
                    <p className="text-[12px] font-bold text-[#173323]">Share your experience</p>
                    <p className="text-[10px] text-[#778279]">Help others know what to expect</p>
                  </div>
                </div>
                <ReviewForm />
              </div>
            </div>
            <Sparkles aria-hidden="true" className="pointer-events-none absolute bottom-5 right-5 hidden text-[#b47c62]/40 sm:block" size={25} />
          </article>

          <article className="relative overflow-hidden rounded-[24px] border border-[#dbe9dd] bg-[#edf5ee] p-4 sm:p-6 md:p-7">
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -right-12 h-56 w-56 rounded-full bg-[#d9eadc]/70 blur-2xl" />
            <div className="relative">
              <div className="mb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.13em] text-[#15803d]">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-white/80"><Package size={16} /></span>
                Let’s find your everyday essentials
              </div>
              <h3 className="text-[23px] font-bold leading-tight tracking-[-0.03em] text-[#173323] sm:text-[27px]">
                Can’t find it? <span className="text-[#15803d]">Let’s change that.</span>
              </h3>
              <div className="mt-5 rounded-2xl border border-white/80 bg-white p-4 shadow-[0_12px_28px_-24px_rgba(23,51,35,0.4)] sm:p-5">
                <div className="mb-3 flex items-center gap-2 border-b border-[#edf1ee] pb-3">
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#eaf4ec] text-[#15803d]"><Package size={16} /></span>
                  <p className="text-[12px] font-bold text-[#173323]">Request a product</p>
                  <ArrowRight size={15} className="ml-auto text-[#15803d]" />
                </div>
                <ProductRequestForm />
              </div>

            </div>
          </article>
        </div>

        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#e0e9e1] bg-white px-4 py-3.5 sm:px-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#eaf4ec] text-[#15803d]"><HeartHandshake size={20} /></span>
          <div>
            <p className="text-[12px] font-bold text-[#173323] sm:text-[13px]">It’s more than products. It’s personal.</p>
            <p className="mt-0.5 text-[10px] leading-4 text-[#69786e] sm:text-[11px]">A space to be heard, a little help when you need it, and care that feels like care.</p>
          </div>
        </div>
      </div>
    </section>
  )
}
