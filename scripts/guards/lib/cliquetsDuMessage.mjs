/** Ce qu'un message de commit déclare d'un stock qui grandit, et ce qui en reste sans déclaration. */
import { PORTEURS_SOUS_LA_PORTE } from './porteursDesComptes.mjs'
import { bilanDesStocks, croissancesDuBilan, MOTIF_MIN } from './stocksNominatifs.mjs'

/**
 * Lignes DÉCLARÉES par un message de commit sous un MOT-CLÉ : `<MOT>: <fichier> +N — <motif>`. Lecteur
 * UNIQUE des déclarations au compte exact — `CLIQUET:` (un stock qui grandit, ci-dessous) et
 * `RECLASSEMENT:` (une revendication `css` qui sort des sites du stock CSS, `reclassementCss.mjs`).
 * Le tiret peut être cadratin, demi-cadratin ou trait d'union ; un motif plus court que `MOTIF_MIN`
 * n'est pas retenu (l'appelant voit alors le fichier comme non couvert).
 * @param {string} message @param {string} motCle
 * @returns {{ fichier: string, n: number, motif: string }[]}
 */
export function declarationsDuMessage(message, motCle) {
  const out = [];
  const motif = new RegExp(String.raw`^[^\S\n]*${motCle}\s*:\s*(\S+)\s*\+(\d+)\s*[—–-]\s*(.+)$`, 'gm');
  for (const m of String(message ?? '').matchAll(motif)) {
    const raison = m[3].trim();
    if (raison.length >= MOTIF_MIN) out.push({ fichier: m[1].replace(/\\/g, '/'), n: Number(m[2]), motif: raison });
  }
  return out;
}

/** Cliquets DÉCLARÉS par un message de commit : `CLIQUET: <fichier> +N — <motif>`. */
export const cliquetsDuMessage = (message) => declarationsDuMessage(message, 'CLIQUET');

/**
 * Les mesures NON COUVERTES par les lignes déclarées : une mesure `{ fichier, n }` n'est couverte que
 * par UNE ligne qui la nomme ET annonce son compte exact — sinon la ligne serait un tampon qui survit
 * au geste suivant, et deux lignes pour un même fichier laisseraient choisir la bonne. Juge UNIQUE de
 * `CLIQUET:` (ci-dessous) et de `RECLASSEMENT:` (`reclassementCss.mjs`).
 * @template {{ fichier: string, n: number }} M
 * @param {readonly M[]} mesures @param {readonly { fichier: string, n: number }[]} lignes
 * @returns {(M & { declare: number | null, declarees?: number[] })[]} `declare` = le premier `+N` lu
 *   pour ce fichier ; `declarees` = tous, présent seulement s'il y en a plusieurs.
 */
export function mesuresNonCouvertes(mesures, lignes) {
  return mesures.flatMap((m) => {
    const pourLui = lignes.filter((d) => d.fichier === m.fichier);
    if (pourLui.length === 1 && pourLui[0].n === m.n) return [];
    const declarees = pourLui.length > 1 ? { declarees: pourLui.map((d) => d.n) } : {};
    return [{ ...m, declare: pourLui.length ? pourLui[0].n : null, ...declarees }];
  });
}

/**
 * Ce que le message a déclaré pour une mesure non couverte, en clair : aucune ligne, un compte
 * faux, ou plusieurs lignes pour le même fichier.
 * @param {{ n: number, declare: number | null, declarees?: number[] }} r @returns {string}
 */
export function declarationLue(r) {
  if (r.declarees) return `le message porte ${r.declarees.length} lignes (${r.declarees.map((n) => `+${n}`).join(', ')}) — une seule par fichier`;
  if (r.declare === null) return 'aucune ligne au message';
  return `le message annonce \`+${r.declare}\`, pas +${r.n}`;
}

/**
 * Croissances NON COUVERTES par un cliquet du message : un cliquet ne couvre un fichier que s'il
 * ANNONCE LE BON COMPTE (`+N` = la croissance nette réelle) — sinon la ligne serait un tampon qui
 * survit à l'ajout suivant.
 * @param {{ diff: string, message: string }} p
 * @param {Parameters<typeof croissanceDesStocks>[1]} images
 * @returns {{ fichier: string, ajoutees: number, retirees: number, net: number, exemples: string[],
 *   declare: number | null }[]}
 * @throws {Error} propagé de `croissanceDesStocks` : sans `images.lirePostImage`, le compte ment.
 */
export function croissancesNonCouvertes({ diff, message }, images) {
  return nonCouvertesDuBilan(bilanDesStocks(diff, images), message);
}

/**
 * `croissancesNonCouvertes` sur un bilan DÉJÀ lu (`bilanDesStocks`) : la plage le lit une fois. Un porteur de la porte
 * des comptes (`PORTEURS_SOUS_LA_PORTE`, `porteursDesComptes.mjs`) n’est couvert par AUCUNE ligne : sa croissance est
 * rendue `sousLaPorte`.
 */
export function nonCouvertesDuBilan(bilan, message) {
  const mesures = croissancesDuBilan(bilan).map((c) => ({ ...c, n: c.net }));
  const admissibles = cliquetsDuMessage(message).filter((l) => !PORTEURS_SOUS_LA_PORTE.includes(l.fichier));
  return mesuresNonCouvertes(mesures, admissibles).map(({ n: _n, ...c }) => ({ ...c, sousLaPorte: PORTEURS_SOUS_LA_PORTE.includes(c.fichier) }));
}

/** Le refus des croissances `sousLaPorte` dont `lignes` disent chacune le fichier : aucune ligne de message ne les admet. */
export const refusSousLaPorte = (lignes) =>
  `⛔ STOCK SOUS LA PORTE \`comptes:plage\` qui NAÎT ou GRANDIT : ${lignes.join(' || ')}. Migrer vers la forme cible ; ` +
  "la porte comptes:plage refuse toute hausse, aucun `CLIQUET:` ne l'admet (`SOUS_LA_PORTE`, scripts/guards/lib/occurrencesStock.mjs).";

/**
 * Le geste qui porte une ligne (`CLIQUET:`, `RECLASSEMENT:`) au message des commits d'une PLAGE à qui
 * un refus est attribué, selon qu'ils sont des FUSIONS (`fusion`) ou des commits simples : chaque sorte
 * présente a le sien, sans `rebase -i`.
 * @param {{ fusion: boolean }[]} refus @returns {string}
 */
export function gesteSurLesCommitsFautifs(refus) {
  const gestes = [];
  if (refus.some((r) => !r.fusion)) {
    gestes.push('commit simple : `git commit --amend` s’il est la tête ; plus bas, reconstruire la pile depuis son parent '
      + '(`git cherry-pick` du commit, `git commit --amend`, puis `git cherry-pick` des suivants)');
  }
  if (refus.some((r) => r.fusion)) gestes.push('FUSION : `git commit --amend` de la fusion si elle est la tête ; sinon refaire la fusion');
  return gestes.join(' ; ');
}

/** Refus lisible d'une croissance : ce qui a grossi, de combien, trois exemples, et le geste — `refusSousLaPorte`
 *  pour un porteur de la porte des comptes. */
export function raisonDeRefus(croissances) {
  const ligne = (c) => {
    const compte = `+${c.net} entrée(s) nette(s) (${c.ajoutees} ajoutée(s), ${c.retirees} retirée(s))`;
    const declare = c.declare === null ? '' : ` — ${declarationLue({ ...c, n: c.net })}`;
    return `${c.fichier} : ${compte}${declare} — ex. ${c.exemples.join(' · ')}`;
  };
  const gardees = croissances.filter((c) => c.sousLaPorte);
  const admissibles = croissances.filter((c) => !c.sousLaPorte);
  return [
    ...(admissibles.length ? [raisonAdmissible(admissibles.map(ligne))] : []),
    ...(gardees.length ? [refusSousLaPorte(gardees.map(ligne))] : []),
  ].join('\n');
}

/** Le refus des croissances qu'un `CLIQUET:` au compte exact admettrait. */
function raisonAdmissible(lignes) {
  return (
    `⛔ STOCK NOMINATIF qui NAÎT ou GRANDIT : ${lignes.join(' || ')}. Un stock nominatif est une ` +
    "DETTE vers zéro, jamais un registre : retirer l'entrée, ou porter la règle dans le socle pour " +
    "qu'aucune entrée ne soit nécessaire. Si la croissance est délibérée, le message de commit la " +
    'DIT : `CLIQUET: <fichier> +N — <motif>` (motif d’au moins ' + MOTIF_MIN + ' caractères). `+N` '
    + "compte les ENTRÉES du stock — ses éléments —, jamais ce qu'elles dénombrent."
  );
}
