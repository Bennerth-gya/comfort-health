export function getPharmacyWhatsAppLink(message: string) {
  const rawPhone = process.env.NEXT_PUBLIC_PHARMACY_PHONE ?? '0537355068'
  const digits = rawPhone.replace(/\D/g, '')
  const internationalPhone = digits.startsWith('0')
    ? `233${digits.slice(1)}`
    : digits.startsWith('233')
      ? digits
      : `233${digits}`

  return `https://wa.me/${internationalPhone}?text=${encodeURIComponent(message)}`
}
