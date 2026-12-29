// Les consignes d'un MÉTIER d'agent : les entrées d'`AGENTS.md`, du credo et des règles de machine qui lui servent,
// extraites telles quelles à chaque lancement (`scripts/hooks/contexte-sous-agent.mjs`). La fiche de l'agent déclare son
// `metier` et se passe des fichiers entiers (`omitClaudeMd`).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const AGENTS = 'AGENTS.md'
const CREDO = '.claude/credo.md'
const OUTILS = '.claude/rules/outils.md'

const MACHINE = { [OUTILS]: ['Un code de sortie', '**Canal par geste**', '**`grep`**', '**lean-ctx**'] }

/** Par métier, le début des entrées de liste qu'il reçoit, dans l'ordre des fichiers. */
export const CONSIGNES_PAR_METIER = Object.freeze({
  /** Lire un livre, en tirer une règle ou un texte. */
  livre: {
    [AGENTS]: ['**Aucune invention de règles.**', '**Aucune retranscription', '**Pas de MJ', 'Toute règle de jeu se vérifie', 'Tout arbitrage UTILISATEUR'],
    [CREDO]: ["**D'abord la couche"],
    ...MACHINE,
  },
  /** Écrire du code, une donnée, un écran ou un modèle. */
  code: {
    [AGENTS]: ['**Le moteur', '**Aucune retranscription', '**Un commentaire porte', 'Toute règle de jeu se vérifie', 'Le poison de ton périmètre', 'Toute LOGIQUE'],
    [CREDO]: ['**Zéro dette.**', '**Le minimum qui ferme', "**Réutiliser l'existant", '**Règles générales', '**Poison de commentaire', "**L'arbre git est partagé**"],
    ...MACHINE,
  },
  /** Lire le code ou la donnée et rapporter. */
  lecture: MACHINE,
  /** Jouer une page et rapporter. */
  recette: {
    [AGENTS]: ['**Interface'],
    ...MACHINE,
  },
})

// Une entrée de liste, puces d'une citation comprises : `- `, `3. ` ou `> - ` ; ses suites sont en retrait ou citées.
const DEBUT = /^(?:> )?(?:- |\d+\. )/

/** Les entrées de liste de premier niveau de `texte`, sans leur puce, lignes de suite repliées. PURE. */
export function entreesDeListe(texte) {
  const entrees = []
  let ouverte = false
  for (const ligne of texte.replace(/\r\n/g, '\n').split('\n')) {
    if (DEBUT.test(ligne)) {
      entrees.push(ligne.replace(DEBUT, '').trim())
      ouverte = true
    } else if (ouverte && /^(?:> )? +\S/.test(ligne)) entrees[entrees.length - 1] += ` ${ligne.replace(/^> /, '').trim()}`
    else ouverte = false
  }
  return entrees
}

/** Le texte des consignes de `metier`, lu sous `racine`. Une tête qui ne désigne pas une seule entrée lève. */
export function consignesDeMetier(metier, racine) {
  const parFichier = CONSIGNES_PAR_METIER[metier]
  if (!parFichier) throw new Error(`métier inconnu : ${metier}`)
  const puces = Object.entries(parFichier).flatMap(([fichier, tetes]) => {
    const entrees = entreesDeListe(readFileSync(join(racine, fichier), 'utf8'))
    return tetes.map((tete) => {
      const trouvees = entrees.filter((e) => e.startsWith(tete))
      if (trouvees.length !== 1) throw new Error(`${fichier} : ${trouvees.length} entrée(s) « ${tete} » pour le métier ${metier}`)
      return `- ${trouvees[0]}`
    })
  })
  return [`# Consignes de ton métier (extraites d'${AGENTS}, de ${CREDO} et de ${OUTILS})`, '',
    `Un doc à ouvrir que ton brief ne nomme pas : la table de routage d'${AGENTS}.`, '', ...puces].join('\n')
}
