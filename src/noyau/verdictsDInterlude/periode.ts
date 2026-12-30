import { positionDuGroupe } from '../compagnies';
import { villeDuLieu } from '../worldMap';
import { demasqueLeFaux } from '../../engine/fauxEtMorts';
import { catalogueDu } from '../../engine/catalogueDu';
import { lierLesTirages } from '../../engine/marcheDuFlux';
import { valeurAuxDes } from '../../engine/formule';
import { totalDuDe } from '../../engine/dice';
import type { Prix } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { estUneRecoltePerdue, recolteDuLieu, recoltePerdue } from '../etatsPosesDesLieux';
import type { ModificateurDIntermede } from '../opsDIntermede';
import { modificateursDesAvantages } from '../entreprises';
import { memeVille } from '../../engine/factions';
import type { ModLine } from '../../engine/combat';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { TestDOption } from '../../data/schemas/defs/regles/activities';
import type { Combatant, LigneDeDR } from '../../engine/types';
import { sommeDesModificateursDR } from '../../engine/types';
import { actorStatus } from '../../engine/social';
import { toBrass } from '../../engine/money';
import { activityById, statusIncomeMax, sansMalusDeClasse, subitLeMalusDeClasse } from '../../engine/activities';
import type { ActivityDef } from '../../engine/equipageDEtape';
import type { GenreDeDepot } from '../../engine/apprentissage';
import type { Jeu } from '../etat';
import { refusDuPrix, resoudreLePrix } from '../bourseFlow';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { EtatDInterlude } from './etat';
import { herosDe } from './etat';
import { modificateursDuGenre, viseLaClasse, libelleDuModificateur, rangeeDuModificateur } from './tirage';
import { tarifDeLEvasion } from './accueil';
import type { ChoixDuFlow } from './cibles';

/** Les modificateurs de la période et des avantages de son Entreprise (`modificateursDesAvantages`) sur l'Activité `activiteId` du héros pour sa Classe, celui qui n'ôte que le malus de
 *  Classe seulement où il le subit. CRB 046 l.13, l.29 ; LDB 22 l.16, l.99, l.111, l.135 ; DSLF 060 l.35-39 ; ADE3 19 l.19 */
export function modificateursDeLActivite(s: EtatDInterlude, heroId: string, activiteId: string): Extract<ModificateurDIntermede, { op: 'modificateurDActivite' }>[] {
  const h = herosDe(s, heroId);
  const def = activityById(activiteId, catalogueDu(s));
  return h && def ? [...modificateursDuGenre(s, heroId, 'modificateurDActivite'), ...modificateursDesAvantages(s, heroId)].filter((m) => (!m.activites || m.activites.some((a) => a === activiteId))
    && viseLaClasse(m, h, catalogueDu(s)) && (!m.sansMalusDeClasse || subitLeMalusDeClasse(def, h, catalogueDu(s)))) : [];
}

/** L'Activité `def` telle que la période la laisse au héros `heroId` : sans son malus de Classe quand un modificateur l'en
 *  dispense (`sansMalusDeClasse`), et ses Tests à la Difficulté de sa geôle (`tarifDeLEvasion`). DSLF 060 l.37 ; DSLF 095 l.9-13 */
export const activiteALaPeriode = (s: EtatDInterlude, heroId: string, def: ActivityDef): ActivityDef => {
  const { difficulty } = tarifDeLEvasion(s, heroId, def) ?? {};
  const ici: ActivityDef = def.flow || !difficulty ? def : { ...def, tests: def.tests?.map((o: TestDOption): TestDOption => ({ ...o, difficulty })) };
  return modificateursDeLActivite(s, heroId, def.id).some((m) => m.sansMalusDeClasse) ? sansMalusDeClasse(ici) : ici;
};

/** Les DR nommés de la période sur les Tests de l'Activité `activiteId` du héros. */
const drDeLaPeriode = (s: EtatDInterlude, heroId: string, activiteId: string): LigneDeDR[] =>
  modificateursDeLActivite(s, heroId, activiteId).filter((m) => m.dr !== undefined)
    .map((m): LigneDeDR => ({ label: libelleDuModificateur(m), dr: m.dr ?? 0, famille: 'circonstance', ref: rangeeDuModificateur(m, catalogueDu(s)) }));

/** Ce que la période pose sur la ligne d'un Test de l'Activité `activiteId` du héros. */
export const ligneDeLaPeriode = (s: EtatDInterlude, heroId: string, activiteId: string): { surLaCible: ModLine[]; surLeDR: LigneDeDR[] } =>
  ({ surLaCible: modsDeLaPeriode(s, heroId, activiteId), surLeDR: drDeLaPeriode(s, heroId, activiteId) });

/** Les modificateurs nommés de la période sur les Tests de l'Activité `activiteId` du héros. */
export const modsDeLaPeriode = (s: EtatDInterlude, heroId: string, activiteId: string): ModLine[] =>
  modificateursDeLActivite(s, heroId, activiteId).filter((m) => m.mod !== undefined)
    .map((m): ModLine => ({ label: libelleDuModificateur(m), value: m.mod ?? 0, famille: 'circonstance', ref: rangeeDuModificateur(m, catalogueDu(s)) }));

/** Ce que la période fait des Tests du Flow de l'Activité `activiteId` du héros (`ChoixDuFlow.periode`) : ses
 *  modificateurs nommés et ses DR. */
export const periodeDuFlow = (s: EtatDInterlude, heroId: string, activiteId: string): NonNullable<ChoixDuFlow['periode']> => ({
  mods: modsDeLaPeriode(s, heroId, activiteId).map(({ label, value }) => ({ label, mod: value })),
  dr: sommeDesModificateursDR(drDeLaPeriode(s, heroId, activiteId)),
});

/** Le coût de la Réputation `activiteId` pour `h` : « le maximum de vos revenus standards », en sous de cuivre, ajusté du
 *  pourcentage de la période (`pctDuCout`) et arrondi à l'inférieur. LDB 23 l.226-232 ; CRB 048 l.188 ; MyEdO/game#7489 */
export function coutDeReputation(s: EtatDInterlude, h: Combatant, activiteId: string): number {
  const { tier, standing } = actorStatus(h, catalogueDu(s));
  const pct = modificateursDeLActivite(s, h.id, activiteId).reduce((n, m) => n + (m.pctDuCout ?? 0), 0);
  return Math.max(0, Math.floor((toBrass(statusIncomeMax(tier, standing)) * (100 + pct)) / 100));
}

/** Refus du prix du tuteur `prix` que paie `h`, jugé avant son tirage à son plus bas, chaque dé à son minimum. */
export function refusDuTuteurAuPlusBas(s: EtatDInterlude, h: Combatant, prix: Prix): RaisonDuRefus | null {
  const auPlusBas = lierLesTirages(prix, (de) => Math.round(valeurAuxDes(de, h, (spec) => totalDuDe(spec, spec.n), catalogueDu(s))));
  return refusDuPrix(s, resoudreLePrix(s, auPlusBas, h.id));
}

/** La période laisse-t-elle `h` faire un dépôt de ce genre `kind`, pour sa Classe ? CRB 046 l.81 ; LDB 22 l.32 */
export const depotPermis = (s: EtatDInterlude, h: Combatant, kind: GenreDeDepot): boolean =>
  modificateursDuGenre(s, h.id, 'depotsRestreints').every((m) => !viseLaClasse(m, h, catalogueDu(s)) || m.genres.includes(kind));

/** Les lieux qui interdisent ses Revenus à `h` (`Combatant.revenusInterditsAux`) dans la ville où se tient le groupe
 *  (`memeVille`). Salzenmund 71 l.96 */
export function interditsIci(s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe' | 'worldMap'>, h: Combatant): IdDeLieu[] {
  const ici = positionDuGroupe(s)?.lieu;
  return ici === undefined ? [] : (h.revenusInterditsAux ?? []).filter((x) => memeVille({ villeDuLieu: (l) => villeDuLieu(s.worldMap, l) }, x, ici));
}

/** Ce qui interdit les Revenus au héros `heroId` dans la période ; au lieu où se tient le groupe, quand sa terre dit la récolte
 *  (`recolteDuLieu`), c'est elle qui compte. LDB 22 l.64 ; RM 48 l.67 ; LDB 49 l.20 ; ADE3 64 l.21 */
export function revenusInterditsAuLieu(s: EtatDInterlude, heroId: string): Extract<ModificateurDIntermede, { op: 'revenusInterdits' }>[] {
  const interdits = modificateursDuGenre(s, heroId, 'revenusInterdits');
  const ici = positionDuGroupe(s)?.lieu;
  const recolte = ici && recolteDuLieu(s, ici);
  if (!recolte || !s.interlude) return interdits;
  const cat = catalogueDu(s);
  const perdue = recoltePerdue(cat);
  return [...interdits.filter((m) => !m.source || !estUneRecoltePerdue(m.source, cat)), ...(recolte === 'perdue' ? perdue.ops.flatMap((o) => (o.op === 'revenusInterdits' ? [{ ...o, source: perdue.id }] : [])) : [])];
}

/** Les modificateurs de la période sur les sommes déposées en banque, et leur pourcentage cumulé, hors la
 *  fausse monnaie que `heroId` reconnaît (`demasqueLeFaux`). LDB 22 l.40 ; DPG 34 l.189 */
export function depotsDeLaPeriode(s: EtatDInterlude, heroId: string): { effets: Extract<ModificateurDIntermede, { op: 'depotsDIntermede' }>[]; pct: number } {
  const h = herosDe(s, heroId);
  const effets = modificateursDuGenre(s, heroId, 'depotsDIntermede').filter((m) => !(m.fausseMonnaie && h && demasqueLeFaux(h, catalogueDu(s))));
  return { effets, pct: effets.reduce((n, e) => n + e.pct, 0) };
}
