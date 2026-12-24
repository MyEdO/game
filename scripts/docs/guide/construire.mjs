// Guide des règles pour humains : une page HTML construite depuis l'Atlas.
//   npm run guide:construire            → dist/guide-des-regles/index.html
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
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

const CIBLE = 'dist/guide-des-regles/index.html'
const SQUELETTE = new URL('./page.html', import.meta.url)

const compendium = avecLesProfils(await compendiumParEdition(), LECTEUR_DU_DISQUE)
const chapitres = chapitresDe(sectionsDeLAtlas(), SOMMAIRE, LECTEUR_DU_DISQUE, lecteurDesDonnees(compendium))
const citees = new Set(chapitres.flatMap(([, sujets]) => sujets.flatMap(([, blocs]) => blocs.flatMap(({ r }) => r.flatMap(({ t }) => t ?? [])))))
const listes = listesDuCatalogue(compendium, CATALOGUE, VF, traducteurDe(termesDuCatalogue()), citees)
mkdirSync(dirname(CIBLE), { recursive: true })
writeFileSync(CIBLE, pageDuGuide(readFileSync(SQUELETTE, 'utf8'), { chapitres, listes, motsDeJoueur: MOTS, synonymes: SYNONYMES, jour: new Date().toISOString().slice(0, 10) }))
console.log(`${CIBLE} : ${chapitres.reduce((n, [, sujets]) => n + sujets.length, 0)} sujets, ${listes.reduce((n, [, , fiches]) => n + fiches.length, 0)} fiches`)
process.exit(0) // le chargeur de Vite garde le processus ouvert
