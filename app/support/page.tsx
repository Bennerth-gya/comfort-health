import Link from 'next/link'
import { ArrowLeft, Clock, MessageCircle, Phone, ShieldCheck } from 'lucide-react'
import { PHARMACY_CONFIG } from '@/lib/config'

export const metadata = {
  title: 'Talk to a Pharmacist | ComfortHealth',
  description: 'Call or WhatsApp a ComfortHealth pharmacist for personal health and product guidance.',
}

function toTel(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, '')}`
}

export default function SupportPage() {
  const whatsappHref = `${PHARMACY_CONFIG.whatsappLink}?text=${encodeURIComponent(
    'Hi, I would like to speak with a pharmacist. Please help me.'
  )}`

  return (
    <main className="min-h-[70vh] bg-[#f7faf8] px-4 py-8 md:py-14">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#315b46] hover:text-[#15803d]">
          <ArrowLeft size={17} aria-hidden="true" /> Back to shopping
        </Link>

        <section className="overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-sm">
          <div className="bg-[#0f2318] px-6 py-8 text-white md:px-9 md:py-10">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#15803d]">
              <Phone size={23} aria-hidden="true" />
            </div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">Pharmacist support</p>
            <h1 className="mt-2 text-3xl font-bold leading-tight md:text-4xl">Talk to a pharmacist</h1>
            <p className="mt-3 max-w-lg text-sm leading-6 text-emerald-50/80 md:text-base">
              Get help choosing a product or ask a health question. Call us or message us on WhatsApp—no account or form needed.
            </p>
          </div>

          <div className="space-y-5 p-5 md:p-8">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#25d366] px-5 py-3 text-base font-bold text-white shadow-sm transition hover:bg-[#1ebe5d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803d]"
            >
              <MessageCircle size={20} aria-hidden="true" /> Message the pharmacist on WhatsApp
            </a>

            <div>
              <h2 className="text-sm font-bold text-[#0f2318]">Or call us directly</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {PHARMACY_CONFIG.phoneNumbers.map((line, index) => (
                  <a
                    key={line.phone}
                    href={toTel(line.phone)}
                    className="flex min-h-16 items-center gap-3 rounded-xl border border-emerald-100 bg-[#f7faf8] px-4 py-3 transition hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803d]"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[#15803d]">
                      <Phone size={18} aria-hidden="true" />
                    </span>
                    <span>
                      <span className="block text-xs font-medium text-gray-500">{index === 0 ? 'Main line' : 'Alternative line'}</span>
                      <span className="block text-base font-bold text-[#0f2318]">{line.display}</span>
                    </span>
                  </a>
                ))}
              </div>
            </div>

            <div className="flex gap-3 rounded-xl bg-emerald-50 p-4 text-sm leading-5 text-[#315b46]">
              <Clock className="mt-0.5 shrink-0 text-[#15803d]" size={18} aria-hidden="true" />
              <p><strong>Available during pharmacy hours.</strong> If we miss your call, leave us a WhatsApp message and we’ll get back to you.</p>
            </div>
            <p className="flex items-start gap-2 text-xs leading-5 text-gray-500">
              <ShieldCheck className="mt-0.5 shrink-0 text-[#15803d]" size={15} aria-hidden="true" />
              For emergencies, contact your nearest hospital or emergency service.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}
