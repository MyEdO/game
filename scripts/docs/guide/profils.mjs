// Les profils que le bestiaire de la 5e donne à une créature dont nos données n'ont que celui de la 4e, lus au livre.
// `profils.json` porte leurs mots en français ; un mot qu'il n'a pas arrête la construction. Une entrée que nos données savent déjà
// au livre de la 5e n'est pas touchée.
import { texteDuChapitre } from '../../raw/_lib.mjs'
import { LIVRE_DE_COEUR } from './fiches.mjs'
import MOTS_DE_PROFIL from './profils.json' with { type: 'json' }
import MOTS from './termes.json' with { type: 'json' }

const { creatures, traits, talents, libres, precisions, attaques, atouts, phrases, armures, protections } = MOTS_DE_PROFIL
const { '5e': LIVRE, '4e': ANCIEN } = LIVRE_DE_COEUR
/** Les chapitres du bestiaire, un par famille. */
const CHAPITRES = ['104', '105', '106', '107', '108', '109', '110', '111', '112']
const PARTIES = new Set(['Attacks', 'Armour', 'Skills', 'Talents', 'Traits', 'Traits Continued', 'Optional Traits', 'Trappings'])

/** Les profils d'un chapitre : `{ nom, page, parties: { Attacks: [ligne, …], … } }`. PURE. */
export function profilsLus(texte) {
  const lus = []
  let page = 0, courant, partie
  for (const ligne of texte.split('\n')) {
    page = Number(/data-folio="(\d+)"/.exec(ligne)?.[1] ?? page)
    const titre = /^#+ (.*)/.exec(ligne)?.[1].replace(/<[^>]*>|\*/g, '').trim()
    if (creatures[titre]) lus.push(courant = { nom: titre, page, parties: {} })
    else if (titre && !PARTIES.has(titre)) courant = undefined
    if (titre) partie = creatures[titre] ? 'profil' : titre.replace(' Continued', '')
    else if (courant && ligne.trim()) (courant.parties[partie] ??= []).push(ligne.trim())
  }
  return lus
}

const francais = (table, mot, ou) => {
  const lu = table[mot]
  if (!lu) throw new Error(`profils.json : « ${mot} » n'a pas de français (${ou})`)
  return lu
}
const sansEtoiles = (texte) => texte.replaceAll('*', '').trim()
/** « Hatred (Orcs, Goblins) 3 » : le nom, ses précisions et sa valeur. */
const morceaux = (texte) => /^(.+?)(?: \(([^)]*)\))?(?: (\+?\d+\+?))?$/.exec(sansEtoiles(texte)).slice(1)
const nomsDe = (ligne) => ligne.split(/,\s+(?![^(]*\))/).map(sansEtoiles).filter(Boolean)
const precision = (texte, ou, mots = precisions) => texte.split(/( or | to |, )/).map((m, i) => (i % 2 ? { ' or ': ' ou ', ' to ': ' à ', ', ': ', ' }[m] : /^\d+$/.test(m) ? m : francais(mots, m, ou))).join('')

const PHRASES = Object.fromEntries(Object.entries(phrases).map(([vo, fr]) => [sansEtoiles(vo), fr]))
/** Une attaque : son nom, son pourcentage, ses Dégâts, puis ses Atouts et ce qu'elle a de propre. */
function attaque(ligne, ou) {
  const nue = sansEtoiles(ligne)
  const [, auChoix, nom, toucher, degats, reste] = /^(Optional )?(.+?):? \((\d+)(?:\/(\+\d+))?\),? ?(.*)$/.exec(nue) ?? /^(Optional )?([^:]+):()() (.*)$/.exec(nue)
  const suite = PHRASES[reste] ? [PHRASES[reste]] : reste.split(', ').filter(Boolean).map((m) => {
    const portee = /^(\d+) yards$/.exec(m)
    return portee ? `${portee[1]} mètres` : atouts[m] ? `*${atouts[m]}*` : francais(PHRASES, m, ou)
  })
  return `**${francais(attaques, nom, ou)}**${toucher && ` ${toucher}`}${[degats && `Dégâts ${degats}`, ...suite].filter(Boolean).map((m) => `, ${m}`).join('')}${auChoix ? ' (au choix)' : ''}`
}
function armure(ligne, ou) {
  const [, auChoix, nom, valeur, reste] = /^(Optional )?([^:]+): (\+?\d+)(?: AP)? ?(.*)$/.exec(sansEtoiles(ligne))
  if (nom === 'Toughness Bonus') return `**Bonus d’Endurance** ${valeur}`
  return `**${francais(armures, nom, ou)}** ${valeur} PA${reste ? francais(protections, reste, ou) : ''}${auChoix ? ' (au choix)' : ''}`
}

/** Le Compendium, chaque profil du livre de la 5e à la place de celui de la 4e. */
export function avecLesProfils(compendium, lecteur) {
  const cinquieme = compendium['5e']
  const entree = (categorie, id, ou) => {
    const e = cinquieme[categorie].find((x) => x.id === id)
    if (!e) throw new Error(`profils.json : ${categorie}/${id} absent du Compendium (${ou})`)
    return e
  }
  const parNom = new Map(cinquieme.skills.map((e) => [e.label.replace(/'/g, '’'), e]))
  const ref = (category, e, suite) => ({ t: 'ref', category, id: e.id, show: [e.label.replace(/ \(.*\)$/, ''), ...suite.filter(Boolean)].join(' ') })
  const trait = (texte, ou) => {
    const [nom, args, valeur] = morceaux(texte)
    if (libres[nom]) return { t: 'chip', label: `${libres[nom]}${args ? ` (${precision(args, ou)})` : ''}` }
    return ref('traits', entree('traits', francais(traits, nom, ou), ou), [args && (/^\d+$/.test(args) ? args : `(${precision(args, ou, nom === 'Venom' ? MOTS.difficultes : precisions)})`), valeur])
  }
  const competence = (texte, ou) => {
    // « Melee (Basic 60, Polearm 60) » : deux spécialités, chacune la sienne
    const double = /^(\w+) \((\w[\w-]*) (\d+), (\w[\w-]*) (\d+)\)$/.exec(texte)
    if (double) return [`${double[1]} (${double[2]}) ${double[3]}`, `${double[1]} (${double[4]}) ${double[5]}`].flatMap((t) => competence(t, ou))
    const [nom, args, valeur] = morceaux(texte)
    const e = parNom.get(MOTS.competences[nom === 'Tracking' ? 'Track' : nom])
    if (!e) throw new Error(`« ${nom} » n'est pas une Compétence (${ou})`)
    return [ref('skills', e, [args && `(${precision(args, ou)})`, valeur])]
  }
  const talent = (ligne, ou) => {
    const nom = /^\*\*([^:]+):/.exec(ligne)?.[1]
    if (!nom) throw new Error(`Talent illisible (${ou}) : ${ligne}`)
    return ref('talents', entree('talents', francais(talents, nom, ou), ou), [])
  }
  const lus = CHAPITRES.flatMap((ch) => profilsLus(texteDuChapitre(LIVRE.abbr, ch, lecteur).texte))
  const manquants = Object.keys(creatures).filter((nom) => !lus.some((p) => p.nom === nom))
  if (manquants.length) throw new Error(`profils.json : absents du bestiaire, ${manquants.join(', ')}`)
  const parId = new Map(lus.map((p) => [creatures[p.nom], p]))
  const profil = (e) => {
    const p = parId.get(e.id), ou = `${LIVRE.abbr} p. ${p.page}, ${p.nom}`
    const valeurs = p.parties.profil.filter((l) => l.startsWith('|')).at(-1).split('|').slice(1, -1).map((v) => v.trim())
    if (valeurs.length !== e.statblock.profile.length) throw new Error(`Profil illisible (${ou})`)
    const du = (partie) => (p.parties[partie] ?? []).filter((l) => /^\*\*[^*]+/.test(l))
    const section = (title, rows, layout) => (rows.length ? [{ title, layout, rows }] : [])
    const auChoix = (p.parties['Optional Traits'] ?? []).slice(0, 1)
    return {
      ...e, source: { book: LIVRE.abbr, page: p.page },
      statblock: { ...e.statblock, profile: e.statblock.profile.map((c, i) => ({ ...c, value: valeurs[i] })), traits: [] },
      sections: [
        ...section('Attaques', du('Attacks').map((l) => ({ t: 'text', text: attaque(l, ou) }))),
        ...section('Armure', du('Armour').map((l) => ({ t: 'text', text: armure(l, ou) }))),
        ...section('Compétences', (p.parties.Skills ?? []).flatMap(nomsDe).flatMap((t) => competence(t, ou)), 'chips'),
        ...section('Talents', (p.parties.Talents ?? []).map((l) => talent(l, ou)), 'chips'),
        ...section('Traits', du('Traits').map((l) => trait(/^\*\*(.+?):?\*\*/.exec(l)[1], ou)), 'chips'),
        ...section('Traits au choix', auChoix.flatMap(nomsDe).map((t) => trait(t, ou)), 'chips'),
        ...(e.sections ?? []).filter((s) => !s.title.startsWith('Traits')),
      ],
    }
  }
  return { ...compendium, '5e': { ...cinquieme, creatures: cinquieme.creatures.map((e) => (parId.has(e.id) && e.source?.book === ANCIEN.abbr ? profil(e) : e)) } }
}
