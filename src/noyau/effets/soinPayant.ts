import { regle } from '../../data/schemas/catalogue/catalogue';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { accueilDuGroupe, refusDesEvites } from '../accueil';
import type { Combatant } from '../../engine/types';
import { catalogueDu } from '../../engine/catalogueDu';
import { bonus, effectiveChar } from '../../engine/characteristics';
import { ficheDuPnjDeScene } from '../monde/sceneNpc';
import { peutTenter, possesses, testValue, refusNePeutTenter } from '../../engine/skills';
import { HEAL_SKILL, SOIN_AUX_ANIMAUX } from '../../engine/healing';
import { pratiqueLActe, refusDeLActeALInfirmerie } from '../acteDeSoin';
import type { MedicNpc } from '../acteDeSoin';
import { prixHorsChoix } from '../bourseFlow';
import { nomDe } from '../../engine/nom';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { estBeni } from './refus';

/** Le héros qui fait la Petite Prière `e`, ou la raison qu'elle ne se fasse pas : option éteinte, personne pour prier,
 *  ou un Béni, qui prie normalement (`dite` : seul refus que l'effet dit au journal). LDB 25 l.20-22 ; PUR. */
export function priantDeLaPetitePriere(s: Pick<Jeu, 'party'> & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'petitePriere' }>): { priant: Combatant } | { refus: RaisonDuRefus; dite?: true } {
  const cat = catalogueDu(s);
  if (!regle('priere-petites', cat)) return { refus: { motif: 'regleEteinte', regle: { id: 'priere-petites' } } };
  const priant = e.heroId ? s.party.find((h) => h.id === e.heroId && !h.dead) : s.party.find((h) => !h.dead && !estBeni(h, cat));
  if (!priant) return { refus: { motif: 'sansPriant' } };
  return estBeni(priant, cat) ? { refus: { motif: 'priantBeni', qui: nomDe(priant) }, dite: true } : { priant };
}

/** Le soigneur de l'effet `medicalAid` : sa fiche, sa Guérison, son Bonus d'Intelligence, les actes qu'il pratique
 *  (`pratiqueLActe`), leur tarif résolu (`prixHorsChoix`) et qui les paie, ou la raison qu'il ne soigne pas, tous les membres évités compris (`refusDesEvites`, VDM 78 l.117). LDB 09 l.30 ;
 *  LDB 10 l.182 ; LDB 75 ; PUR. */
export function soigneurDuSoinPayant(s: Jeu & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'medicalAid' }>): MedicNpc | { refus: RaisonDuRefus } {
  const npc = ficheDuPnjDeScene(s, e.entityId.id, accueilDuGroupe(s));
  if (!npc) return { refus: { motif: 'medecinAbsent', id: e.entityId.id || '(aucun)' } };
  const cat = catalogueDu(s);
  const evites = refusDesEvites(s.party, nomDe(npc), cat);
  if (evites) return { refus: evites };
  if (!peutTenter(npc, {}, cat)) return { refus: refusNePeutTenter(npc, { skill: { id: HEAL_SKILL } }) };
  if (!possesses(npc, { id: HEAL_SKILL }, cat)) return { refus: { motif: 'sansCompetenceDeSoin', qui: nomDe(npc) } };
  const acts = (e.acts ?? []).filter((a) => pratiqueLActe(npc, a.act, cat))
    .map(({ act, montant }) => ({ act, ...(montant ? { montant: prixHorsChoix(s, { montant, payeur: e.portee ?? 'groupe' }).montant } : {}) }));
  if (!acts.length) return { refus: { motif: 'sansActeDeSoin', qui: nomDe(npc) } };
  return {
    id: e.entityId.id,
    label: nomDe(npc),
    skill: { id: HEAL_SKILL, value: testValue(npc, { skill: { id: HEAL_SKILL } }, undefined, cat) },
    ...(possesses(npc, { id: SOIN_AUX_ANIMAUX }, cat)
      ? { soinAnimal: testValue(npc, { skill: { id: SOIN_AUX_ANIMAUX } }, undefined, cat) } : {}),
    intBonus: bonus(effectiveChar(npc, 'intelligence', cat)),
    acts,
    ...(e.portee ? { portee: e.portee } : {}),
  };
}

/** Chaque acte du soin payant `e` sur le membre `patientId`, son tarif et son refus à l'infirmerie
 *  (`refusDeLActeALInfirmerie`), sans l'ouvrir ; sinon la raison que le soigneur ne soigne pas. PUR. */
export function actesDuSoinPayant(s: Jeu & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'medicalAid' }>, patientId: string): (MedicNpc['acts'][number] & { refus: RaisonDuRefus | null })[] | { refus: RaisonDuRefus } {
  const npc = soigneurDuSoinPayant(s, e);
  if ('refus' in npc) return { refus: npc.refus };
  const infirmerie = { ...s, medic: { npc, patientId } };
  return npc.acts.map((a) => ({ ...a, refus: refusDeLActeALInfirmerie(infirmerie, a.act) }));
}
