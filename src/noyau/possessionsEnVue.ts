/** Les biens porteurs du héros et la coque commune sur sa fiche. MyEdO/game#5236, #614, #267 */
import { poidsDuCavalier } from '../engine/mountTravel';
import { ameliorationsPosees, contenanceDuNavire, fichePossedee } from '../engine/navalTraits';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { carrierUsedEnc } from '../engine/cargo';
import { catalogueDu } from '../engine/catalogueDu';
import { palierAtteint } from '../engine/encumbrance';
import { nomDe } from '../engine/nom';
import { scoreDuMoral } from '../engine/crewMorale';
import { rigDuNavire } from '../engine/shipBuild';
import { estVivante, ownEnc, possessionCapacity, possessionLabel, possessionLoadEnc, possessionTotalEnc, type Possession } from '../engine/possession';
import { sequellesDeLaBete } from '../engine/travelTables';
import { itemLabel } from '../engine/items/don';
import { humanizeFormula } from './codex/mots/nombres';
import { qualityRefLabel } from '../data/schemas/catalogue/libelles';
import { resolveQualities } from '../engine/qualities/dispatch';
import { degatsSubis } from '../engine/repair';
import { ameliorationsALAtelier, poseParLeGroupe } from './voyageEnMer/chantier';
import { toMoney } from '../engine/money';
import { t } from '../i18n';
import { conduitesDeRoute, refusDeRouler, tractionDe, vehiculesDeRoute } from './attelage';
import { bulkCarriers, chargeDuNavireDeCampagne, espacesDEquipageOccupes, nomDuNavire, planDeTransfert } from './carriers';
import { ficheDuPorteur } from './ficheDuPorteur';
import { etatDeLaJauge, jaugesTenues, palierDeLaJauge } from '../engine/jauges';
import { nomDeLaMarchandise } from './etatsDesLieux';
import type { GesteDuNoyau } from './actionsDuNoyau';
import { vehiculeAPortee } from './coqueTenue';
import { refusDeReparerEnRoute, reparationsEnVue } from './reparationEnRoute';
import { chantierEnVue } from './voyageEnMer/reparationPermanente';
import { compagnieDeLaPlace, placeDuHeros } from './compagnies';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { porteurParId } from './monde/combatants';
import { piecesDeSerie } from './monde/coqueDeCampagne';
import type { FireArc, NavalTraitRef } from '../engine/types';
import { postesAArmer, refusDeMonterLaPiece } from './echangeDePiece';
import { dataLabel } from '../data/schemas/dataLabel';
import { refusDArmer, refusDeDesarmer } from './navireDeCampagne';
import { crewRoleAsPoste, postesOccupes } from './poste';
import { ciblesDAttelage, ciblesDEmbarquement, ownedPossessions, refusGestePossession, type GesteDePossession } from './possessionsFlow';
import { nomDuLieu } from './worldMap';

/** Des pièces pareilles aux postes d'un même bord. */
interface PiecesEnVue { nom: string; bord?: FireArc; etat?: 'detruite' | 'horsService'; nombre: number }
/** Les pièces des postes de la coque `corps`, les pareilles d'un même bord comptées ensemble. MDG 57 l.45-59 */
function piecesDuBien(corps: Parameters<typeof piecesDeSerie>[0] | undefined, cat: Catalogue): PiecesEnVue[] {
  const pieces: PiecesEnVue[] = [];
  for (const { piece: { item, horsService }, bord } of corps ? piecesDeSerie(corps, cat) : []) {
    const nom = itemLabel(item, cat), etat = item.destroyed ? 'detruite' : horsService ? 'horsService' : undefined;
    const pareilles = pieces.find((x) => x.nom === nom && x.bord === bord && x.etat === etat);
    if (pareilles) pareilles.nombre++;
    else pieces.push({ nom, bord, etat, nombre: 1 });
  }
  return pieces;
}

interface BienEnVue {
  uid: string;
  nature: Possession['nature'] | 'campagne';
  nom: string;
  charge: number;
  capacite?: number;
  lieu?: string;
  aBord?: string;
  blessures?: { current: number; max: number };
  moral?: number;
  eau?: number;
}

/** Aucun bien d'une autre compagnie. Le navire de campagne est commun aux membres du groupe et reste
 *  distinct des navires qu'ils possèdent en propre, même quand les coques ont le même modèle. */
export function possessionsEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, id: string): BienEnVue[] {
  const place = placeDuHeros(s, id);
  if (!place || compagnieDeLaPlace(s, place) !== s.compagnieDuGroupe) return [];
  const cat = catalogueDu(s);
  const biens: BienEnVue[] = ownedPossessions(s.possessions, id).filter((p) => !p.destroyed).map((p) => {
    const { location } = p;
    const hote = location.kind === 'embarquee' && s.possessions.find((x) => x.uid === location.hostUid && !x.destroyed);
    return {
      uid: p.uid, nature: p.nature, nom: possessionLabel(p, cat),
      charge: possessionLoadEnc(p, s.possessions, cat) + poidsDuCavalier(p, s.party, s.possessions, cat), capacite: possessionCapacity(p, cat),
      lieu: location.kind === 'au-lieu' ? nomDuLieu(s.worldMap, location.ref.lieu) : undefined,
      aBord: hote ? possessionLabel(hote, cat) : undefined,
      blessures: estVivante(p) ? porteurParId(s, p.uid)?.wounds : 'wounds' in p ? p.wounds : undefined,
      ...(p.nature === 'navire' ? { moral: scoreDuMoral(p.jauges, cat) } : {}),
    };
  });
  const v = s.vessel;
  if (v) biens.push({
    uid: v.uid, nature: 'campagne', nom: nomDuNavire(v, cat),
    charge: chargeDuNavireDeCampagne(s, cat), capacite: contenanceDuNavire(v.vehicleId, v.upgrades, cat),
    lieu: v.escale && nomDuLieu(s.worldMap, v.escale), blessures: v.wounds, moral: scoreDuMoral(v.jauges, cat), eau: v.waterLitres,
  });
  return biens;
}

/** La réserve que garde le véhicule `p` d'un combat à l'autre : son score, sa plage sûre et son palier. MDG 21 l.39 */
function reserveDuVehicule(p: Possession & { nature: 'vehicule' }, cat: Catalogue) {
  const jauge = jaugesTenues({ creatureId: p.vehicleId }, cat).find((j) => j.surete && !j.remiseAuCombat);
  if (!jauge?.surete) return null;
  const { score } = etatDeLaJauge(p.jauges, jauge);
  const palier = palierDeLaJauge(jauge, score);
  return { libelle: jauge.label, score, max: jauge.surete.max, palier: palier && dataLabel(palier.label) };
}

/** Le dossier ne s'ouvre que pour une possession visible sur la fiche. Les gestes utilisent
 * les mêmes verdicts que le registre et le transfert, y compris si la cible est pleine. */
export function dossierDuBien(s: Jeu & Partial<CatalogueDeLaPartie>, id: string, uid: string) {
  const bien = possessionsEnVue(s, id).find((b) => b.uid === uid);
  if (!bien) return null;
  const cat = catalogueDu(s);
  const p = bien.nature === 'campagne' ? undefined : s.possessions.find((x) => x.uid === uid);
  const v = bien.nature === 'campagne' ? s.vessel : undefined;
  const modele = p && 'vehicleId' in p ? p.vehicleId : v?.vehicleId;
  const vehicule = p?.nature === 'vehicule' ? fichePossedee(p, cat) : entreeDe('vehicles', modele, cat);
  const creature = p?.nature === 'bete' && 'id' in p.ref ? entreeDe('creatures', p.ref.id, cat) : undefined;
  const piece = p?.nature === 'engin' ? p.exemplaire : undefined;
  const coque = vehicule?.hull?.char;
  const navire = vehicule?.ship;
  const prive = p?.nature === 'navire' ? p : undefined;
  const bete = p && estVivante(p) ? ficheDuPorteur(s, uid) : null;
  const traitsNavals = (refs: readonly Pick<NavalTraitRef, 'id' | 'modele' | 'endommagee'>[]) => refs.flatMap(({ id, modele, endommagee }) => {
    const trait = entreeDe('navalTraits', id, cat);
    const embarque = entreeDe('vehicles', modele?.id, cat);
    return trait ? [{ libelle: embarque ? t('sv.embarcationDuModele', { amelioration: dataLabel(trait.label), modele: dataLabel(embarque.label) }) : endommagee ? t('sv.ameliorationAbimee', { amelioration: trait.label }) : trait.label, desc: trait.desc, icone: trait.icon }] : [];
  });
  /** Le porteur `uid`, possession ou navire de campagne : lui, sa nature, le dessin de son modèle et le nom de son propriétaire. */
  const apercu = (uid: string) => {
    const x = s.possessions.find((y) => y.uid === uid);
    const coque = x ? ('vehicleId' in x ? x.vehicleId : undefined) : s.vessel?.vehicleId;
    const proprietaire = x && porteurParId(s, x.ownerId);
    return { uid, nature: x?.nature ?? ('campagne' as const), icone: coque === undefined ? undefined : entreeDe('vehicles', coque, cat)?.icon, de: proprietaire ? nomDe(proprietaire) : undefined };
  };
  /** La possession `x` ouverte (`apercu`), son modèle, sa charge sur sa capacité. */
  const ouvert = (x: Possession) => ({
    ...apercu(x.uid), modele: possessionLabel({ ...x, label: undefined }, cat), charge: possessionLoadEnc(x, s.possessions, cat) + poidsDuCavalier(x, s.party, s.possessions, cat), capacite: possessionCapacity(x, cat),
  });
  /** Le véhicule `x` avec le groupe : pourquoi il ne roule pas (`refusDeRouler`), ses façons de mener (`conduitesDeRoute`), et chaque bête
   *  attelée, sa charge, son palier et le geste qui la dételle. #6875 */
  const enRoute = (x: Possession & { nature: 'vehicule' }) => {
    const traction = tractionDe(s, x, cat);
    return {
      refus: refusDeRouler(s, x, cat),
      vitesses: conduitesDeRoute(s, x, cat),
      betes: traction.attelage.flatMap(({ bete, charge }) => s.possessions.filter((y) => y.uid === bete.id).map((y) => ({
        nom: nomDe(bete), ...ouvert(y), charge: charge?.enc ?? 0, capacite: charge?.cap, palier: palierAtteint(bete, cat, charge),
        geste: { verbe: 'detelerLaBete', args: [y.uid] } satisfies GesteDuNoyau, refus: refusGestePossession(s, y.uid, { kind: 'deteler' }),
      }))),
    };
  };
  /** Les réparations du véhicule `x` à portée du groupe : son choix en route, chaque geste dit, puis ce qu'offre l'atelier. EDOC 047 l.42-46 */
  const reparer = (x: Possession & { nature: 'vehicule' }) => ({
    gestes: reparationsEnVue(s, x.uid),
    choix: { geste: { verbe: 'reparerEnRoute', args: [x.uid] } satisfies GesteDuNoyau, refus: refusDeReparerEnRoute(s, x.uid) },
    atelier: (chantierEnVue(s, cat, x.uid)?.offres ?? []).map(({ voie, ...o }) => ({ ...o, voie, geste: { verbe: voie === 'constructeur' ? 'reparerLeNavire' : 'reparerParLeGroupe', args: [x.uid] } satisfies GesteDuNoyau })),
  });
  const heros = v ? s.party.filter((h) => !h.dead && !h.outOfRencontre) : [];
  const faire = (verbe: GesteDuNoyau['verbe'], geste: GesteDePossession) => ({
    action: geste.kind, refus: refusGestePossession(s, uid, geste),
    geste: { verbe, args: geste.kind === 'embarquer' ? [uid, geste.hostUid] : geste.kind === 'atteler' ? [uid, geste.vehiculeUid] : [uid] },
  });
  const emplacement = p?.location.kind;
  const embarquer = p && emplacement !== 'embarquee' && !prive ? ciblesDEmbarquement(s, uid) : null;
  const atteler = p?.nature === 'bete' && p.atteleeA === undefined && emplacement === 'avec-son-proprietaire' ? ciblesDAttelage(s, uid) : null;
  const postes = piece ? postesAArmer(s, cat) : [];
  const porteurs = bulkCarriers(s, cat);
  const lots = (v?.cargo ?? p?.cargo ?? []).map((lot) => {
    const choix = { fromId: uid, lotId: lot.uid };
    const plan = planDeTransfert(porteurs, choix);
    const retenu = plan.from?.id === uid && plan.lot?.uid === lot.uid;
    return {
      nom: nomDeLaMarchandise(s, lot.cargoId), enc: lot.enc,
      destinations: !retenu ? [] : plan.dests.map((to) => {
        const { maxEnc, refus } = planDeTransfert(porteurs, { ...choix, toId: to.id });
        return { nom: to.label, maxEnc, refus, geste: { verbe: 'deplacerLaCargaison', args: [lot.uid, to.id] } satisfies GesteDuNoyau,
          ...apercu(to.id), charge: carrierUsedEnc(to), capacite: to.capacity };
      }),
    };
  });
  return {
    ...bien, modele: p ? possessionLabel({ ...p, label: undefined }, cat) : vehicule ? vehicule.label : bien.nom,
    vehicule, bete, coque, choc: vehicule?.choc === undefined ? undefined : humanizeFormula(vehicule.choc, cat), navire, greement: navire && vehicule ? rigDuNavire(vehicule, cat) : null, prix: vehicule?.purchase?.price ?? creature?.purchase?.price,
    reserve: p?.nature === 'vehicule' ? reserveDuVehicule(p, cat) : null,
    blessures: bien.blessures ?? (coque && { current: coque.B, max: coque.B }),
    traits: bete?.traits.map((x) => ({ ...x, icone: x.renvoi ? entreeDe('traits', x.renvoi.id, cat)?.icon : undefined }))
      ?? (piece ? resolveQualities(piece, cat).filter((q) => !q.instance.tue).map(({ id, instance, data }) => ({ libelle: qualityRefLabel(instance, cat), desc: data?.desc, icone: entreeDe('qualities', id, cat)?.icon })) : traitsNavals(navire?.traits ?? [])),
    sequelles: p?.nature === 'bete' ? sequellesDeLaBete(p, cat).map((i) => ({ libelle: i.label, desc: i.desc })) : [],
    degatsSubis: piece && degatsSubis(piece),
    ameliorations: traitsNavals(ameliorationsPosees(vehicule, p && 'upgrades' in p ? p.upgrades : v?.upgrades, cat)),
    /** Ce que l'atelier du lieu lui pose (`ameliorationsALAtelier`). EW 20 */
    atelier: p?.nature !== 'vehicule' ? [] : ameliorationsALAtelier(s, p, cat).flatMap(({ traitId, label, gold, duree, refus }) => {
      if (gold === null || duree === null) return [];
      const groupe = poseParLeGroupe(s, p, traitId, cat);
      return [{
        id: traitId, nom: label, prix: toMoney({ gold }), jours: humanizeFormula(duree, cat), refus,
        geste: { verbe: 'installerLAmelioration', args: [traitId, 1, undefined, uid] } satisfies GesteDuNoyau,
        parLeGroupe: groupe && {
          prix: toMoney({ gold: groupe.pose.price }), dr: groupe.pose.dr, competence: groupe.pose.metier, difficulty: groupe.pose.difficulty, refus: groupe.refus,
          geste: { verbe: 'installerLAmelioration', args: [traitId, 1, undefined, uid, true] } satisfies GesteDuNoyau,
        },
      }];
    }),
    pieces: piecesDuBien(v ?? (p?.nature === 'navire' || p?.nature === 'vehicule' ? p : undefined), cat),
    equipage: (prive?.crew ?? v?.crew ?? []).map((r) => ({ nom: entreeDe('crewRoles', r.role, cat)?.label, nombre: r.count })),
    espacesOccupes: v && espacesDEquipageOccupes(s, v, cat), vivres: v?.provisions?.reduce((n, l) => n + l.rations, 0),
    salissures: v?.fouling?.niveau ?? 0, avaries: v?.criticals?.length ?? 0,
    lots, objets: (p?.items ?? []).map((i) => itemLabel(i, cat)),
    embarques: !prive ? [] : s.possessions.filter((x) => !x.destroyed && x.location.kind === 'embarquee' && x.location.hostUid === uid)
      .map((x) => ({ nom: possessionLabel(x, cat), enc: possessionTotalEnc(x, s.possessions, cat), ...ouvert(x),
        geste: { verbe: 'debarquer', args: [x.uid] } satisfies GesteDuNoyau, refus: refusGestePossession(s, x.uid, { kind: 'debarquer' }),
      })),
    place: p && possessionTotalEnc(p, s.possessions, cat), encPropre: p && ownEnc(p, cat),
    postes: v && heros.length - postesOccupes(heros, collectionDuCatalogue('crewRoles', cat).map(crewRoleAsPoste), (h) => h.shipRole).sansPoste.length,
    renommer: p && ({ verbe: 'renommerLaPossession', args: [uid] } satisfies GesteDuNoyau),
    lieuDuBien: !p ? null : emplacement === 'embarquee' ? faire('debarquer', { kind: 'debarquer' })
      : emplacement === 'au-lieu' ? faire('recupererLaPossession', { kind: 'reprendre' }) : faire('remiserLaPossession', { kind: 'laisser' }),
    commandement: prive ? s.tourDeCampagne ? null : { action: 'armer' as const, refus: refusDArmer(s, uid), geste: { verbe: 'armerLeNavire', args: [uid] } satisfies GesteDuNoyau }
      : v ? { action: 'desarmer' as const, refus: refusDeDesarmer(s), geste: { verbe: 'desarmerLeNavire', args: [] } satisfies GesteDuNoyau } : null,
    selle: p?.nature !== 'bete' ? null : refusGestePossession(s, uid, { kind: 'descendre' }) === null
      ? faire('quitterLaSelle', { kind: 'descendre' }) : faire('monterLaBete', { kind: 'monter' }),
    forcage: p?.nature !== 'bete' || !sequellesDeLaBete(p, cat).some((i) => i.mount?.siForcee) ? null : p.forcage?.ordre
      ? faire('menagerLaBete', { kind: 'menager' }) : faire('forcerLaBete', { kind: 'forcer' }),
    embarquer: embarquer && { refus: embarquer.refus, choix: embarquer.cibles.map((x) => ({
      nom: possessionLabel(x, cat), ...faire('embarquer', { kind: 'embarquer', hostUid: x.uid }), ...ouvert(x),
    })) },
    atteler: atteler && { refus: atteler.refus, choix: atteler.cibles.map((x) => ({
      nom: possessionLabel(x, cat), ...faire('attelerLaBete', { kind: 'atteler', vehiculeUid: x.uid }), ...ouvert(x),
    })) },
    monterLaPiece: piece && { refus: postes.length ? null : refusDeMonterLaPiece(s, uid, undefined), choix: postes.map((x) => ({
      nom: itemLabel(x.piece.item, cat), bord: x.bord, navire: nomDuNavire(x.navire, cat), ...apercu(x.navire.uid),
      refus: refusDeMonterLaPiece(s, uid, x), geste: { verbe: 'monterLaPiece', args: [uid, x.piece.item.uid] } satisfies GesteDuNoyau,
    })) },
    deteler: p?.nature === 'bete' && p.atteleeA !== undefined ? faire('detelerLaBete', { kind: 'deteler' }) : null,
    enRoute: p?.nature === 'vehicule' && vehiculesDeRoute(s, cat).includes(p) ? enRoute(p) : null,
    reparer: p?.nature === 'vehicule' && vehiculeAPortee(s, uid) ? reparer(p) : null,
    abandon: p && faire('cederLaPossession', { kind: 'abandonner' }),
  };
}
