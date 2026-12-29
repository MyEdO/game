/** Le compte rendu d'un combat de la page Rencontres, pour l'analyser : chaque ligne de son journal, les dés de chaque coup
 *  dessous, et l'état de chaque combattant à la fin ; à lire dans la page, et en texte à exporter. MyEdO/game#7945 */
import type { FaitDuCombat, IssueDuCombat } from '../../src/hote/combat';
import { detailDeLEntree, redigerLEntree, redigerSansRattache, texteDeLEtat } from '../../src/hote/journal';
import { avecSigne } from '../../src/lib/avecSigne';
import { echapperRegex } from '../../src/lib/regex';
import { difficultyText, isOutOfAction, libelleDeLaLigne, montantAffiche, type EntreeDuJournal } from '../../src/noyau';
import { catalogue } from './atelier';

/** Un combat dont le journal se garde ; `issue` absente, il s'est quitté avant sa fin. */
export interface CombatGarde extends Pick<IssueDuCombat, 'combattants' | 'faits'> { issue?: IssueDuCombat['issue'] }
/** Une ligne du journal et ce qui la détaille ; `round`, elle en ouvre un. */
export interface LigneDuCompteRendu { texte: string; details: string[]; round: boolean }
export interface CompteRendu { issue: string; lignes: LigneDuCompteRendu[]; fin: { titre: string; combattants: string[] }[] }

type Combattant = CombatGarde['combattants'][number];
type JetDeCombat = NonNullable<NonNullable<FaitDuCombat['coup']>['result']['attackerDetail']>;

const ISSUES = {
  victoire: 'Le camp allié l’emporte', defaite: 'Le camp allié est vaincu', fuite: 'Le camp allié fuit', impasse: 'Aucun camp ne l’emporte',
} as const satisfies Record<IssueDuCombat['issue'], string>;

/** Le nom de chaque combattant, par son id : les homonymes se numérotent dans l'ordre du combat. */
function nomsDe(combattants: readonly Combattant[]): Map<string, string> {
  return new Map(combattants.map((c) => {
    const memes = combattants.filter((x) => x.label === c.label);
    return [c.id, memes.length > 1 ? `${c.label} ${memes.indexOf(c) + 1}` : c.label];
  }));
}

/** L'entrée `entree` où chaque combattant qu'elle désigne par son id porte son nom de `noms`. */
const nommer = (entree: EntreeDuJournal, noms: ReadonlyMap<string, string>): EntreeDuJournal =>
  JSON.parse(JSON.stringify(entree), (_cle, x) => {
    const nom = typeof x?.nom === 'string' ? noms.get(x.sorte === 'fait' ? x.fait.cible : x.id) : undefined;
    return nom === undefined ? x : { ...x, nom };
  });

/** `texte` où les homonymes que l'entrée ne désigne que par leur nom portent leur numéro : l'acteur de l'événement à la
 *  première mention, sa cible aux suivantes, ou à toutes quand son nom n'est pas celui de l'acteur ; tout autre reste sans
 *  numéro. */
function numeroter(texte: string, ids: readonly (string | undefined)[], combattants: readonly Combattant[], noms: ReadonlyMap<string, string>): string {
  const enCause = [...new Set(ids)].flatMap((id) => combattants.find((c) => c.id === id) ?? []).filter((c) => noms.get(c.id) !== c.label);
  return [...new Set(enCause.map((c) => c.label))].reduce((dit, nom) => {
    const memes = enCause.filter((c) => c.label === nom);
    const [tete, ...suites] = dit.split(new RegExp(`(?<![\\p{L}\\p{N}-])${echapperRegex(nom)}(?![\\p{L}\\p{N}-]| \\d)`, 'u'));
    return suites.reduce((debut, suite, i) => `${debut}${noms.get(memes[Math.min(i, memes.length - 1)].id)!}${suite}`, tete);
  }, texte);
}

/** Le jet `d` d'un camp : ce qu'il teste, sa cible et ce qui la compose, le dé, le DR. */
function texteDuJet(qui: string, d: JetDeCombat): string {
  const nommes = [...(d.difficultyParts ?? []), ...(d.mods ?? [])];
  const reste = d.modifier - nommes.reduce((somme, m) => somme + m.value, 0);
  const parts = [
    `base ${d.base}`,
    ...nommes.map((m) => `${libelleDeLaLigne(m)} ${montantAffiche(m)}`),
    ...(reste ? [`${difficultyText(d.difficulty, d.difficultyCombined)}, reste ${avecSigne(reste)}`] : []),
    ...(d.modsDR ?? []).map((m) => `${m.label} ${montantAffiche(m)}`),
  ];
  return `${qui}, ${d.label} : ${d.roll} pour ${d.target} (${parts.join(', ')}), DR ${avecSigne(d.sl)}`;
}

function detailsDuCoup({ from, to, result: { attackerDetail: a, defenderDetail: d }, weapon }: NonNullable<FaitDuCombat['coup']>, noms: ReadonlyMap<string, string>): string[] {
  return [...(a ? [`${texteDuJet(noms.get(from)!, a)}, arme : ${weapon.label}`] : []), ...(d ? [texteDuJet(noms.get(to)!, d)] : [])];
}

const etatDe = (c: Combattant, nom: string): string => [
  `${nom} : ${Math.max(0, c.wounds.current)}/${c.wounds.max} Blessures`,
  ...(c.dead ? ['mort'] : isOutOfAction(c, catalogue()) ? ['hors de combat'] : []),
  ...c.conditions.map((x) => texteDeLEtat(x.id, x.value)),
].join(', ');

export function compteRendu({ issue, combattants, faits }: CombatGarde): CompteRendu {
  const noms = nomsDe(combattants);
  const lignes: LigneDuCompteRendu[] = [];
  for (const { ligne, coup } of faits) {
    const evenement = ligne.de === 'combat' ? ligne.evenement : undefined;
    const entree = nommer(ligne.de === 'combat' ? ligne.evenement.entree : ligne.entree, noms);
    if (entree.ailleurs) continue;
    const sous = evenement?.kind === 'detail' ? lignes[lignes.length - 1] : undefined;
    const redige = sous ? redigerSansRattache(entree) : redigerLEntree(entree);
    if (!redige) continue;
    const texte = numeroter(redige, [evenement?.actorId, evenement?.targetId], combattants, noms);
    if (sous) sous.details.push(texte);
    else lignes.push({ texte, details: [...(coup ? detailsDuCoup(coup, noms) : []), ...(detailDeLEntree(entree)?.split('\n') ?? [])], round: evenement?.kind === 'round' });
  }
  return {
    issue: issue ? ISSUES[issue] : 'Combat quitté avant sa fin',
    lignes,
    fin: ([['Alliés', 'heros'], ['Adversaires', 'ennemi']] as const)
      .map(([titre, camp]) => ({ titre, combattants: combattants.filter((c) => c.kind === camp).map((c) => etatDe(c, noms.get(c.id)!)) })),
  };
}

/** Le compte rendu `c` en texte, sous le titre `titre`. */
export function enTexte(titre: string, c: CompteRendu): string {
  return [
    titre, c.issue, '',
    ...c.lignes.flatMap((l) => [...(l.round ? [''] : []), l.texte, ...l.details.map((x) => `    ${x}`)]),
    ...c.fin.flatMap((camp) => ['', `${camp.titre} à la fin`, ...camp.combattants.map((x) => `    ${x}`)]),
    '',
  ].join('\n');
}
