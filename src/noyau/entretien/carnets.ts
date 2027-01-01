/** Les notes de l'entretien, prises au fil des jours et débitées après l'écriture du groupe. */
import { dayIndex } from '../../engine/clock';
import { REGLE_DU_STATUT } from '../../engine/ruleRefs';
import { t } from '../../i18n';
import { type Carnet, type Entretien, type ServicesDuMembre, nourriParSonTravail, type Note } from './faits';
import type { Combatant } from '../../engine/types';
import {
  type Cotisation,
  cotisationDeLaCompagnie,
  payFromGroup,
  refusDuMontant,
  type Paiement,
  bourseCouvre,
  payeursDeLaCotisation,
  porteursDeLaCotisation,
} from '../bourseFlow';
import { fromBrass, fromBrassParCle, toBrass } from '../../engine/money';
import { garanti } from '../../lib/garanti';
import { coutDUnJour, type MotifDeDepense } from '../../engine/trainDeVie';
import type { Jeu } from '../etat';
import type { Logement, MembreDeLaReserve } from '../etatDesCompagnies';
import { type PendingRest, serviceBrass } from '../chambresDuRepos';
import { type PlaceDeLaBete, noteDuService, sejourClos, sejourEnAttente } from '../lieuDeLaReserve';
import { entreeDeFait, faitDeLogement } from '../../engine/faits';
import { ecrireActeur } from '../monde/combatants';
import type { SourceDuFait } from '../../engine/journal';


/** Ce sous quoi le journal dit le couvert payé par la compagnie. LDB 58 l.36 */
export const sourceDuCouvert = () => ({ entite: { kind: 'regle', id: REGLE_DU_STATUT }, libelle: t('upkeep.couvert') }) as const;
export const dater = (ent: Entretien, id: string, jour: number, brass: number) => {
  const parJour = ent.depensesDatees.get(id) ?? new Map<number, number>();
  ent.depensesDatees.set(id, parJour.set(jour, (parJour.get(jour) ?? 0) + brass));
};
/** Ajoute `prix` sous, au profit de `h`, à la note `cle` du carnet `carnet`, payée par la cotisation `cotisation`, si ses
 *  payeurs couvrent les notes cumulées sous `cle`, et le pot de la compagnie de `h` toutes celles qui se prennent sur lui ; rend le
 *  succès. Les notes se débitent après l'écriture du groupe. MyEdO/game#7875 */
const noter = (ent: Entretien, carnet: Carnet, h: Pick<Combatant, 'id'>, prix: number, cle: string, cotisation: Cotisation | undefined): boolean => {
  if (prix === 0) return true;
  const s = ent.get();
  const note = carnet.get(cle) ?? { cotisation, du: 0, parts: {} };
  const du = (ent.dus.get(cle) ?? 0) + prix;
  if (refusDuMontant(s, fromBrass(du), cotisation)) return false;
  const compagnie = garanti(ent.compagnieParHeros.get(h.id), h.id, 'compagnie du héros');
  const pot = porteursDeLaCotisation(s, { compagnie });
  if (payeursDeLaCotisation(s, cotisation).every((x) => pot.includes(x))) {
    const enCommun = (ent.dusEnCommun.get(compagnie) ?? 0) + prix;
    if (!bourseCouvre(pot, fromBrass(enCommun))) return false;
    ent.dusEnCommun.set(compagnie, enCommun);
  }
  ent.dus.set(cle, du);
  carnet.set(cle, { cotisation, du: note.du + prix, parts: { ...note.parts, [h.id]: (note.parts[h.id] ?? 0) + prix } });
  return true;
};
/** Le jour `jour` de `h` payé par sa compagnie (`cotisationDeLaCompagnie`), au coût d'un jour de son Statut tenu, daté de
 *  ce jour ; `surLesSacs` : la table le tient, la bourse n'en paie rien. LDB 58 l.36 ; LDB 66 ; MyEdO/game#7129 ; MyEdO/game#5215 */
export const payeParSaCompagnie = (ent: Entretien, h: Combatant, jour: number, surLesSacs = false): boolean => {
  const compagnie = garanti(ent.compagnieParHeros.get(h.id), h.id, 'compagnie du héros');
  const cout = coutDUnJour(h, ent.cat);
  if (!surLesSacs && !noter(ent, ent.couverts, h, cout, compagnie, cotisationDeLaCompagnie(ent.get(), compagnie))) return false;
  dater(ent, h.id, jour, cout);
  h.gitePaye = jour;
  return true;
};
export const paieLaNote = (ent: Entretien, entree: ServicesDuMembre, lieu: Logement, prise: PendingRest['perHero'][string], borne: number): boolean => {
  const h = entree.membre.heros;
  if (nourriParSonTravail(ent, h.id, borne)) return true;
  const prix = toBrass(noteDuService(h, garanti(entree.services.get(lieu), h.id, 'service du logement').nuit, prise, ent.cat));
  const quoi = prise.food === 'rien' ? 'couchage' : 'pitance';
  if (noter(ent, ent.notes, h, prix, h.id, { heros: h.id })) {
    dater(ent, h.id, dayIndex(borne), prix);
    if (prix > 0) ent.lines.push({ entree: entreeDeFait(h, faitDeLogement(h, quoi, -prix)), actorId: h.id });
    return true;
  }
  entree.membre = sejourClos(entree.membre, lieu, borne - 1);
  ent.expulses.add(entree);
  ent.lines.push({ entree: entreeDeFait(h, faitDeLogement(h, quoi, 0, true)), actorId: h.id });
  return false;
};
/** Ajoute `prix` sous au carnet `carnet` pour la bête de `place`, payés par son propriétaire logé, sinon par la compagnie de
 *  celui-ci (`cotisationDeLaCompagnie`) ; rend le succès. AA 70 l.29 ; LDB 66 l.14 */
export const noterPourLaBete = (ent: Entretien, carnet: Carnet, { possession: { ownerId: id }, maitreLoge }: PlaceDeLaBete, prix: number): boolean => {
  const compagnie = garanti(ent.compagnieParHeros.get(id), id, 'compagnie du propriétaire');
  return maitreLoge ? noter(ent, carnet, { id }, prix, id, { heros: id }) : noter(ent, carnet, { id }, prix, compagnie, cotisationDeLaCompagnie(ent.get(), compagnie));
};
export const payerLEcurie = (ent: Entretien, bete: PlaceDeLaBete): boolean => noterPourLaBete(ent, ent.ecuries, bete, serviceBrass('ecurie-nuit', ent.cat));
/** Persiste faim/eau/maladies/convalescence du groupe, de la réserve, des détenus et des PNJ gardés, et les séjours clos. */
export const persister = (ent: Entretien, detenus: Jeu['detenus']): void => {
  const aubeTraitee = Math.max(ent.derniereAube, ent.jourDeLaDerniereAube);
  const servicesParMembre = new Map(ent.servicesDeLaReserve.map(({ membre, services }) => [membre.heros.id, services] as const));
  const clos = new Map([...ent.expulses].map(({ membre }) => [membre.heros.id, membre] as const));
  const sejoursDuMembre = (m: MembreDeLaReserve): MembreDeLaReserve => {
    const lu = clos.get(m.heros.id);
    return lu ? { ...m, lieu: lu.lieu, sejoursPasses: lu.sejoursPasses } : m;
  };
  const ecrits = ecrireActeur(ent.get(), [...ent.reserve.map((m) => m.heros.id), ...detenus.map((x) => x.heros.id)], (h) => h);
  const compagnies = ecrits.compagnies
    .map((compagnie) => (compagnie.reserve.some((m) => clos.has(m.heros.id)) ? { ...compagnie, reserve: compagnie.reserve.map(sejoursDuMembre) } : compagnie));
  ent.set({
    ...(ent.entretienDu ? { lastUpkeepDay: ent.today, party: [...ent.party] } : {}),
    derniereAubeDeLaReserve: aubeTraitee,
    detenus: ecrits.detenus,
    ...(ent.derniereNuitDuGroupe > ent.nuitDuGroupe ? { lastNightDay: ent.derniereNuitDuGroupe } : {}),
    compagnies: compagnies.map((compagnie) => (compagnie.reserve.some((m) => m.sejoursPasses && servicesParMembre.has(m.heros.id)) ? {
      ...compagnie,
      reserve: compagnie.reserve.map((membre) => {
        if (!membre.sejoursPasses) return membre;
        const services = servicesParMembre.get(membre.heros.id);
        if (!services) return membre;
        const { sejoursPasses, ...membreCourant } = membre;
        const restants = sejoursPasses.filter((sejour) => sejourEnAttente(
          sejour, Math.max(ent.last, ent.today), aubeTraitee, !membre.heros.dead && !!services?.get(sejour)?.couchage, ent.cat,
        ));
        return restants.length ? { ...membreCourant, sejoursPasses: restants } : membreCourant;
      }),
    } : compagnie)),
  });
};
/** Les faits du paiement `sommes`, chacun à sa bourse. */
const lignesDuPaiement = ({ sommes, faits }: Paiement) => {
  const payeurs = Object.keys(sommes);
  return faits.map((entree, i) => ({ entree, actorId: payeurs[i]! }));
};

/** Débite les carnets : notes de logement, frais des bêtes, couverts ; la bourse d'un seul maître paie avant la cotisation où elle entre. */
export const debiterLesCarnets = (ent: Entretien): void => {
  // LDB 66 l.12-16 ; MyEdO/game#5906 ; MyEdO/game#7182
  for (const [cle, { cotisation, du, parts }] of ent.notes) {
    garanti(payFromGroup(ent.get, ent.set, fromBrass(du), { motif: 'trainDeVie', beneficiaires: fromBrassParCle(parts), source: sourceDuCouvert() }, cotisation), cle, 'note de logement couverte');
  }
  const debiter = (cle: string, { cotisation, du, parts }: Note, motif: MotifDeDepense, source: SourceDuFait) => {
    ent.lines.push(...lignesDuPaiement(garanti(payFromGroup(ent.get, ent.set, fromBrass(du), { motif, beneficiaires: fromBrassParCle(parts), source }, cotisation), cle, 'note couverte')));
  };
  // AA 70 l.29 ; LDB 66 l.14
  const frais = [['upkeep.pitanceDesBetes', ent.pitances], ['upkeep.ecurieDesBetes', ent.ecuries]] as const;
  const desBetes = frais.flatMap(([libelle, carnet]) => [...carnet].map(([cle, note]) => ({ libelle, cle, note, seul: typeof note.cotisation === 'object' && 'heros' in note.cotisation })));
  const debiterLesBetes = (seul: boolean) => { for (const f of desBetes) if (f.seul === seul) debiter(f.cle, f.note, 'service', { libelle: t(f.libelle) }); };
  debiterLesBetes(true);
  // LDB 58 l.36 ; MyEdO/game#7129
  for (const [cle, note] of ent.couverts) debiter(cle, note, 'trainDeVie', sourceDuCouvert());
  debiterLesBetes(false);
};
