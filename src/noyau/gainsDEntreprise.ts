/**
 * LES SUITES D'UN GAIN PAR UNE SOURCE D'ENTREPRISE (MyEdO/game#5481) : ce que l'Entreprise compte de ses Revenus, et ce que
 * ses niveaux donnent à qui les prend (`auGain`). ADE3 18 l.19 ; ADE3 19 l.19
 */
import { dataLabel } from '../data/schemas/dataLabel';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { etablissementDe } from '../engine/factions';
import { evalCondition } from '../engine/conditionsDuFlux';
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { conditionCtxDe } from './bourseFlow';
import { jouerDesOps } from './effets/ops';
import { apportsEffectifs, avecLEntreprise, ecrireLesEntreprises, entrepriseApresRevenus, entrepriseDuHeros, type IdDeSource } from './entreprises';
import type { Get, Set } from './flowTypes';

/** Joue sur le héros `h` les suites de ses Revenus par la Source `source` de son Entreprise : ses effets comptés en Revenus
 *  (`entrepriseApresRevenus`), puis la première des suites de chacun de ses niveaux (`auGain`) dont la condition est vraie de
 *  lui. Rend les entrées du journal qui le disent. ADE3 18 l.19 ; ADE3 19 l.19 */
export function jouerLesSuitesDuGain(get: Get, set: Set, h: Combatant, source: IdDeSource): EntreeDuJournal[] {
  const ref = garanti(entrepriseDuHeros(get(), h.id), h.id, 'Entreprise du héros');
  ecrireLesEntreprises(get, set, (es) => avecLEntreprise(es, ref, (e) => entrepriseApresRevenus(e, source)));
  const cat = get().catalogue;
  const { kind } = garanti(etablissementDe(get().worldMap, ref), cleDuNoeud(ref), 'établissement de l’Entreprise');
  const label = dataLabel(garanti(entreeDe('lieuxServices', kind.id, cat), kind.id, 'sorte de l’Entreprise').label);
  return apportsEffectifs(get(), ref).flatMap(({ apporte: { auGain = [] } }) => {
    const suite = auGain.find(({ when }) => evalCondition(when, { ...conditionCtxDe(get()), party: [h] }, cat));
    return suite ? jouerDesOps(get, set, h, suite.ops, { idNeuf: get().forgerUnId, auteurId: null, label, catalogue: cat }) : [];
  });
}
