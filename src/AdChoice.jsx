import { useEffect, useId, useRef, useSyncExternalStore } from 'react'
import { getAdChoice, setAdChoice, subscribeAdChoice } from './ads'
import { isSecondTap } from './doubleTap'
import './AdChoice.css'

const useAdChoice = () => useSyncExternalStore(subscribeAdChoice, getAdChoice)

// The site is in English, but consent has to be understood: visitors whose
// browser is in French are asked in French.
const ASK = {
  en: {
    title: 'Can we show Google ads?',
    body: 'Ads help keep Streakle free. If you allow them, Google uses cookies and your IP address to choose and measure them. You can change your mind any time on the',
    privacy: 'Privacy page',
    yes: 'Allow ads',
    no: 'No ads',
  },
  fr: {
    title: 'Pouvons-nous afficher des annonces Google ?',
    body: "Les annonces aident à garder Streakle gratuit. Si vous les acceptez, Google utilise des témoins (cookies) et votre adresse IP pour les choisir et les mesurer. Vous pouvez changer d'avis en tout temps sur la",
    privacy: 'page Confidentialité',
    yes: 'Accepter les annonces',
    no: 'Refuser les annonces',
  },
}

/**
 * Asks a visitor who hasn't chosen yet whether ads may load; nothing after
 * that. On Home it stays in view at the bottom of the screen. The games put it
 * in their footer, where it can't cover their controls. The other pages leave
 * it out: they have no ads, or (Privacy) a switch of their own.
 *
 * @param {object} props
 * @param {boolean} [props.isPinned] - keep it at the bottom of the screen
 */
export function AdAsk({ isPinned = false }) {
  const askRef = useRef(null)
  const titleId = useId()
  const pressedElsewhere = useRef(-Infinity) // when the page was last pressed outside the question
  const isAnswered = useAdChoice() !== null

  useEffect(() => {
    if (isAnswered) return
    const onPress = (e) => { if (!askRef.current?.contains(e.target)) pressedElsewhere.current = e.timeStamp }
    window.addEventListener('pointerdown', onPress, true)
    return () => window.removeEventListener('pointerdown', onPress, true)
  }, [isAnswered])

  if (isAnswered) return null
  const lang = navigator.language?.toLowerCase().startsWith('fr') ? 'fr' : 'en'
  const t = ASK[lang]

  // The clicked button goes away with the question, so focus moves to the
  // footer (a tap doesn't scroll to it). Not to a link in it: Words leaves
  // Enter to a focused link, so the next guess typed would open that page.
  // The second tap of a double tap is no answer: the first can close a list
  // above the footer, and bring the question up under the finger. Consent has
  // to be meant, so here a tap that quick is no answer wherever the first was.
  const choose = (e, choice) => {
    if (isSecondTap(e, pressedElsewhere.current)) return
    document.querySelector('footer')?.focus({ preventScroll: e.detail > 0 })
    setAdChoice(choice)
  }

  return (
    <section ref={askRef} className={`ad-ask${isPinned ? ' ad-ask-pinned' : ''}`} lang={lang} aria-labelledby={titleId} data-no-page-shortcuts>
      <div className="ad-ask-text">
        <b id={titleId}>{t.title}</b>
        <p>{t.body} <a href="/privacy">{t.privacy}</a>.</p>
      </div>
      <div className="ad-ask-buttons">
        <button type="button" onClick={(e) => choose(e, 'no')}>{t.no}</button>
        <button type="button" onClick={(e) => choose(e, 'yes')}>{t.yes}</button>
      </div>
    </section>
  )
}

const SETTING = {
  en: { on: 'Ads are on: you allowed them.', off: 'Ads are off: you said no.', unset: "Ads are off: you haven't chosen yet.", allow: 'Allow ads', stop: 'Turn ads off' },
  fr: { on: 'Les annonces sont activées : vous les avez acceptées.', off: 'Les annonces sont désactivées : vous les avez refusées.', unset: "Les annonces sont désactivées : vous n'avez pas encore choisi.", allow: 'Accepter les annonces', stop: 'Désactiver les annonces' },
}

/**
 * The Privacy page's switch: what the choice is now, and the way to change it.
 *
 * @param {object} props
 * @param {'en' | 'fr'} props.lang
 */
export function AdSetting({ lang }) {
  const choice = useAdChoice()
  const t = SETTING[lang]
  const isOn = choice === 'yes'
  return (
    <div className="ad-setting">
      <span role="status">{isOn ? t.on : choice === 'no' ? t.off : t.unset}</span>
      <button type="button" onClick={() => setAdChoice(isOn ? 'no' : 'yes')}>{isOn ? t.stop : t.allow}</button>
    </div>
  )
}
