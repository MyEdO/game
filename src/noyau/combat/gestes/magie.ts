/** Les gestes de magie, et le refus d'une incantation. */
import { type Catalogue, type EntreeDuDataset, entreeDe } from '../../../data/schemas/catalogue/catalogue';
import type { Jeu } from '../../etat';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from '../../machinerieDuNoyau';
import type { Combatant } from '../../../engine/types';
import type { EntreeDuJournal } from '../../../engine/journal';
import type { RaisonDuRefus } from '../../../engine/raisonsDuRefus';
import { catalogueDu } from '../../../engine/catalogueDu';
import { refusDuTourDe, refuseParSonEntree } from './porte';
import { nomDe } from '../../../engine/nom';
import { refusActionDepensee, refusDeMagieDuTour, refusHorsDEtatDAgir } from '../../refusDuTour';
import { castSpell, castZoneSpell, refusDIncanter, refusDeLaCibleNommee, refusDuLancer, sortsDissipables } from '../incantation';
import { refusDuSupport } from '../supportDuSort';
import { etapeDeFocalisation } from '../etapesDuMage';
import { attaqueSaCible, knowsCastingSkill, reserveAEvacuer } from '../../../engine/magic';
import { castBlockedBy, castInfoIsPrayer, incantationArcane } from '../../../engine/canauxDeMagie';
import { peutDissiper } from '../../../engine/testDeMagie';
import { ouvrirLeRituel, refusDuRituel } from '../../rituelFlow';
import { portesDuMobile } from '../../marcheDuGroupe';
import { idDeLaStructure } from '../../../engine/structures';
import { porteEnJeu } from '../../monde/scene';
import { batimentDeLArete } from '../../batimentDeplace';
import { aPorteeDe } from '../../monde/exploreNav';
import { actorIn, betesHorsRencontre } from '../../monde/combatants';
import { decorVise } from '../../monde/decorVise';
import { pnjsAReveler } from '../../revelation';
import { etapesQuiAttendent } from '../../determinationDuJet';
import type { GesteFermable } from '../../actionsDuNoyau';
import { sortDeDomaineAccessibleParTrait, sortsDisponibles, sortsOublies } from '../../../engine/sortsDuPnj';
import { aUnNi, canCastFromGrimoire, refusDeLireAuGrimoire } from '../../../engine/grimoire';
import type { Get, Set } from '../../flowTypes';
import { refuserGeste, refuserGesteDuSiege } from '../../refusVisible';
import type { GesteRetenu } from '../../pendings/cloture';
import { EVT, bus } from '../../bus';
import { hebergerLePnjGarde } from '../../combatPlacement';
import { refusDeFocalisation } from '../../refusDeFocalisation';
import { magieDuLieu } from '../../magieDuLieu';
import { ouvrirLEtape } from '../../rollSeam';
import { t } from '../../../i18n';
import { refuseSi } from '../../verrousDeFiche';
import { garanti } from '../../../lib/garanti';
import { finishPlayerAction } from '../finDeCombat';
import { dataLabel } from '../../../data/schemas/dataLabel';
import { ouvertureDeLaDissipation } from '../contreSort';
import type { IdDObjet, IdDeCibleDeSort, IdDeCombattant, IdDeSort } from '../../designations';
import type { GestesDe } from '../../classesDesActions';

type SpellData = EntreeDuDataset<'spells'>;

/** Refus d'incanter `spell` de `lanceur`, lu sur l'objet `supportUid` s'il en désigne un. En combat : le tour (`refusDuTourDe`),
 *  l'Action dépensée, la magie close ce Tour (`refusDeMagieDuTour`), un Rituel, qui ne se joue en combat que lu sur un écrit (`refusDuRituel`), le sort indisponible (`refusDuSortIndisponible`), ce qui
 *  empêche le lanceur de l'incanter (`refusDIncanter`), l'objet ou les mains qui l'empêchent de le lire (`refusDuSupport`) ; la cible s'y désigne au clic. Hors combat : l'étape qui l'attend
 *  (`refusDuLanceurOccupe`), un Projectile magique, un Rituel (`refusDuRituel`), le sort indisponible, le lanceur hors d'état
 *  d'agir (`refusHorsDEtatDAgir`), la cible `cibleId` qui n'est pas de celles de `cibleHorsCombat`, puis `refusDuLancer`. Verdict UNIQUE d'`incanterLeSort`
 *  et de son offre (`gesteDIncantation`). LDB 46 */
function refusDIncantation(s: Jeu & Partial<CatalogueDeLaPartie>, lanceur: Combatant, spell: SpellData, cibleId: string | undefined, supportUid?: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const deMemoire = supportUid === undefined ? refusDuSortIndisponible(lanceur, spell, cat) : null;
  if (s.battle) {
    return refusDuTourDe(s, lanceur.id, { motif: 'horsDuTour', qui: nomDe(lanceur) }) ?? refusActionDepensee(s.battle)
      ?? refusDeMagieDuTour(s.battle, spell) ?? (spell.isRitual ? refusDuRituel(s, lanceur, spell, cibleId, undefined, supportUid) : deMemoire ?? refusDIncanter(s, lanceur, spell, supportUid) ?? refusDuSupport(s, lanceur, spell, supportUid));
  }
  const occupe = refusDuLanceurOccupe(s, lanceur);
  if (occupe) return occupe;
  if (attaqueSaCible(spell) && !lanceur.items?.some((i) => i.uid === supportUid && i.ebauche)) return { motif: 'projectileSansCible', sort: { id: spell.id } };
  if (spell.isRitual) return refusDuRituel(s, lanceur, spell, cibleId, undefined, supportUid);
  if (deMemoire) return deMemoire;
  const horsDEtat = refusHorsDEtatDAgir(lanceur, cat);
  if (horsDEtat) return horsDEtat;
  const cible = cibleHorsCombat(s, lanceur, spell, cibleId);
  return cible ? refusDuLancer(s, lanceur, cible, spell, supportUid) : { motif: 'cibleAbsente', id: cibleId! };
}

/** Les ids de décor que `quoi` fait viser hors combat : les objets de la scène, ou les contenants que le groupe atteint pour une cible
 *  `porte` seule ; les bâtiments, chacun par une de ses portes ; puis les portes qu'il touche (`portesDuMobile`), les verrouillées d'abord. LDB 47 l.107, l.265 */
function decorsAPortee(s: Jeu & Partial<CatalogueDeLaPartie>, quoi: readonly string[]): string[] {
  const portes = quoi.includes('porte') ? portesDuMobile(s).flatMap((p) => ('volets' in p ? [] : [p])).map((p) => ({ id: 'edge' in p ? idDeLaStructure({ ...p.edge, z: p.z }) : p.id, tenue: !!p.verrous })) : [];
  const batis = quoi.includes('batiment') ? (s.scene?.architecture ?? []).flatMap((b) => s.scene!.walls?.find((w) => porteEnJeu(s.scene!, w) && batimentDeLArete(s.scene!, w) === b.id) ?? []).map((w) => ({ id: idDeLaStructure(w) })) : [];
  const decors = (s.scene?.entities ?? []).filter((e) => quoi.includes('objet') || (quoi.includes('porte') && aPorteeDe(s.scene, s.partyPos, e, catalogueDu(s))));
  return [...decors, ...batis, ...portes.filter((p) => p.tenue), ...portes.filter((p) => !p.tenue)].map((x) => x.id);
}

/** La cible hors combat de `spell` : le héros `cibleId` ou le lanceur, lui par défaut ; pour un Sort qui vise une bête du lanceur,
 *  celle qui est auprès du groupe (`betesHorsRencontre`) d'id `cibleId`, la première admise par défaut ; pour un Sort qui vise un navire, la coque du trajet (`refusDeLaCibleNommee`).
 *  Un Sort qui révèle une personne vise aussi un PNJ de la scène (`pnjsAReveler`). VDM 11 l.73 ; MDG 50 l.33 */
function cibleHorsCombat(s: Jeu & Partial<CatalogueDeLaPartie>, lanceur: Combatant, spell: SpellData, cibleId: string | undefined): Combatant | undefined {
  const nommees = spell.target?.kind === 'bete' ? betesHorsRencontre(s) : spell.target?.kind === 'navire' && s.travelPlan?.vehicle ? [s.travelPlan.vehicle]
    : spell.target?.kind === 'decor' ? decorsAPortee(s, spell.target.quoi).flatMap((id) => decorVise(s.scene, id, catalogueDu(s)) ?? []) : [];
  const admises = nommees.filter((c) => !refusDeLaCibleNommee(s, lanceur, spell, c));
  return cibleId === undefined ? admises[0] ?? lanceur : [...admises, ...s.party, lanceur, ...pnjsAReveler(s, spell)].find((c) => c.id === cibleId);
}

/** Refus de tout geste de magie hors combat (incanter, focaliser, évacuer) du lanceur `lanceur` tant qu'une étape à venir,
 *  au slot ou parquée, l'attend, de quelque flux qu'elle soit. La boucle de son Rituel en dépend. VDM 10 l.129-141 */
function refusDuLanceurOccupe(s: Jeu, lanceur: Combatant): RaisonDuRefus | null {
  return etapesQuiAttendent(s, lanceur).length ? { motif: 'mainTenue' } : null;
}

/** L'offre d'incanter le sort `spellId` de `lanceurId` sur `cibleId` (`incanterLeSort`), `null` sans le lanceur ou sans
 *  le sort, lu sur l'objet `supportUid` s'il en désigne un : son refus, `refusDIncantation`. PUR. */
export function gesteDIncantation(s: Jeu & Partial<CatalogueDeLaPartie>, lanceurId: string, spellId: string, cibleId?: string, supportUid?: string): GesteFermable | null {
  const lanceur = actorIn(s, lanceurId);
  const spell = entreeDe('spells', spellId, catalogueDu(s));
  if (!lanceur || !spell) return null;
  return { geste: { verbe: 'incanterLeSort', args: [lanceurId, spellId, ...(supportUid !== undefined ? [cibleId ?? lanceurId, supportUid] : cibleId === undefined ? [] : [cibleId])] }, refus: refusDIncantation(s, lanceur, spell, cibleId, supportUid) };
}

/** Refus d'un Sort sans NI chiffré, connu ou lu, puis d'un Sort d'Arcane ou de Domaine que `lanceur` n'a pas
 *  (`sortsDisponibles`) et ne lit pas à son grimoire (`canCastFromGrimoire`). LDB 46 l.20 ; LDB 47 l.21 ; VDM 12 l.207 */
function refusDuSortIndisponible(lanceur: Combatant, sort: SpellData, cat: Catalogue): RaisonDuRefus | null {
  if (!castInfoIsPrayer(sort) && !aUnNi(sort, cat)) return { motif: 'rituelNoFormula', sort: { id: sort.id } };
  if (sortsOublies(lanceur).has(sort.id)) return { motif: 'sortOublie', qui: nomDe(lanceur), sort: { id: sort.id } };
  if (sortsDisponibles(lanceur, cat).includes(sort.id) || canCastFromGrimoire(lanceur, sort, cat)) return null;
  return sort.famille === 'arcane' || sortDeDomaineAccessibleParTrait(sort, cat) ? { motif: 'grimoireRefuse', qui: nomDe(lanceur), sort: { id: sort.id } } : null;
}

/** `sort` ne peut-il viser que son lanceur ? LDB 47 l.15, l.27 */
const neViseQueSonLanceur = (sort: SpellData): boolean => sort.target?.kind === 'self' || (sort.range?.kind === 'self' && sort.target?.kind !== 'navire');
/** Les actions que `gestesDeMagie` joue. */
export interface GestesDeMagie {
  /** Élit (ou oublie, `null`) le porteur `porteurId` du Sort à dissiper (`dispelCarrierId`). */
  designerLeSupport: (porteurId: IdDeCombattant | null) => void;
  /** Incante le sort `spellId` de `lanceurId` (LDB 46) : en combat, il arme le mode d'incantation, la cible se
   *  désignant au clic ; hors combat, sur `cibleDuSortId` (le lanceur par défaut), un sort non offensif, ou un
   *  Rituel, qui peut viser une bête du lanceur (ADE3 70 l.15). Un sort qu'il n'a pas mémorisé se lit au grimoire qu'il
   *  porte (LDB 47 l.21) ; `supportUid` : le parchemin du lanceur où il le lit (ADE II 21 l.418). */
  incanterLeSort: (lanceurId: IdDeCombattant, spellId: IdDeSort, cibleDuSortId?: IdDeCibleDeSort, supportUid?: IdDObjet) => void;
  /** Arme en combat, pour l'actif `lanceurId`, l'incantation du Sort `spellId` en Action gratuite, contre 1 Momentum
   *  (`refusDIncantationLibre`) ; la cible se désigne au clic. CRB 021 l.728 */
  incanterEnActionGratuite: (lanceurId: IdDeCombattant, spellId: IdDeSort) => void;
  /** Focalise le sort d'Arcane ou de Domaine `spellId` de `lanceurId` : ouvre la modale du Test étendu (LDB 46). */
  focaliserLeSort: (lanceurId: IdDeCombattant, spellId: IdDeSort) => void;
  /** Évacue la réserve de Focalisation de `lanceurId`, pour son Action, sans Test ni Incantation Imparfaite (VDM 10 l.141). */
  quitterLaFocalisation: (lanceurId: IdDeCombattant) => void;
  /** Dissipe le Sort permanent `spellId` que porte `porteurId`, pour l'Action de `lanceurId` (LDB 46 l.161-165). */
  dissiperLeSort: (lanceurId: IdDeCombattant, spellId: IdDeSort, porteurId: IdDeCombattant) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  designerLeSupport: { classe: 'local' },
  incanterLeSort: { classe: 'invité', qui: 'arg0' },
  incanterEnActionGratuite: { classe: 'invité', qui: 'arg0' },
  focaliserLeSort: { classe: 'invité', qui: 'arg0' },
  quitterLaFocalisation: { classe: 'invité', qui: 'arg0' },
  dissiperLeSort: { classe: 'invité', qui: 'arg0' },
} as const satisfies GestesDe<GestesDeMagie>;

/** Les gestes de magie : incantation, focalisation, support, dissipation. */
export function gestesDeMagie(get: Get, set: Set) {
  return {
    /** Incante le sort `spellId` de `lanceurId` (LDB 46). En combat, la cible se désigne au clic : le sort ARME le mode
     *  d'incantation de l'actif ; un sort de ZONE (flux « jet puis pose », LDB 47 l.15) et un sort qui ne vise que son lanceur
     *  (Portée ou Cible « Vous », LDB 47 l.15) ouvrent leur fenêtre DIRECTEMENT.
     *  Hors combat, le lanceur du groupe cible `cibleId` (lui-même par défaut), un sort NON offensif : les Projectiles
     *  magiques exigent une cible ennemie ; un Rituel vise la cible qu'il déclare (`cibleDuRituel`). */
    incanterLeSort: (lanceurId: string, spellId: string, cibleId?: string, supportUid?: string) => {
      const s = get();
      const battle = s.battle;
      const lanceur = actorIn(s, lanceurId);
      const spell = entreeDe('spells', spellId, get().catalogue);
      if (!lanceur || !spell) return;
      const refus = refusDIncantation(s, lanceur, spell, cibleId, supportUid);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const geste = (viseeId: string): GesteRetenu => ({ verbe: 'incanterLeSort', args: [lanceurId, spellId, viseeId, ...(supportUid === undefined ? [] : [supportUid])] });
      if (spell.isRitual) return void ouvrirLeRituel(get, set, lanceur, spell, { cibleId, supportUid });
      if (battle) {
        set({ battle: { ...battle, action: 'incantation', selectedSpellId: spellId, selectedSupportUid: supportUid, sortLibre: undefined, reachable: new Map() } });
        if (!castZoneSpell(get, set, lanceur, spellId, geste(lanceurId), supportUid) && neViseQueSonLanceur(spell)) castSpell(get, set, lanceur, lanceur, spellId, geste(lanceurId), supportUid);
        bus.emit(EVT.SCENE_DIRTY);
        return;
      }
      const visee = cibleHorsCombat(s, lanceur, spell, cibleId)!;
      const cible = pnjsAReveler(s, spell).some((c) => c.id === visee.id) ? hebergerLePnjGarde(get, set, s.scene?.id, visee) : visee;
      castSpell(get, set, lanceur, cible, spellId, geste(cible.id), supportUid);
    },
    /** Focalise le sort d'Arcane ou de Domaine `spellId` de `lanceurId` (Test étendu de Focalisation, LDB 46) : OUVRE
     *  son étape (`etapeDeFocalisation`). En combat, l'actif à sa barre, au verdict de l'entrée `focalisation` ; hors combat,
     *  un lanceur du groupe, aux verdicts `refusHorsDEtatDAgir`, `refusDeFocalisation` et `refusDeLireAuGrimoire`, un Rituel s'y ouvrant entier
     *  (`ouvrirLeRituel`) ; puis, partout, `refusDuSortIndisponible`. */
    // CRB 021 l.728
    incanterEnActionGratuite: (lanceurId: string, spellId: string) => {
      const s = get();
      const battle = s.battle;
      const lanceur = actorIn(s, lanceurId);
      const spell = entreeDe('spells', spellId, s.catalogue);
      if (!battle || !lanceur || !spell) return;
      const refus = refusDuTourDe(s, lanceur.id, { motif: 'horsDuTour', qui: nomDe(lanceur) });
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      if (refuseParSonEntree(get, set, 'incantation-gratuite', lanceur, battle, { spellId })) return;
      const indisponible = refusDuSortIndisponible(lanceur, spell, s.catalogue);
      if (indisponible) return void refuserGesteDuSiege(get, set, indisponible);
      set({ battle: { ...battle, action: 'incantation', selectedSpellId: spellId, selectedSupportUid: undefined, sortLibre: true, reachable: new Map() } });
      const geste: GesteRetenu = { verbe: 'incanterEnActionGratuite', args: [lanceurId, spellId] };
      if (!castZoneSpell(get, set, lanceur, spellId, geste, undefined, true) && neViseQueSonLanceur(spell)) castSpell(get, set, lanceur, lanceur, spellId, geste, undefined, undefined, true);
      bus.emit(EVT.SCENE_DIRTY);
    },
    focaliserLeSort: (lanceurId: string, spellId: string) => {
      const s = get();
      const battle = s.battle;
      const lanceur = actorIn(s, lanceurId);
      const spell = entreeDe('spells', spellId, get().catalogue);
      if (!lanceur || !spell) return;
      if (battle) {
        const refusDuTour = refusDuTourDe(s, lanceur.id, { motif: 'horsDuTour', qui: nomDe(lanceur) });
        if (refusDuTour) return void refuserGesteDuSiege(get, set, refusDuTour);
        // Action, sort focalisable, Compétence, contrecoup (LDB 46/40) : le verdict de l'entrée `focalisation`.
        if (refuseParSonEntree(get, set, 'focalisation', lanceur, battle, { spellId })) return;
      } else {
        const refusDuLanceur = refusDuLanceurOccupe(s, lanceur) ?? refusHorsDEtatDAgir(lanceur, s.catalogue)
          ?? (spell.isRitual ? refusDuRituel(s, lanceur, spell) : refusDeFocalisation(lanceur, spell, s.catalogue) ?? refusDeLireAuGrimoire(lanceur, spell, false, () => magieDuLieu(s, lanceur), s.catalogue));
        if (refusDuLanceur) return void refuserGeste(get, set, refusDuLanceur);
        if (spell.isRitual) return void ouvrirLeRituel(get, set, lanceur, spell);
      }
      const refus = refusDuSortIndisponible(lanceur, spell, s.catalogue);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const step = etapeDeFocalisation(get, lanceur, spell);
      if (step) ouvrirLEtape(get, set, step, t('fenetre.focalisation')); // sinon refusé par la porte des jets (`refusePorte`)
    },
    /** Évacue la réserve de Focalisation de `lanceurId` (VDM 10 l.141), pour son Action : en combat, l'actif à sa barre, au
     *  verdict de l'entrée `evacuation-de-l-energie` ; hors combat, un lanceur du groupe. */
    quitterLaFocalisation: (lanceurId: string) => {
      const s = get();
      const battle = s.battle;
      const lanceur = actorIn(s, lanceurId);
      if (!lanceur) return;
      if (battle) {
        const refus = refusDuTourDe(s, lanceur.id, { motif: 'horsDuTour', qui: nomDe(lanceur) });
        if (refus) return void refuserGesteDuSiege(get, set, refus);
        if (refuseParSonEntree(get, set, 'evacuation-de-l-energie', lanceur, battle)) return;
      } else if (refuseSi(get, set, () => refusDuLanceurOccupe(s, lanceur) ?? refusHorsDEtatDAgir(lanceur, s.catalogue) ?? (reserveAEvacuer(lanceur, s.catalogue) ? null : { motif: 'noReserveToVent' }))) return;
      const { spell, dr } = garanti(lanceur.focus, lanceur.id, 'réserve de Focalisation');
      lanceur.focus = undefined;
      const ligne: EntreeDuJournal = { sorte: 'focalisation', lanceur: nomDe(lanceur), sort: { id: spell }, issue: { genre: 'evacuee', dr } };
      finishPlayerAction(get, set, { auteur: lanceur.id, action: 'evacuation-de-l-energie' }, [ligne], 'focalisation');
    },
    /** ÉLIT (ou oublie) le PORTEUR dont on va dissiper un Sort — porte UNIQUE de `dispelCarrierId` :
     *  le clic-token du mode Dissiper l'appelle, la fermeture du panneau-paramètre aussi. Aucun jet,
     *  aucune ressource : c'est un choix d'écran, annulable gratuitement. */
    designerLeSupport: (carrierId: string | null) => set({ dispelCarrierId: carrierId }),
    /** Dissipe le Sort permanent `spellId` que porte `porteurId` (LDB 46 l.161-163), pour l'Action de `lanceurId` et des
     *  participants de son Test de groupe (`ouvertureDeLaDissipation`) : en combat comme hors combat (#461). Action RÉPÉTÉE
     *  chaque Round en combat ; le DR cumule sur le `dispel` de chaque participant jusqu'au NI. */
    dissiperLeSort: (lanceurId: string, spellId: string, porteurId: string) => {
      const s = get();
      const battle = s.battle;
      const lanceur = actorIn(s, lanceurId);
      if (!lanceur) return;
      if (battle) {
        const refus = refusDuTourDe(s, lanceur.id, { motif: 'horsDuTour', qui: nomDe(lanceur) });
        if (refus) return void refuserGesteDuSiege(get, set, refus);
        if (refuseParSonEntree(get, set, 'dissipation', lanceur, battle)) return;
      } else if (refuseSi(get, set, () => refusHorsDEtatDAgir(lanceur, s.catalogue))) return;
      // LDB 46 l.163 ; LDB 09 l.30
      if (!peutDissiper(lanceur, s.catalogue, true)) {
        const interdit = knowsCastingSkill(lanceur, incantationArcane().skill, s.catalogue) ? castBlockedBy(lanceur, 'dissipation', s.catalogue) : null; // ADE3 56 l.137
        return void refuserGesteDuSiege(get, set, interdit ? { motif: 'incantationBloquee', qui: nomDe(lanceur), par: dataLabel(interdit) } : { motif: 'cannotDispel' });
      }
      const target = sortsDissipables(s).find((d) => d.spellId === spellId && d.casterId === porteurId);
      if (!target) return void refuserGesteDuSiege(get, set, { motif: 'sansCandidatDuContexte' });
      const step = ouvertureDeLaDissipation(get, lanceur, target);
      if (!step) return void refuserGesteDuSiege(get, set, { motif: 'cannotDispel' });
      // Le paramètre est choisi : le panneau borné qui l'a servi n'a plus lieu d'être.
      set({ dispelCarrierId: null });
      ouvrirLEtape(get, set, step, t('fenetre.dissipation'));
    },
  } satisfies FabriqueDuNoyau;
}
