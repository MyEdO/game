// Guide des règles pour humains : une page HTML construite depuis l'Atlas.
//   npm run guide:construire → dist/guide-des-regles/ : la page, seule nécessaire à la lecture ; `version.json`, que compare une page
//   gardée hors ligne ; `hors-ligne.js`, qui l'ouvre sans réseau
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { LECTEUR_DU_DISQUE } from '../../source/lieux.mjs'
import { sectionsDeLAtlas } from './fiches.mjs'
import { listesDuCatalogue } from './catalogue.mjs'
import { compendiumParEdition } from './compendium.mjs'
import { lecteurDesDonnees } from './donnees.mjs'
import { chapitresDe, pageDuGuide } from './page.mjs'
import { avecLesProfils } from './profils.mjs'
import { termesDuCatalogue } from './termes.mjs'
import { traducteurDe } from './traduction.mjs'
import CATALOGUE from './catalogue.json' with { type: 'json' }
import VF from './vf.json' with { type: 'json' }
import MOTS from './mots-de-joueur.json' with { type: 'json' }
import SYNONYMES from './synonymes.json' with { type: 'json' }
import SOMMAIRE from './sommaire.json' with { type: 'json' }

const DOSSIER = 'dist/guide-des-regles'
const CIBLE = `${DOSSIER}/index.html`
const POLICES = ['400-normal', '400-italic', '500-normal', '700-normal', '800-normal'].map((nom) => {
  const [graisse, style] = nom.split('-')
  const police = readFileSync(new URL(`../../../hotes/kit/polices/alegreya-sans-latin-${nom}.woff2`, import.meta.url), 'base64')
  return `@font-face{font-family:"Alegreya Sans";font-weight:${graisse};font-style:${style};font-display:swap;src:url(data:font/woff2;base64,${police}) format("woff2")}`
}).join('\n')
const SQUELETTE = readFileSync(new URL('./page.html', import.meta.url), 'utf8').replace('/* __POLICES__ */', POLICES)

const compendium = avecLesProfils(await compendiumParEdition(), LECTEUR_DU_DISQUE)
const chapitres = chapitresDe(sectionsDeLAtlas(), SOMMAIRE, LECTEUR_DU_DISQUE, lecteurDesDonnees(compendium))
const citees = new Set(chapitres.flatMap(([, sujets]) => sujets.flatMap(([, blocs]) => blocs.flatMap(({ r }) => r.flatMap(({ t }) => t ?? [])))))
const listes = listesDuCatalogue(compendium, CATALOGUE, VF, traducteurDe(termesDuCatalogue()), citees)
const page = (jour, version) => pageDuGuide(SQUELETTE, { chapitres, listes, motsDeJoueur: MOTS, synonymes: SYNONYMES, jour, version })
const jour = new Date().toISOString().slice(0, 10)
const version = createHash('sha256').update(page('', '')).digest('hex').slice(0, 12) // le contenu seul : une page refaite à l'identique n'est pas neuve
mkdirSync(DOSSIER, { recursive: true })
writeFileSync(CIBLE, page(jour, version))
writeFileSync(`${DOSSIER}/version.json`, JSON.stringify({ version, jour }))
copyFileSync(new URL('./hors-ligne.js', import.meta.url), `${DOSSIER}/hors-ligne.js`)
console.log(`${CIBLE} : ${chapitres.reduce((n, [, sujets]) => n + sujets.length, 0)} sujets, ${listes.reduce((n, [, , fiches]) => n + fiches.length, 0)} fiches`)
process.exit(0) // le chargeur de Vite garde le processus ouvert
