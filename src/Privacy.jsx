import { useSeo, PAGE_SEO } from './seo'
import PageShell from './PageShell'
import { AdSetting } from './AdChoice'

// What the site really does with people's data, in English and French. Keep it
// true: a new service, cookie or stored field changes both languages and the
// date. Privacy.test.jsx holds the two in step.
const CONTACT = 'lucaboemio@gmail.com'

const linkStyle = { color: 'var(--gold)' }
const h2Style = {
  fontFamily: 'var(--font-display)',
  fontSize: 26, fontWeight: 800, letterSpacing: 1,
  color: 'var(--gold)', marginBottom: 12,
}
const h3Style = {
  fontSize: 13, fontWeight: 700, letterSpacing: 0.5,
  color: 'var(--gold)', textTransform: 'uppercase',
  marginTop: 28, marginBottom: 6,
}
const listStyle = { margin: '6px 0 0', paddingLeft: 20 }

const Out = ({ href, children }) => <a href={href} style={linkStyle}>{children}</a>
const Email = () => <Out href={`mailto:${CONTACT}`}>{CONTACT}</Out>

function Section({ title, children }) {
  return (
    <section>
      <h3 style={h3Style}>{title}</h3>
      {children}
    </section>
  )
}

function English() {
  return (
    <section lang="en" id="english">
      <h2 style={h2Style}>English</h2>
      <p>This page explains what <b>Streakle</b> (playstreakle.com) collects about you, why, who else sees it and what you can do about it. You can play every game without an account.</p>

      <Section title="1. Your ad choice">
        <p>We only load Google ads if you allow them. If you say no, or don't answer, nothing from Google's ad service loads.</p>
        <AdSetting lang="en" />
      </Section>

      <Section title="2. What we collect">
        <ul style={listStyle}>
          <li><b>If you sign in with Google:</b> your name, email address and profile picture, which Google sends us. We never see your Google password.</li>
          <li><b>When a signed-in player finishes a daily puzzle:</b> the game, the date, whether you solved it, your score or time, and the swaps, hints or mistakes you used.</li>
          <li><b>If you join a private prediction pool:</b> your picks, when you made them and your points.</li>
          <li><b>When you visit any page:</b> our host receives your IP address and basic browser details, as every website does. We also count visits: the page, the site you came from, your approximate location (at most your city), and your type of device and browser. This count uses no cookies and isn't tied to your account.</li>
        </ul>
      </Section>

      <Section title="3. Why we use it">
        <p>To sign you in, save your results, show your streaks, run the pools, keep the site working and secure, and see which games people play. If you allow ads, also to show them. We don't send marketing email.</p>
      </Section>

      <Section title="4. What stays in your browser">
        <p>We don't set cookies of our own. We use your browser's local storage to keep your game in progress, your display setting, your ad choice, results waiting to be saved and, if you sign in, your session. Results you earn as a guest are saved to your account if you sign in later in the same browser. Clearing this site's data in your browser removes all of it.</p>
      </Section>

      <Section title="5. Google ads">
        <p>If you allow ads, Google AdSense and its partners use cookies and similar tools, and receive your IP address and the pages you visit here, to choose, limit and measure ads. They may use your earlier visits to this and other sites to personalize them. Read <Out href="https://policies.google.com/technologies/partner-sites">how Google uses this information</Out>, or turn off personalized ads in <Out href="https://adssettings.google.com">Google's Ads Settings</Out> and at <Out href="https://www.aboutads.info">aboutads.info</Out>. We don't load ads on the sign-in page or in the pools.</p>
      </Section>

      <Section title="6. Who else receives it">
        <ul style={listStyle}>
          <li><b>Supabase</b> stores accounts, results and pool picks for us.</li>
          <li><b>Vercel</b> hosts the site and counts visits (Vercel Web Analytics).</li>
          <li><b>Google</b> handles sign-in and, if you allow them, ads.</li>
          <li><b>ESPN</b> and <b>Flagcdn</b> supply team logos and flags, and Google supplies profile pictures. Your browser fetches these directly, so those services see your IP address.</li>
          <li><b>Members of a pool you join</b> see your name, picture, picks and points. Nobody else sees your results.</li>
        </ul>
        <p style={{ marginTop: 6 }}>We don't sell your personal information. We would hand it to authorities only if the law required it. These services may store or handle it outside Quebec and Canada, including in the United States.</p>
      </Section>

      <Section title="7. How long we keep it">
        <p>We keep your account, results and picks until you ask us to delete your account. A finished pool keeps a record of its final standings, with members' names and points; ask us and we'll take your name out of it. Our providers delete their technical logs on their own schedules.</p>
      </Section>

      <Section title="8. Your rights">
        <p>You can ask to see your personal information, get a copy in a common digital format, have it corrected or have it deleted. You can also withdraw your consent: change your ad choice above at any time, or ask us to delete your account. Email us and we'll answer within 30 days. If you live in Quebec and aren't satisfied, you can complain to the <Out href="https://www.cai.gouv.qc.ca">Commission d'accès à l'information</Out>. Elsewhere, you can contact your own privacy regulator.</p>
      </Section>

      <Section title="9. Children">
        <p>Streakle is for people aged 13 and over, or 14 and over in Quebec. If you think a younger child has created an account, tell us and we'll delete it.</p>
      </Section>

      <Section title="10. Security">
        <p>Connections to the site are encrypted, and database rules let each player read only their own results. No system is perfectly secure. If an incident put you at risk of serious harm, we would tell you.</p>
      </Section>

      <Section title="11. Changes">
        <p>When this policy changes, we update it here with a new date at the top.</p>
      </Section>

      <Section title="12. Person in charge and contact">
        <p>The person in charge of protecting personal information is the <b>Owner of Streakle</b>: <Email />.</p>
      </Section>
    </section>
  )
}

function French() {
  return (
    <section lang="fr" id="francais">
      <h2 style={h2Style}>Français</h2>
      <p>Cette page explique quels renseignements <b>Streakle</b> (playstreakle.com) recueille à votre sujet, pourquoi, qui d'autre les voit et ce que vous pouvez faire. Vous pouvez jouer à tous les jeux sans compte.</p>

      <Section title="1. Votre choix concernant les annonces">
        <p>Nous ne chargeons les annonces Google que si vous les acceptez. Si vous refusez ou ne répondez pas, rien ne provient du service publicitaire de Google.</p>
        <AdSetting lang="fr" />
      </Section>

      <Section title="2. Ce que nous recueillons">
        <ul style={listStyle}>
          <li><b>Si vous vous connectez avec Google :</b> votre nom, votre adresse courriel et votre photo de profil, que Google nous transmet. Nous ne voyons jamais votre mot de passe Google.</li>
          <li><b>Quand un joueur connecté termine un casse-tête du jour :</b> le jeu, la date, si vous l'avez réussi, votre score ou votre temps, et les échanges, indices ou erreurs utilisés.</li>
          <li><b>Si vous participez à un groupe de pronostics privé :</b> vos choix, le moment où vous les avez faits et vos points.</li>
          <li><b>Quand vous visitez une page :</b> notre hébergeur reçoit votre adresse IP et des renseignements de base sur votre navigateur, comme pour tout site Web. Nous comptons aussi les visites : la page, le site d'où vous venez, votre emplacement approximatif (au plus précis, votre ville) ainsi que votre type d'appareil et de navigateur. Ce décompte n'utilise aucun témoin et n'est pas lié à votre compte.</li>
        </ul>
      </Section>

      <Section title="3. Pourquoi nous les utilisons">
        <p>Pour vous connecter, enregistrer vos résultats, afficher vos séries, gérer les groupes de pronostics, assurer le fonctionnement et la sécurité du site, et savoir quels jeux sont joués. Si vous acceptez les annonces, aussi pour les afficher. Nous n'envoyons pas de courriels publicitaires.</p>
      </Section>

      <Section title="4. Ce qui reste dans votre navigateur">
        <p>Nous n'installons aucun témoin (cookie) nous-mêmes. Nous utilisons le stockage local de votre navigateur pour conserver votre partie en cours, votre réglage d'affichage, votre choix concernant les annonces, les résultats en attente d'enregistrement et, si vous vous connectez, votre session. Les résultats obtenus sans compte sont enregistrés dans votre compte si vous vous connectez plus tard dans le même navigateur. Effacer les données de ce site dans votre navigateur supprime le tout.</p>
      </Section>

      <Section title="5. Annonces Google">
        <p>Si vous acceptez les annonces, Google AdSense et ses partenaires utilisent des témoins et des outils semblables, et reçoivent votre adresse IP et les pages que vous visitez ici, pour choisir, limiter et mesurer les annonces. Ils peuvent se servir de vos visites antérieures sur ce site et sur d'autres pour les personnaliser. Voyez <Out href="https://policies.google.com/technologies/partner-sites?hl=fr">comment Google utilise ces renseignements</Out>, ou désactivez les annonces personnalisées dans les <Out href="https://adssettings.google.com">paramètres des annonces Google</Out> et sur <Out href="https://www.aboutads.info">aboutads.info</Out>. Nous ne chargeons aucune annonce sur la page de connexion ni dans les groupes de pronostics.</p>
      </Section>

      <Section title="6. Qui d'autre les reçoit">
        <ul style={listStyle}>
          <li><b>Supabase</b> conserve pour nous les comptes, les résultats et les pronostics.</li>
          <li><b>Vercel</b> héberge le site et compte les visites (Vercel Web Analytics).</li>
          <li><b>Google</b> gère la connexion et, si vous les acceptez, les annonces.</li>
          <li><b>ESPN</b> et <b>Flagcdn</b> fournissent les logos d'équipes et les drapeaux, et Google fournit les photos de profil. Votre navigateur les demande directement; ces services voient donc votre adresse IP.</li>
          <li><b>Les membres d'un groupe auquel vous participez</b> voient votre nom, votre photo, vos choix et vos points. Personne d'autre ne voit vos résultats.</li>
        </ul>
        <p style={{ marginTop: 6 }}>Nous ne vendons pas vos renseignements personnels. Nous ne les remettrions aux autorités que si la loi l'exigeait. Ces services peuvent les conserver ou les traiter à l'extérieur du Québec et du Canada, notamment aux États-Unis.</p>
      </Section>

      <Section title="7. Durée de conservation">
        <p>Nous conservons votre compte, vos résultats et vos pronostics jusqu'à ce que vous demandiez la suppression de votre compte. Un groupe terminé garde son classement final, avec le nom et les points de ses membres; sur demande, nous en retirerons votre nom. Nos fournisseurs suppriment leurs journaux techniques selon leurs propres délais.</p>
      </Section>

      <Section title="8. Vos droits">
        <p>Vous pouvez demander à consulter vos renseignements personnels, à en recevoir une copie dans un format numérique courant, à les faire corriger ou à les faire supprimer. Vous pouvez aussi retirer votre consentement : modifiez votre choix concernant les annonces ci-dessus en tout temps, ou demandez-nous de supprimer votre compte. Écrivez-nous et nous répondrons dans les 30 jours. Si vous habitez au Québec et que vous n'êtes pas satisfait de notre réponse, vous pouvez porter plainte à la <Out href="https://www.cai.gouv.qc.ca">Commission d'accès à l'information</Out>. Ailleurs, vous pouvez vous adresser à l'organisme de protection de la vie privée de votre région.</p>
      </Section>

      <Section title="9. Enfants">
        <p>Streakle s'adresse aux personnes de 13 ans et plus, ou de 14 ans et plus au Québec. Si vous croyez qu'un enfant plus jeune a créé un compte, dites-le-nous et nous le supprimerons.</p>
      </Section>

      <Section title="10. Sécurité">
        <p>Les connexions au site sont chiffrées, et les règles de la base de données ne permettent à chaque joueur de lire que ses propres résultats. Aucun système n'est parfaitement sûr. Si un incident vous exposait à un risque de préjudice sérieux, nous vous en aviserions.</p>
      </Section>

      <Section title="11. Modifications">
        <p>Lorsque cette politique change, nous la mettons à jour ici avec une nouvelle date en haut de la page.</p>
      </Section>

      <Section title="12. Personne responsable et contact">
        <p>La personne responsable de la protection des renseignements personnels est le <b>propriétaire de Streakle</b> : <Email />.</p>
      </Section>
    </section>
  )
}

export default function Privacy() {
  useSeo(PAGE_SEO.privacy)
  // The page has its own ad switch (AdSetting), so the footer doesn't ask too.
  return (
    <PageShell title="PRIVACY POLICY" date="Last updated December 29, 2026 · Mise à jour le 29 décembre 2026" width={680} showAdAsk={false}>
      <div style={{ color: 'var(--text-2)', lineHeight: 1.8, fontSize: 14, marginTop: 20 }}>
        <p style={{ marginBottom: 24 }}><a href="#francais" lang="fr" style={linkStyle}>Lire en français</a></p>
        <English />
        <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '48px 0' }} />
        <French />
      </div>
    </PageShell>
  )
}
