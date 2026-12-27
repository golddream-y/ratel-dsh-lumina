import { LuminaRing } from '../brand/LuminaRing.tsx'

/** Product attribution stays independent of the host logo and live team state. */
export function TeamSignature({ zh }: { zh: boolean }) {
  const label = zh ? '由流光（Ratel Lumina）提供' : 'Provided by Ratel Lumina'
  return <span data-lt-signature="" role="img" aria-label={label} title={label}>
    <LuminaRing size={20} periodic={false} />
    Lumina
  </span>
}
