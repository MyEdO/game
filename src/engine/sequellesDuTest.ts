/** CRB 038 l.218-246+254-302. La zone effectivement sollicitée et la phase de la
 * convalescence déterminent les malus. Aucun libellé de fiche ne décide du Test. */
import { cibleEnVue } from '../data/schemas/catalogue/libelles';
import type { SkillData } from '../data';
import type { CharKey, Combatant, LigneDeDR, LigneDeSource, Main, Trauma, Weapon } from './types';
import type { PairedSense } from './ops/contexte';
import { brasDeLaMain, mainDuBras } from './localisations';
import { drSousProthese, partieDuBrasInutilisable, prosthesisCancels } from './bras';
import { piedDuTest, sansEsquive } from './jambes';
import { sequellesAgissantes } from './suspension';
import { passivePartLine, passiveMods } from './trauma';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

const perte = (c: Combatant, atteinte: NonNullable<Trauma['atteinte']>): Trauma | undefined => sequellesAgissantes(c).find((t) => t.crb && t.atteinte === atteinte);

function sequelle(c: Combatant, atteinte: NonNullable<Trauma['atteinte']>): Trauma | undefined {
  return sequellesAgissantes(c).find((t) => t.crb && t.atteinte === atteinte && !prosthesisCancels(c, t, 'all'));
}

/** La fiche de la séquelle `t`, `undefined` hors catalogue. */
export const ficheDeSequelle = (t: Trauma) => t.traumaId ? { category: 'traumas', id: t.traumaId } : undefined;

function source(t: Trauma, sens: LigneDeSource['sens'] = 'desavantage'): LigneDeSource {
  return { label: t.label, famille: 'jet', ref: ficheDeSequelle(t), cause: 'traumas/' + t.uid + '/' + sens, sens };
}

const ligneDeDR = (t: Trauma, dr: number): LigneDeDR => ({ label: t.label, dr, famille: 'jet', ref: ficheDeSequelle(t) });

const siDouble = (t: Trauma | undefined): Trauma | undefined => ((t?.count ?? 0) >= 2 ? t : undefined);

/** CRB 038 l.268 ; CRB 098 l.18-20 */
const deuxYeuxPerdus = (c: Combatant): Trauma | undefined => siDouble(sequellesAgissantes(c).find((t) => t.crb && t.atteinte === 'yeux'));

/** Avantage contre une cible ayant perdu les deux yeux. */
export function cibleSansVue(c: Combatant): LigneDeSource[] {
  const yeux = deuxYeuxPerdus(c);
  return yeux ? [source(yeux, 'avantage')] : [];
}

/** Désavantage lié à la perte du sens sollicité par le Test. */
export function atteinteDuSens(c: Combatant, skill: SkillData | undefined, sense: PairedSense, cat: Catalogue): LigneDeSource[] {
  // Une surdité narrative n'est pas la perte des deux oreilles. CRB 038 l.264
  const perdu = sense === 'vue' ? deuxYeuxPerdus(c)
    : sense === 'odorat' ? perte(c, 'nez') : skill?.senses?.includes('ouie') ? siDouble(sequelle(c, 'oreilles')) : undefined;
  if (perdu) return [source(perdu)];
  const effet = passiveMods(c, cat).find(({ op }) => op.op === 'senseLoss' && op.entier && op.sense === sense);
  return effet ? [{ label: passivePartLine(effet, 0, cat).label, famille: 'jet', ref: cibleEnVue(effet.src), cause: `sens/${sense}`, sens: 'desavantage' }] : [];
}

function premierePhase(t: Trauma): boolean {
  return t.severity === 'majeur' && (t.recoveryDays ?? 0) > (t.recoveryTotal ?? 0) / 2;
}

type Prise = { weaponHand?: Main; deuxMains?: boolean };

/** Les attaques et parades donnent leur prise elles-mêmes, même quand les deux bras sont sollicités. */
function drDesBras(c: Combatant, prise: Prise, agilite: boolean): LigneDeDR[] {
  const lignes: LigneDeDR[] = [];
  if (!prise.weaponHand && !prise.deuxMains) return lignes;
  for (const t of sequellesAgissantes(c)) {
    if (!t.crb || !mainDuBras(t.location) || prosthesisCancels(c, t, 'all')) continue;
    if (!prise.deuxMains && prise.weaponHand && t.location !== brasDeLaMain(prise.weaponHand)) continue;
    let dr = 0;
    if (t.atteinte === 'doigts' && !t.ops?.some((o) => o.op === 'maxWeaponHands')) dr -= t.count ?? 1;
    if (t.kind === 'dechirure' && !premierePhase(t)) dr--;
    if (t.fractureMalRessoudee && agilite) dr -= t.fractureMalRessoudee === 'majeur' ? 2 : 1;
    if (dr) lignes.push(ligneDeDR(t, dr));
  }
  return lignes;
}

/** Modificateurs de DR des bras sollicités par la prise déclarée. */
export function drDePrise(c: Combatant, arme: Pick<Weapon, 'hand' | 'hands'>): LigneDeDR[] {
  return drDesBras(c, { weaponHand: arme.hand ?? 'main', deuxMains: arme.hands === 2 }, false);
}

/** Effet des séquelles sur le Test selon les facultés sollicitées. */
export function sequellesDuTest(c: Combatant, skill: SkillData | undefined, cle: CharKey | undefined, combat: boolean, cat: Catalogue) {
  const sources: LigneDeSource[] = [];
  const usage = skill?.sollicitation;
  const langue = usage === 'parole';
  const esquive = usage === 'appuisIndispensables';
  const echec = (langue && !!sequelle(c, 'parole')) || (esquive && sansEsquive(c));
  const prise: Prise = combat ? {} : usage === 'priseDouble' ? { deuxMains: true } : cle === 'dexterite' ? { weaponHand: 'main' } : {};
  const drs = drDesBras(c, prise, cle === 'agilite');
  const peser = (t: Trauma, dr: number) => drs.push(ligneDeDR(t, dr));
  const corps = cle === 'force' || cle === 'agilite';
  const tete = langue || skill?.senses?.includes('ouie') || cle === 'intelligence' || cle === 'force-mentale';
  for (const t of sequellesAgissantes(c)) {
    if (!t.crb) continue;
    if (t.kind === 'dechirure') {
      // La phase initiale vaut pour TOUS les Tests, même ceux d'arme. La suivante,
      // pour le seul membre atteint (bras déjà compté par la prise).
      if (premierePhase(t)) peser(t, -2);
      else if (t.location === 'corps' ? corps : t.location === 'tete' ? tete : !mainDuBras(t.location) && skill?.movement) peser(t, -1);
    }
    if (t.kind === 'fracture' && t.location === 'corps' && corps) sources.push(source(t));
    if (t.location === 'tete' && langue) {
      if (t.kind === 'fracture') peser(t, -3);
      if (t.fractureMalRessoudee) peser(t, t.fractureMalRessoudee === 'majeur' ? -2 : -1);
    }
  }
  if (esquive || cle === 'capacite-de-tir' || cle === 'capacite-de-combat') sources.push(...atteinteDuSens(c, skill, 'vue', cat));
  if (esquive || usage === 'appuis') {
    const membre = piedDuTest(c);
    if (membre) sources.push(source(membre));
  }
  if (prise.deuxMains && (partieDuBrasInutilisable(c, 'main') || partieDuBrasInutilisable(c, 'secondaire'))) {
    const bras = sequellesAgissantes(c).find((t) => t.crb && t.ops?.some((o) => o.op === 'maxWeaponHands') && !prosthesisCancels(c, t, 'deuxMains'));
    const dr = bras && drSousProthese(c, bras); // CRB 038 l.280 ; CRB 098 l.26
    if (bras && dr === undefined) sources.push(source(bras));
    else if (bras && dr) peser(bras, dr);
  }
  const nez = perte(c, 'nez');
  const cicatrice = sequelle(c, 'cicatrice');
  if (usage === 'menace' && nez) peser(nez, 2);
  else if (usage === 'menace' && cicatrice) peser(cicatrice, 1);
  if (usage === 'attrait' && nez && !prosthesisCancels(c, nez, 'all')) peser(nez, -2); // CRB 098 l.24
  return { sources, drs, echec, prise };
}
