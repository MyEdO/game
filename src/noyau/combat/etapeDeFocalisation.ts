import type { Get, Set as SetFn } from '../flowTypes';
import type { RituelEnCours } from '../pendings/incantation';
import type { Combatant } from '../../engine/types';
import { entiteDAction } from '../combatLog';
import {
  castPenaltyLine,
  lignesDuTestDeMagie,
  canauxOuverts,
  niSansFocalisation,
  auDomaineDeFocalisation,
  focalisationTestee,
  focalisationValue,
  castingCharKey,
  duChaos,
} from '../../engine/magic';
import type { SpellLike } from '../../engine/magic';
import { domaineDuLancement } from '../../engine/grimoire';
import { dataLabel } from '../../data/schemas/dataLabel';
import { actorIn } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { TIME_COST } from '../../engine/timeCost';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { poserLaCourante } from '../cascade';
import { monoStep, idDansLaSequence } from '../rollSeam';
import { reserveDeFocalisation } from '../progresEtendu';
import type { BuiltCascadeStep } from '../stepBrand';
import type { SpellData } from './arme';
import { FOCALISATION_KIND, jetNaturelDeFocalisation, sortDeLaFocalisation } from './etapes';
import { assistantsLibres, domaineDe } from './incantation';

/** L'étape d'un Round de Test étendu de Focalisation de `spell` par `lanceur`, vers le NI du Sort sans sa réserve
 *  (`niSansFocalisation`) : sa valeur (`focalisationValue`), son contexte (`jetNaturelDeFocalisation`), et au DR les lignes de tout
 *  jet (`lignesDuTestDeMagie`), sous le Domaine où il le lance. Le lanceur jette, que seul
 *  soutient qui l'assiste (`assiste`) et a encore son Action. `undefined` quand
 *  la porte des jets la refuse (`monoStep`). Lue par `focaliserLeSort` après le verdict `refusDeFocalisation`, et par le tour
 *  de l'IA. Le Test d'un Rituel `rituel` vise son NI, ne s'annule pas, fait passer son Round (`TIME_COST.combatRound`) et
 *  rend la main à sa boucle. LDB 46 l.131-135, l.182-192 ; LDB 10 l.19 ; ADE3 71 l.11 ; CRB 024 l.58-63 ; VDM 10 l.129-141, VDM 13 l.13 */
export function etapeDeFocalisation(get: Get, lanceur: Combatant, sort: SpellData & Pick<SpellLike, 'canal'>, { id = idDansLaSequence(get, FOCALISATION_KIND), rituel }: { id?: string; rituel?: RituelEnCours } = {}): BuiltCascadeStep | undefined {
  const s = get();
  const cat = s.catalogue;
  const spell = auDomaineDeFocalisation(lanceur, sort, cat);
  const skill = garanti(focalisationTestee(lanceur, spell, cat), lanceur.id, 'Compétence Focalisation du lanceur');
  const { sea, env, mods, sources } = jetNaturelDeFocalisation(s, lanceur, spell, cat, true, rituel);
  const ni = garanti(niSansFocalisation(spell, lanceur, env, cat, rituel?.niMods), spell.id, 'NI du Sort focalisé');
  const ctx = { spell, sea, env };
  const contrecoups = castPenaltyLine(lanceur, 'focalisation', undefined, cat, skill.spec);
  return monoStep({
    id, kind: FOCALISATION_KIND, label: dataLabel(spell.label), difficulty: 'intermediaire',
    test: [{ test: { skill, characteristic: castingCharKey(lanceur, { skill }, cat) }, valeur: focalisationValue(lanceur, skill, cat) }],
    groupe: {
      membres: [lanceur], impose: lanceur, dansLaValeur: () => (contrecoups ? [contrecoups] : []),
      soutiens: (jeteur, sujet) => assistantsLibres(s, jeteur, sujet),
    },
    ligne: { ...(sources.length ? { sources: () => sources } : {}), surLaCible: mods, surLeDR: () => lignesDuTestDeMagie(lanceur, 'focalisation', 'toujours', ctx, cat) },
    stake: stakeRef('flux', 'focalisation-test', { values: { ni } }, cat),
    domaine: domaineDuLancement(lanceur, spell, cat), ...duChaos(spell, cat),
    extendedDrTarget: ni, extendedDrDone: reserveDeFocalisation(spell, lanceur, cat),
    meta: { sort: spell.id, ...domaineDe(spell), ...(sort.canal ? { canal: sort.canal } : {}), source: entiteDAction('focalisation'), ...(rituel ? { rituel, apresSuite: [{ verbe: 'avancerHorloge', minutes: TIME_COST.combatRound }, { verbe: 'poursuivreLeRituel', rituel, etape: 'tour' }] } : {}) },
    ...(rituel ? {} : { annulable: {} }),
  }, cat);
}

/** Le Domaine de l'étape courante de Focalisation devient `domaine`, ou son Vent, si `domaine` est un canal ouvert au Sort
 *  (`canauxOuverts`) : l'étape se refait avec lui, à son id. HEPG 35 l.29 ; EDOC 104 l.25 */
export function poserLeDomaineDeFocalisation(get: Get, set: SetFn, domaine: string): void {
  const pc = get().pendingCascade;
  const etape = pc?.participants[pc.cursor];
  const lanceur = etape?.kind === FOCALISATION_KIND ? actorIn(get(), etape.actorId ?? '') : undefined;
  if (!pc || !etape || !lanceur) return;
  const { canal: _canal, ...meta } = etape.meta ?? {};
  const choix = canauxOuverts(lanceur, { id: garanti(meta.sort, etape.id, 'Sort focalisé') }).includes(domaine) ? { canal: domaine } : { domaine };
  const refaite = etapeDeFocalisation(get, lanceur, sortDeLaFocalisation({ meta: { ...meta, ...choix } }, lanceur, get().catalogue), { id: etape.id, rituel: etape.meta?.rituel });
  if (refaite) poserLaCourante(get, set, refaite);
}
