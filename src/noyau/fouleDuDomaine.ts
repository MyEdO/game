/**
 * Ce qu'un Domaine compte autour du lanceur (`domains.castBonus`) : les pions d'un État, ou les combattants de Groupes nommés,
 * et ce que ce compte donne à ses Tests de magie et à ses Imparfaites. LDB 48 l.201 ; TT 11 l.19-23 ; CRB 070 l.71, l.109
 */
import type { Catalogue, EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { porteeEnCases } from '../engine/grid';
import { groupesDe, groupMatch } from '../engine/groups';
import { isOutOfAction } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { resolveFormula, valeurSansTirage } from '../engine/formule';
import type { PassiveMod } from '../engine/ops/passifs';
import { passifsAvecLesTraits } from '../engine/trauma';
import type { Combatant, LigneDeDR, LigneDeSource } from '../engine/types';
import { t } from '../i18n';
import { accueilDuGroupe } from './accueil';
import { sceneFearSources } from './encounterPsychFlow';
import type { Jeu } from './etat';
import { sceneDuLieu } from './magieDuLieu';
import { distanceDeCombat } from './monde/lineOfSight';
import type { Scene } from './monde/scene';
import { echelleDe } from '../geometry/grid';

type Foule = NonNullable<EntreeDuDataset<'domains'>['castBonus']>;
type Rayon = Foule['radiusM'];
/** Un Groupe compté : ses membres à portée, ceux que son lanceur compte en plus (`fouleComptee`) compris, et les unités qu'ils font. */
interface LigneDeFoule { groupe: string; membres: number; unites: number }
type FouleComptee = Extract<PassiveMod['op'], { op: 'fouleComptee' }>;
/** Ce que la foule donne à un Test : un modificateur, des lignes de DR et des sources d'Avantage. */
interface ApportDeLaFoule { mod: number; dr: LigneDeDR[]; sources: LigneDeSource[] }

const membreDe = (c: Combatant, groupe: string, cat: Catalogue): boolean => groupMatch(groupe, groupesDe(c, cat), cat);

/** La distance de `lanceur` à `c`, sans fin d'une altitude à l'autre. LDB 85 l.437 */
const distanceDuLanceur = (scene: Scene | null, lanceur: Combatant, c: Combatant, cat: Catalogue): number =>
  ((c.altitude ?? 0) === (lanceur.altitude ?? 0) ? distanceDeCombat(scene, lanceur, c, cat) : Infinity);

/** Les autres que `lanceur`, chacun à sa distance de lui : les combattants, ou hors combat le groupe, à ses côtés, et les
 *  personnages de la scène. */
function autresPresents(s: Jeu, lanceur: Combatant, cat: Catalogue): { c: Combatant; distance: number }[] {
  const { battle } = s;
  const autres = (tous: readonly Combatant[]): Combatant[] => tous.filter((c) => c.id !== lanceur.id);
  if (battle) return autres(battle.combatants).map((c) => ({ c, distance: distanceDuLanceur(s.scene, lanceur, c, cat) }));
  const scene = sceneDuLieu(s);
  const ici = { ...lanceur, pos: s.partyPos };
  return [
    ...autres(s.party).map((c) => ({ c, distance: 0 })),
    ...(scene ? autres(sceneFearSources(s, accueilDuGroupe(s))) : []).map((c) => ({ c, distance: distanceDuLanceur(scene, ici, c, cat) })),
  ];
}

/** Ce que `lanceur` compte pour sa magie au-delà de la scène. TT 11 l.92, l.112, l.276 */
const foulesComptees = (lanceur: Combatant, cat: Catalogue): FouleComptee[] =>
  passifsAvecLesTraits(lanceur, cat).flatMap(({ op }) => (op.op === 'fouleComptee' ? [op] : []));
const nombreCompte = (f: FouleComptee, lanceur: Combatant, cat: Catalogue): number => resolveFormula(f.count ?? 0, lanceur, undefined, undefined, undefined, undefined, undefined, undefined, cat);

/** Les membres de chaque Groupe que compte `foule` à `rayon` mètres de `lanceur`, ceux de `comptees` en plus ; aucun s'il compte
 *  pour isolé. TT 11 l.22-23, l.92, l.112 */
function lignesDeFoule(s: Jeu, lanceur: Combatant, { compte }: Foule, rayon: Rayon, comptees: readonly FouleComptee[], cat: Catalogue): LigneDeFoule[] {
  if (!('groupes' in compte) || comptees.some((f) => f.isole)) return [];
  const portee = porteeEnCases(valeurSansTirage(rayon, lanceur, cat), echelleDe(s.scene));
  const proches = autresPresents(s, lanceur, cat).filter(({ c, distance }) => distance <= portee && !isOutOfAction(c, cat));
  return compte.groupes.map(({ groupe: { id }, pour = 1 }) => {
    const membres = proches.filter(({ c }) => membreDe(c, id, cat)).length
      + comptees.reduce((n, f) => n + (f.groupe && (f.groupe.id === id || groupMatch(id, [f.groupe.id], cat)) ? nombreCompte(f, lanceur, cat) : 0), 0);
    return { groupe: id, membres, unites: Math.floor(membres / pour) };
  });
}

/** Les pions de l'État que compte `foule` à portée de `lanceur`, les siens compris, en combat. LDB 48 l.201 */
function pionsDeLEtat(s: Jeu, lanceur: Combatant, { compte, radiusM: rayon }: Foule, cat: Catalogue): number {
  if (!('etat' in compte) || !lanceur.pos) return 0;
  const portee = porteeEnCases(valeurSansTirage(rayon, lanceur, cat), echelleDe(s.scene));
  return (s.battle?.combatants ?? [])
    .filter((c) => c.pos && !isOutOfAction(c, cat) && distanceDuLanceur(s.scene, lanceur, c, cat) <= portee)
    .reduce((n, c) => n + stacks(c, compte.etat, cat), 0);
}

/** `lanceur` est-il le seul vivant de la scène parmi les Groupes que compte `foule`, ou compte-t-il toujours pour tel. TT 11 l.21, l.92 */
const estIsole = (s: Jeu, lanceur: Combatant, { compte }: Foule, comptees: readonly FouleComptee[], cat: Catalogue): boolean =>
  'groupes' in compte && (comptees.some((f) => f.isole) || (!comptees.length && !autresPresents(s, lanceur, cat).some(({ c }) => !c.dead && compte.groupes.some(({ groupe }) => membreDe(c, groupe.id, cat)))));

/** Ce que la foule du Domaine `domaine` donne au Test `test` de `lanceur`. LDB 48 l.201 ; TT 11 l.21-22 ; CRB 070 l.71, l.109 */
export function apportDeLaFoule(s: Jeu, lanceur: Combatant, domaine: string | undefined, test: 'incantation' | 'focalisation', cat: Catalogue): ApportDeLaFoule {
  const foule = entreeDe('domains', domaine, cat)?.castBonus;
  if (!domaine || !foule) return { mod: 0, dr: [], sources: [] };
  const { mod, dr, donne, isole, tests } = foule;
  const refDuDomaine = { category: 'domains', id: domaine };
  const comptees = foulesComptees(lanceur, cat);
  const lignes = !tests || tests.includes(test) ? lignesDeFoule(s, lanceur, foule, foule.radiusM, comptees, cat).filter((l) => l.unites) : [];
  const unites = lignes.reduce((n, l) => n + l.unites, 0) + (!tests || tests.includes(test) ? pionsDeLEtat(s, lanceur, foule, cat) : 0);
  return {
    mod: (mod ?? 0) * unites,
    dr: [
      ...(isole && estIsole(s, lanceur, foule, comptees, cat) ? [{ label: t('incantation.dr.isole'), dr: isole, famille: 'circonstance' as const, ref: refDuDomaine }] : []),
      ...(dr ? lignes.map((l) => ({
        label: t('incantation.dr.foule', { n: l.membres, groupe: refLabel('groups', { id: l.groupe }, undefined, cat) }), dr: dr * l.unites, famille: 'circonstance' as const, ref: refDuDomaine,
      })) : []),
    ],
    sources: donne && unites ? [{ label: t('incantation.avantage.foule'), famille: 'circonstance', ref: refDuDomaine, sens: donne, cause: `domains/${domaine}` }] : [],
  };
}

/** Ce que la foule ajoute au jet de `lanceur` sur la table des Imparfaites du Domaine `domaine`. TT 11 l.23, l.276 */
export function ajoutDeLaFoule(s: Jeu, lanceur: Combatant, domaine: string, cat: Catalogue): number {
  const { castBonus, contrecoup } = entreeDe('domains', domaine, cat) ?? {};
  const ajout = contrecoup?.imparfaites?.foule;
  if (!castBonus || !ajout) return 0;
  const comptees = foulesComptees(lanceur, cat);
  const lignes = lignesDeFoule(s, lanceur, castBonus, ajout.radiusM, comptees.filter((f) => !f.brutAuxImparfaites), cat);
  const bruts = comptees.filter((f) => f.brutAuxImparfaites).reduce((n, f) => n + nombreCompte(f, lanceur, cat), 0);
  return ajout.mod * lignes.reduce((n, l) => n + l.unites, 0) + bruts;
}
