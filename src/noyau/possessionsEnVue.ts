/** Les biens porteurs du héros et la coque commune sur sa fiche. MyEdO/game#5236, #614, #267 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { cargoTotalEnc } from '../engine/cargo';
import { catalogueDu } from '../engine/catalogueDu';
import { possessionCapacity, possessionLabel, possessionLoadEnc, possessionTotalEnc, type Possession } from '../engine/possession';
import { bulkCarriers, CAMPAIGN_VESSEL_CARRIER_ID, nomDuNavire, planDeTransfert } from './carriers';
import { ficheDuPorteur } from './ficheDuPorteur';
import { nomDeLaMarchandise } from './etatsDesLieux';
import type { GesteDuNoyau } from './actionsDuNoyau';
import { compagnieDeLaPlace, placeDuHeros } from './compagnies';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { porteurParId } from './monde/combatants';
import { ciblesDEmbarquement, ownedPossessions, refusGestePossession, type GesteDePossession } from './possessionsFlow';
import { nomDuLieu } from './worldMap';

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
      charge: possessionLoadEnc(p, s.possessions, cat), capacite: possessionCapacity(p, cat),
      lieu: location.kind === 'au-lieu' ? nomDuLieu(s.worldMap, location.ref.lieu) : undefined,
      aBord: hote ? possessionLabel(hote, cat) : undefined,
      blessures: p.nature === 'bete' ? porteurParId(s, p.uid)?.wounds : 'wounds' in p ? p.wounds : undefined,
      ...(p.nature === 'navire' ? { moral: p.naval.morale.score, eau: p.naval.waterLitres } : {}),
    };
  });
  const v = s.vessel;
  if (v) biens.push({
    uid: 'campagne', nature: 'campagne', nom: nomDuNavire(v, cat),
    charge: cargoTotalEnc(v.cargo ?? []), capacite: entreeDe('vehicles', v.vehicleId, cat)?.ship?.capacity,
    lieu: v.escale && nomDuLieu(s.worldMap, v.escale), blessures: v.wounds, moral: v.morale.score, eau: v.waterLitres,
  });
  return biens;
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
  const vehicule = modele ? entreeDe('vehicles', modele, cat) : undefined;
  const creature = p?.nature === 'bete' && 'id' in p.ref ? entreeDe('creatures', p.ref.id, cat) : undefined;
  const coque = vehicule?.hull?.char;
  const navire = vehicule?.ship;
  const prive = p?.nature === 'navire' ? p : undefined;
  const bord = prive?.naval ?? v;
  const bete = p?.nature === 'bete' ? ficheDuPorteur(s, uid) : null;
  const traitsNavals = (refs: readonly { id: string }[]) => refs.flatMap(({ id }) => {
    const trait = entreeDe('navalTraits', id, cat);
    return trait ? [{ libelle: trait.label, desc: trait.desc }] : [];
  });
  const faire = (verbe: GesteDuNoyau['verbe'], geste: GesteDePossession) => ({
    action: geste.kind, refus: refusGestePossession(s, uid, geste),
    geste: { verbe, args: geste.kind === 'embarquer' ? [uid, geste.hostUid] : [uid] },
  });
  const emplacement = p?.location.kind;
  const embarquer = p && emplacement !== 'embarquee' && !prive ? ciblesDEmbarquement(s, uid) : null;
  const porteurs = bulkCarriers(s, cat);
  const fromId = v ? CAMPAIGN_VESSEL_CARRIER_ID : uid;
  const lots = (v?.cargo ?? p?.cargo ?? []).map((lot) => {
    const choix = { fromId, lotId: lot.uid };
    const plan = planDeTransfert(porteurs, choix);
    const retenu = plan.from?.id === fromId && plan.lot?.uid === lot.uid;
    return {
      nom: nomDeLaMarchandise(s, lot.cargoId), enc: lot.enc,
      destinations: !retenu ? [] : plan.dests.map((to) => {
        const { maxEnc, refus } = planDeTransfert(porteurs, { ...choix, toId: to.id });
        return { nom: to.label, maxEnc, refus, geste: { verbe: 'deplacerLaCargaison', args: [lot.uid, to.id] } satisfies GesteDuNoyau };
      }),
    };
  });
  return {
    ...bien, modele: p ? possessionLabel({ ...p, label: undefined }, cat) : vehicule ? vehicule.label : bien.nom,
    vehicule, bete, coque, navire, prix: vehicule?.purchase?.price ?? creature?.purchase?.price,
    blessures: bien.blessures ?? (coque && { current: coque.B, max: coque.B }),
    traits: bete?.traits ?? traitsNavals(navire?.traits ?? []),
    ameliorations: traitsNavals(prive?.upgrades ?? v?.upgrades ?? []),
    equipage: (prive?.crew ?? v?.crew ?? []).map((r) => ({ nom: entreeDe('crewRoles', r.roleId, cat)?.label, nombre: r.count })),
    pertes: bord?.crewLost ?? 0, vivres: bord?.provisions?.reduce((n, l) => n + l.rations, 0),
    salissures: bord?.fouling?.level ?? 0, avaries: bord?.criticals?.length ?? 0,
    lots, objets: (p?.items ?? []).map((i) => i.label),
    embarques: !prive ? [] : s.possessions.filter((x) => !x.destroyed && x.location.kind === 'embarquee' && x.location.hostUid === uid)
      .map((x) => ({ nom: possessionLabel(x, cat), enc: possessionTotalEnc(x, s.possessions, cat),
        geste: { verbe: 'debarquer', args: [x.uid] } satisfies GesteDuNoyau, refus: refusGestePossession(s, x.uid, { kind: 'debarquer' }),
      })),
    place: p && possessionTotalEnc(p, s.possessions, cat),
    renommer: p && ({ verbe: 'renommerLaPossession', args: [uid] } satisfies GesteDuNoyau),
    lieuDuBien: !p ? null : emplacement === 'embarquee' ? faire('debarquer', { kind: 'debarquer' })
      : emplacement === 'au-lieu' ? faire('recupererLaPossession', { kind: 'reprendre' }) : faire('remiserLaPossession', { kind: 'laisser' }),
    selle: p?.nature !== 'bete' ? null : refusGestePossession(s, uid, { kind: 'descendre' }) === null
      ? faire('quitterLaSelle', { kind: 'descendre' }) : faire('monterLaBete', { kind: 'monter' }),
    embarquer: embarquer && { refus: embarquer.refus, choix: embarquer.cibles.map((x) => ({
      nom: possessionLabel(x, cat), ...faire('embarquer', { kind: 'embarquer', hostUid: x.uid }),
    })) },
    abandon: p && faire('cederLaPossession', { kind: 'abandonner' }),
  };
}
