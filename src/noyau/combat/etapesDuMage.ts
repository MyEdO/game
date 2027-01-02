/** Les étapes de cascade d'une dissipation et d'une focalisation. */
import { sortsActifs } from '../../engine/dispel';
import { cumulDeDissipation, reserveDeFocalisation } from '../progresEtendu';
import type { Get, Set as SetFn } from '../flowTypes';
import type { RituelEnCours } from '../pendings/incantation';
import type { JetDuGroupe } from '../pendings/test';
import type { Combatant } from '../../engine/types';
import { entiteDAction } from '../combatLog';
import { castPenaltyLines, canauxOuverts, focalisationValue, castingCharKey, duChaos } from '../../engine/canauxDeMagie';
import { soutenuPartners, lignesDuTestDeMagie, RESISTANCE_A_LA_MAGIE, peutDissiper, voieDuContreSort } from '../../engine/testDeMagie';
import { niSansFocalisation, auDomaineDeFocalisation, focalisationTestee } from '../../engine/magic';
import type { SpellLike } from '../../engine/canauxDeMagie';
import { domaineAssocie, domaineDuLancement } from '../../engine/grimoire';
import { assiste } from '../../engine/skills';
import { dataLabel } from '../../data/schemas/dataLabel';
import { actorIn, porteurParId, acteursEnJeu } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import type { DispellableSpell } from '../../engine/dispel';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { magieDuLieu } from '../magieDuLieu';
import { adjacentAuMeneur } from '../effets/environnement';
import { poserLaCourante } from '../jetDeLEtape';
import { monoStep, idDansLaSequence } from '../rollSeam';
import { composerLeJet, avecLaLigneDe, candidatsDeLEtape } from '../jetDeGroupe';
import type { BuiltCascadeStep } from '../stepBrand';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { SpellData } from './arme';
import {
  aUneActionADonner,
  DISSIPATION_KIND,
  FOCALISATION_KIND,
  jetNaturelDeFocalisation,
  sortDeLaFocalisation,
} from './etapes';
import { assistantsLibres, domaineDe, type VoieDeDissipation } from './incantation';
import { TIME_COST } from '../../engine/timeCost';

/** Ceux d'`aides` que le jet des `participants` admet, chacun après les précédents (`composerLeJet`). LDB 12 l.198 */
export const aidesAdmises = (participants: readonly string[], aides: readonly string[], composer: (ids: readonly string[]) => JetDuGroupe | { refus: RaisonDuRefus }): string[] =>
  aides.reduce<string[]>((admis, id) => ('refus' in composer([...participants, ...admis, id]) ? admis : [...admis, id]), []);

/** L'étape de la dissipation du Sort `cible` par `lanceur` : tentée par le lanceur et les lanceurs du même Domaine qui ne
 *  lui sont pas hostiles (`soutenuPartners`) et ont encore leur Action, chacun sur sa Caractéristique d'incantation, un
 *  aidant adjacent au jeteur en combat ; ou par la Résistance à la Magie du lanceur que rien ne borne (`resisteSansPortee`),
 *  au dé `impose` ; subie, celle d'un Sort que le lanceur porte (VDM 75 l.211) ; `seul` : le lanceur sans autre lanceur, `gratuite` sans dépenser d'Action. Qui assiste le jeteur (`assistantsLibres`) le soutient sans être lanceur, et le jet proposé le compte.
 *  LDB 46 l.161-165 ; VDM 10 l.182-184 ; LDB 12 l.187-200 ; ADE3 71 l.11 ; HEPG 42 l.151 ; DPG 34 l.219, l.361 */
export function etapeDeDissipation(get: Get, lanceur: Combatant, cible: Omit<DispellableSpell, 'carriers'>, seul?: { impose: number } | { gratuite: true }): BuiltCascadeStep | undefined {
  const s = get();
  const cat = s.catalogue;
  const battle = s.battle;
  const impose = seul && 'impose' in seul ? seul.impose : undefined;
  const gratuite = !!seul && 'gratuite' in seul;
  const partenaires = !seul ? soutenuPartners(lanceur, acteursEnJeu(s), cat).filter((c) => !battle || aUneActionADonner(battle, c)) : [];
  const membres = [lanceur, ...partenaires];
  const voie: VoieDeDissipation = impose === undefined ? (c) => voieDuContreSort(c, magieDuLieu(s, c), cat, true) : () => RESISTANCE_A_LA_MAGIE;
  const sort = entreeDe('spells', cible.spellId, cat);
  const domaine = sort && domaineAssocie(sort, cat);
  const montee = monoStep({
    id: idDansLaSequence(get, DISSIPATION_KIND), kind: DISSIPATION_KIND, label: dataLabel(cible.label), difficulty: 'intermediaire', contexte: 'dissipation', ...(domaine ? { domaine } : {}),
    stake: stakeRef('flux', 'dissipation-test', { values: { ni: cible.ni } }, cat),
    groupe: {
      membres,
      sansAidantPropose: true,
      soutiens: (jeteur, sujet) => [...membres, ...assistantsLibres(s, jeteur, sujet).filter((c) => !membres.some((m) => m.id === c.id))],
      eligible: (aidant, jeteur, sujet) => (assiste(jeteur, aidant, sujet) || (!!voie(aidant).skill && !!voie(jeteur).skill && soutenuPartners(jeteur, [aidant], cat).length > 0)) && (adjacentAuMeneur(s, jeteur, sujet, cat)?.(aidant) ?? true),
      tenter: (c) => peutDissiper(c, cat, true),
    },
    test: voie,
    ligne: { surLeDR: (jeteur) => lignesDuTestDeMagie(jeteur, 'dissipation', 'toujours', { env: magieDuLieu(s, jeteur), teste: voie(jeteur) }, cat) },
    extendedDrTarget: cible.ni, extendedDrDone: cumulDeDissipation({ spellId: cible.spellId, spellCasterId: cible.casterId }, [lanceur]),
    meta: { lanceur: lanceur.id, sort: cible.spellId, lanceurDuSort: cible.casterId, libelle: cible.label, source: entiteDAction('dissipation-sort'), ...(gratuite ? { sansAction: true } : {}),
      ...(sortsActifs([lanceur], [], cat).some((a) => a.spellId === cible.spellId && a.casterId === cible.casterId) ? { subi: true } : {}) },
    ...(gratuite ? {} : { annulable: {} }),
  }, cat);
  const etape = montee && impose !== undefined ? { ...montee, deImpose: impose } : montee;
  const candidats = gratuite ? null : candidatsDeLEtape(etape);
  const jeteur = membres.find((c) => c.id === etape?.actorId);
  if (!etape || !candidats || !jeteur) return etape;
  const composer = (ids: readonly string[]) => composerLeJet(candidats, ids, (id) => porteurParId(s, id));
  const jet = composer([jeteur.id, ...aidesAdmises([jeteur.id], assistantsLibres(s, jeteur, voie(jeteur)).map((c) => c.id), composer)]);
  return 'refus' in jet ? etape : avecLaLigneDe(etape, jet);
}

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
  const contrecoups = castPenaltyLines(lanceur, 'focalisation', undefined, cat, skill.spec);
  return monoStep({
    id, kind: FOCALISATION_KIND, label: dataLabel(spell.label), difficulty: 'intermediaire',
    test: [{ test: { skill, characteristic: castingCharKey(lanceur, { skill }, cat) }, valeur: focalisationValue(lanceur, skill, cat) }],
    groupe: {
      membres: [lanceur], impose: lanceur, dansLaValeur: () => contrecoups,
      soutiens: (jeteur, sujet) => assistantsLibres(s, jeteur, sujet),
    },
    ligne: { ...(sources.length ? { sources: () => sources } : {}), surLaCible: mods, surLeDR: () => lignesDuTestDeMagie(lanceur, 'focalisation', 'toujours', ctx, cat) },
    stake: stakeRef('flux', 'focalisation-test', { values: { ni } }, cat),
    domaine: domaineDuLancement(lanceur, spell, cat), ...duChaos(spell, cat),
    extendedDrTarget: ni, extendedDrDone: reserveDeFocalisation(spell, lanceur, cat),
    meta: { sort: spell.id, contrecoupJoue: true, ...domaineDe(spell), ...(sort.canal ? { canal: sort.canal } : {}), source: entiteDAction('focalisation'), ...(rituel ? { rituel, apresSuite: [{ verbe: 'avancerHorloge', minutes: TIME_COST.combatRound }, { verbe: 'poursuivreLeRituel', rituel, etape: 'tour' }] } : {}) },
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
  const choix = canauxOuverts(lanceur, { id: garanti(meta.sort, etape.id, 'Sort focalisé') }, get().catalogue).includes(domaine) ? { canal: domaine } : { domaine };
  const refaite = etapeDeFocalisation(get, lanceur, sortDeLaFocalisation({ meta: { ...meta, ...choix } }, lanceur, get().catalogue), { id: etape.id, rituel: etape.meta?.rituel });
  if (refaite) poserLaCourante(get, set, refaite);
}
