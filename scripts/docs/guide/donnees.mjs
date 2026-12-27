// Les cellules d'une table et les listes de noms de l'Atlas que nos données savent déjà : « = » les y lit, et les recopier est refusé.
import { livreDuSigle } from '../../raw/_lib.mjs'
import { tableTotale } from '../../../src/lib/tableTotale.ts'
import { entreesDe, faitEnClair, nu, plat } from './catalogue.mjs'
import CATALOGUE from './catalogue.json' with { type: 'json' }

/** Ce que porte un bateau, ou un véhicule sur la route. */
const PORTE = ['Capacité', 'Chargement']
/** Un titre de colonne court, pour le fait qu'il abrège, ou les faits dont le premier connu vaut. */
const EN_LONG = {
  "1 Enc": 'Valeur (1 Enc, conservé)', 'Atout': 'Atouts', 'Avir.': 'Avirons', 'Atouts et Défauts': 'Qualités', 'B': 'Blessures', 'Bless.': 'Blessures', "Celle de l'ennemi": 'Puissance ennemie',
  'CO': 'Prix', 'Compétence': 'Compétences', 'Charge': PORTE, 'Chg': PORTE, 'Cont.': PORTE, 'Dispo.': 'Disponibilité', 'E': 'Endurance', 'Enc.': 'Enc', 'End.': 'Endurance', 'Éq.': 'Équipage',
  'Équip.': 'Équipage', 'Long.': 'Longueur', 'Man': 'Manœuvrabilité', 'Man.': 'Manœuvrabilité', 'Mouv.': 'Mouvement', 'Mvt': 'Propulsions', 'Où': 'Emplacement', 'Porte': PORTE, 'Produits': 'Production', 'PX': 'PX d’apprentissage', 'R': 'Richesse', 'Rames': 'Avirons', 'Rich.': 'Richesse', 'Sa Puissance': 'Puissance alliée', 'T/R': 'Taille/Richesse', 'Soldats': 'Garnison ; Milice', 'T': 'Taille', 'Une dose': 'Prix', 'Voiles': 'Voile',
}
/** Les lettres du livre pour la valeur d'une troupe (LSS 15 l.140-144). */
const TROUPES = [['soldats entraînés et équipés', 'a'], ['troupes moyennes', 'b'], ['troupes mal entraînées', 'c']]
/** L'allure d'un navire, comme ses tables l'abrègent : « 4 (30) », son Mouvement et son équipage. */
const enAllure = (texte) => texte.replace(/\bM(\d+) \(équipage (\d+)\)/g, '$1 ($2)')
/** Le nom d'une rangée ou d'une entrée, sans mise en forme ni sigle de livre. */
const nomNu = (nom) => plat(nu(nom).replaceAll('*', '')).replace(/’/g, "'").trim()

/** Ce qu'une entrée dit sous un titre de colonne : un fait de son en-tête, d'une de ses sections ou de son texte, ou les noms d'une section. */
function valeurDe(e, colonne) {
  const long = EN_LONG[colonne] ?? colonne
  if (Array.isArray(long)) return long.map((c) => valeurDe(e, c)).find(Boolean) ?? ''
  const [lien] = / ; |\//.exec(long) ?? []
  if (lien) {
    const faits = long.split(lien).map((c) => valeurDe(e, c))
    return faits.every(Boolean) ? faits.join(lien) : ''
  }
  const voulu = plat(long)
  const dit = (titre) => plat(titre) === voulu
  const rangees = (e.sections ?? []).flatMap((s) => s.rows)
  const fait = e.meta?.find((m) => dit(m.label))?.value ?? rangees.find((r) => r.t === 'kv' && dit(r.k))?.v
    ?? [...(e.desc ?? '').matchAll(/^\*\*([^*:]+):\*\* (.+)$/gm)].find(([, titre]) => dit(titre))?.[2]
  if (fait) return TROUPES.reduce((v, [troupe, lettre]) => v.replaceAll(` (${troupe})`, ` ${lettre}`), enAllure(faitEnClair(long, fait)))
  return e.sections?.find((s) => dit(s.title))?.rows.map((r) => nu(r.t === 'kv' ? `${r.k} ${enAllure(r.v)}` : r.show ?? r.label ?? '').replace(/ \((?:plaque tournante|structure)\)$/, '')).filter(Boolean).join(', ') ?? ''
}

const estDuCoeur = (sigle) => Boolean(livreDuSigle(sigle)?.coeur)
const AU_CATALOGUE = new Set(CATALOGUE.flatMap(({ de = [] }) => de))

/** Lit nos données dans le Compendium, sous une édition et pour le livre cité. Une valeur qu'elles savent et que l'Atlas recopie est refusée.
 *  `table` : les cellules « = » d'une table, la rangée au nom d'une entrée de ce livre, la colonne au nom d'un de ses faits ; « = et ses Traits » ajoute à la valeur lue.
 *  `noms` : « **Miracles :** = » dans la partie d'une entrée, les noms de cette section que ce livre donne. PURE. */
export function lecteurDesDonnees(compendium) {
  const parNom = tableTotale(Object.keys(compendium), (edition) => Object.keys(compendium[edition])
    .map((c) => [c, Map.groupBy(entreesDe(compendium, c, edition), (e) => nomNu(e.label))]))
  /** Une entrée est d'un livre dès qu'une édition l'y lit : le Juck du Mort sur le Reik se lit au livre de base de la 5e. */
  const livres = Map.groupBy(Object.values(compendium).flatMap((categories) => Object.entries(categories).flatMap(([c, entrees]) => entrees.map((e) => [`${c}/${e.id}`, e.source?.book]))), ([cle]) => cle)
  const sienne = (cle, livre) => livres.get(cle).some(([, book]) => book === livre || (estDuCoeur(livre) && estDuCoeur(book)))
  const table = ([titres, ...corps], edition, livre, ou) => {
    const [{ categorie, faits }] = parNom[edition].map(([c, noms]) => {
      const lus = corps.map(([nom]) => {
        const siennes = (noms.get(nomNu(nom)) ?? []).filter((e) => sienne(`${c}/${e.id}`, livre))
        return titres.map((t, i) => (i && t && siennes.length ? valeurDe(siennes[0], t) : ''))
      })
      return { categorie: c, faits: lus, connues: lus.filter((r) => r.some(Boolean)).length }
    }).sort((a, b) => b.connues - a.connues)
    return [titres, ...corps.map((rangee, r) => rangee.map((cellule, c) => {
      const su = faits[r][c], lue = cellule.startsWith('=')
      if (lue && !su) throw new Error(`${ou} : « ${rangee[0]} » n'a pas de « ${titres[c]} » dans nos données`)
      if (!lue && su) throw new Error(`${ou} : « ${rangee[0]} », « ${titres[c]} » est dans nos données (${su}), écris « = » au lieu de « ${cellule} »`)
      // le nom d'une fiche du catalogue y mène, comme tout nom en italique
      if (!c && AU_CATALOGUE.has(categorie) && faits[r].some(Boolean) && !cellule.includes('*')) return `*${cellule}*`
      return lue ? su + cellule.slice(1) : cellule
    }))]
  }
  const noms = (texte, edition, livre, ou) => {
    const [debut, titre] = /^\*\*(?:Autres )?([^*:]+) :\*\* /.exec(texte) ?? []
    if (!titre) return texte
    const partie = nomNu(ou.split(' › ')[1].split(', ')[0])
    const rangees = parNom[edition].flatMap(([, entrees]) => (entrees.get(partie) ?? []).flatMap((e) => e.sections ?? []))
      .find((s) => plat(s.title) === plat(titre))?.rows.filter((r) => r.t === 'ref') ?? []
    // un supplément qui prend tous ses noms à d'autres livres les donne tous
    const siens = rangees.filter((r) => sienne(`${r.category}/${r.id}`, livre))
    const sus = (siens.length ? siens : rangees).map((r) => `*${r.show.replace(/^Bénédiction de (?=\p{Lu})/u, '')}*`).join(', ')
    const lue = texte.startsWith('=', debut.length)
    if (lue !== Boolean(sus)) throw new Error(`${ou} : « ${titre} » ${lue ? "n'est pas" : 'est'} dans nos données${lue ? '' : ` (${sus}), écris « = »`}`)
    return lue ? debut + sus + texte.slice(debut.length + 1) : texte
  }
  return { table, noms }
}
