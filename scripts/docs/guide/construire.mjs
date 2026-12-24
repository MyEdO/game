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
import { termesDuCatalogue } from './termes.mjs'
import { traducteurDe } from './traduction.mjs'
import CATALOGUE from './catalogue.json' with { type: 'json' }
import VF from './vf.json' with { type: 'json' }
import SOMMAIRE from './sommaire.json' with { type: 'json' }

const CIBLE = 'dist/guide-des-regles/index.html'
const SQUELETTE = new URL('./page.html', import.meta.url)

const compendium = await compendiumParEdition()
const listes = listesDuCatalogue(compendium, CATALOGUE, VF, traducteurDe(termesDuCatalogue()))
const chapitres = chapitresDe(sectionsDeLAtlas(), SOMMAIRE, LECTEUR_DU_DISQUE, lecteurDesDonnees(compendium))
mkdirSync(dirname(CIBLE), { recursive: true })
writeFileSync(CIBLE, pageDuGuide(readFileSync(SQUELETTE, 'utf8'), { chapitres, listes, jour: new Date().toISOString().slice(0, 10) }))
console.log(`${CIBLE} : ${chapitres.reduce((n, [, sujets]) => n + sujets.length, 0)} sujets, ${listes.reduce((n, [, , fiches]) => n + fiches.length, 0)} fiches`)
process.exit(0) // le chargeur de Vite garde le processus ouvert
