/** Les bêtes suivies : pitance, écurie, soins et nuits. */
import { type Entretien, absent, entretienDesPlaies, recuperer, vecuParLaCompagnie, vivant } from './faits';
import { type PlaceDeLaBete, lieuALaBorne, membresAuLogement, placesDesBetes } from '../lieuDeLaReserve';
import { entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import { pitanceDeLaCreature } from '../../data/schemas/catalogue/porteurs';
import { noterPourLaBete, payerLEcurie } from './carnets';
import { toBrass } from '../../engine/money';
import type { Combatant, UpkeepDeferTest } from '../../engine/types';
import { lignesDEntretien } from './lignes';
import { nuitDuDormeur, reposeDepuisLAube } from '../../engine/rest';
import { differe, testDeLaBeteNegligee } from './tests';
import { betesALEntretien, inBattleId, porteurParId, possessionsDesBetesTouchees } from '../monde/combatants';
import type { Logement } from '../etatDesCompagnies';
import type { IdDeCompagnie } from '../designations';
import type { IdDeLieu } from '../../lib/idDeLieu';
import { compagnieParId } from '../compagnies';
import { memeVille } from '../../engine/factions';
import { villeDuLieu } from '../worldMap';
import { traitCapability } from '../../engine/traits/dispatch';
import { type Jour, soigne } from './jours';
import { SOIN_AUX_ANIMAUX, estUnAnimal } from '../../engine/healing';
import { journeeDuCorps, maladiesDuJour, soinsDesBetes } from './journee';
import { t } from '../../i18n';
import { jourSansSoins } from '../../engine/provisions';
import { joursParSemaine } from '../../engine/clock';

/** Achète pour une semaine la pitance des bêtes `betes` dont la dernière ne couvre plus le jour `jour` (`noterPourLaBete`) ;
 *  rend celles qui restent sans pitance. AA 70 l.29 */
const acheterLesPitances = (ent: Entretien, jour: number, betes: readonly PlaceDeLaBete[]): { payees: ReadonlySet<string>; sansPitance: ReadonlySet<string> } => {
  const payees = new Set<string>();
  const sansPitance = new Set<string>();
  for (const bete of betes) {
    const { possession: p } = bete;
    if (p.nature !== 'bete' || jour < (p.pitanceJusquAu ?? jour)) continue;
    const creature = 'id' in p.ref ? entreeDe('creatures', p.ref.id, ent.cat) : undefined;
    const prix = creature && pitanceDeLaCreature(creature, ent.cat);
    if (!creature || !prix) continue;
    (noterPourLaBete(ent, ent.pitances, bete, toBrass(prix)) ? payees : sansPitance).add(p.uid);
  }
  return { payees, sansPitance };
};
export const dormirLaBete = (ent: Entretien, b: Combatant, d: number): void => {
  ent.lines.push(...lignesDEntretien(nuitDuDormeur(b, differe(ent.get, ent.set, b, d, ent.opts.onDeferTest, ent.cat), { jour: d - 1 }, ent.cat), b.id));
};
export const idsDesBetesDuGroupe = (ent: Entretien): ReadonlySet<string> => new Set(betesALEntretien(ent.get()).map((b) => b.id));
/** Les bêtes suivies qui vivent ce jour (`absent`), chacune à sa place à la borne `minute`, la réserve relue. */
export const betesALaBorne = (ent: Entretien, minute: number): PlaceDeLaBete[] =>
  placesDesBetes(ent.get(), ent.servicesDeLaReserve.map(({ membre }) => membre), minute, ent.opts.reposDepuis !== undefined && minute > ent.opts.reposDepuis ? ent.opts.maitresALAuberge : []).filter(({ heros }) => !absent(ent, heros));
/** Celui qui se tient au logement `lieu`, sinon avec la compagnie `compagnie`, est-il dans la ville du lieu `la` (`memeVille`) ? */
const estEnVille = (ent: Entretien, lieu: Logement | null, compagnie: IdDeCompagnie | undefined, la: IdDeLieu): boolean => {
  const ici = lieu ? lieu.noeud.lieu : compagnie && compagnieParId(ent.etat, compagnie)?.position?.lieu;
  return !!ici && memeVille({ villeDuLieu: (id) => villeDuLieu(ent.etat.worldMap, id) }, ici, la);
};
/** Les écuries de sa compagnie dans la ville où se tient la bête de `place`. AA 66 l.9 */
const ecuriesDeLaBete = (ent: Entretien, { lieu, compagnie }: PlaceDeLaBete) =>
  ent.ecuriesDEntreprise.filter((e) => e.compagnies.has(compagnie) && estEnVille(ent, lieu, compagnie, e.ref.lieu));
/** Celles de `betes` que soignent à la minute `minute` ceux du poste de leurs écuries (`ecuriesDeLaBete`), un investisseur
 *  dans la ville ou non. AA 66 l.9, AA 74 l.206 */
const soigneesAuPoste = (ent: Entretien, betes: readonly PlaceDeLaBete[], minute: number): PlaceDeLaBete[] => {
  const heros = [...ent.party.map((h) => ({ h, lieu: null })), ...ent.servicesDeLaReserve.map(({ membre }) => ({ h: membre.heros, lieu: lieuALaBorne(membre, minute) }))]
    .filter(({ h }) => !absent(ent, inBattleId(ent.bataille, h.id) ?? h));
  return ent.ecuriesDEntreprise.reduce<PlaceDeLaBete[]>((soignees, e) => {
    const presence = heros.some(({ h, lieu }) => e.investi[h.id] !== undefined && estEnVille(ent, lieu, ent.compagnieParHeros.get(h.id), e.ref.lieu));
    return [...soignees, ...betes.filter((b) => !soignees.includes(b) && ecuriesDeLaBete(ent, b).includes(e))
      .slice(0, e.palefreniers(presence) * regle('animaux-par-soigneur-a-l-ecurie', ent.cat))];
  }, []);
};
/** La bête de `place` est-elle de celles qui se nourrissent ? LSS 41 l.45 ; VDM 83 l.195 */
const seNourrit = (ent: Entretien, { heros, possession: p }: PlaceDeLaBete): boolean =>
  p.nature === 'bete' && p.convalescente === undefined && !traitCapability(heros.traits, 'sansSubsistance', ent.cat);
/** Ce que reçoit chacune des `betes` du jour : pitance, écurie, soin d'un membre. LDB 09 l.254, l.265, l.519, l.521 ; AA 66 l.7,
 *  AA 66 l.9, AA 70 l.29 ; LDB 66 l.14 ; LSS 41 l.45 ; VDM 83 l.195 */
const soinsDuJour = (ent: Entretien, { d, minuit }: Jour, betes: readonly PlaceDeLaBete[]) => {
  // Une bête sans lieu à ce minuit n'y mange ni n'y est soignée, comme son maître : ses maladies le vivent.
  const aUnePlace = ({ lieu, compagnie }: PlaceDeLaBete) => lieu !== null || compagnie === ent.etat.compagnieDuGroupe || ent.compagniesAuMonde.has(compagnie);
  const placees = betes.filter(aUnePlace);
  const convalescentes = placees.filter(({ possession: p }) => p.nature === 'bete' && p.convalescente !== undefined);
  const aNourrir = placees.filter((b) => seNourrit(ent, b));
  const { payees, sansPitance } = acheterLesPitances(ent, d, aNourrir);
  const nourries = aNourrir.filter(({ heros }) => estUnAnimal(heros, ent.cat) && !sansPitance.has(heros.id));
  const dejaTenues = nourries.filter(({ possession: p }) => p.nature === 'bete' && d < (p.ecurieJusquAu ?? d));
  const auPoste = soigneesAuPoste(ent, nourries.filter((b) => !dejaTenues.includes(b)), minuit);
  const aLEcurie = nourries.filter((b) => dejaTenues.includes(b) || auPoste.includes(b) || (b.heberge && payerLEcurie(ent, b)));
  const membresDuSoir = ent.servicesDeLaReserve.map(({ membre }) => ({ heros: vivant(ent, membre.heros), lieu: lieuALaBorne(membre, minuit) })).filter(({ heros }) => !absent(ent, heros));
  const deLaCompagnie = (compagnie: IdDeCompagnie): Combatant[] => [
    ...(compagnie === ent.etat.compagnieDuGroupe ? ent.party.map((h) => vivant(ent, h)).filter((h) => !absent(ent, h)) : []),
    ...membresDuSoir.filter((m) => !m.lieu && ent.compagnieParHeros.get(m.heros.id) === compagnie).map(({ heros }) => heros),
  ];
  const partage = soinsDesBetes(nourries.filter((b) => !aLEcurie.includes(b)), ({ lieu, compagnie }) => [
    ...(lieu ? membresAuLogement(membresDuSoir, minuit, lieu.noeud).map(({ heros }) => heros) : []),
    ...(!lieu || compagnieParId(ent.etat, compagnie)?.position?.lieu === lieu.noeud.lieu ? deLaCompagnie(compagnie) : []),
  ], (b) => regle(ecuriesDeLaBete(ent, b).length ? 'animaux-par-soigneur-a-l-ecurie' : 'animaux-par-soigneur', ent.cat), ent.cat);
  const soignees = new Set([...convalescentes, ...aLEcurie, ...[...partage.soins.values()].flat()].map(({ heros }) => heros.id));
  const negligees = [
    ...partage.negligees, ...aNourrir.filter(({ heros }) => estUnAnimal(heros, ent.cat) && sansPitance.has(heros.id)),
  ].map(({ heros }) => heros);
  for (const { heros } of betes) if (soignees.has(heros.id)) heros.hunger = undefined;
  return { aUnePlace, partage, soignees, negligees, payees, sansPitance };
};
/** La journée des bêtes suivies, et les Tests de leurs soins, joués une fois toutes les bêtes servies. LDB 20 l.10-14 ; #7726 */
export const journeeDesBetes = (ent: Entretien, jour: Jour): void => {
  const { incubation } = ent;
  const { d, minuit, bandesDuJour } = jour;
  const betes = betesALaBorne(ent, minuit).filter(({ compagnie }) => d > vecuParLaCompagnie(ent, compagnie).jour);
  if (!betes.length) return;
  const duGroupe = idsDesBetesDuGroupe(ent);
  const { aUnePlace, partage, soignees, negligees, payees, sansPitance } = soinsDuJour(ent, jour, betes);
  const testsDus: { id: string; du: Parameters<UpkeepDeferTest> }[] = [];
  const garder = (id: string): UpkeepDeferTest => (...du) => { testsDus.push({ id, du }); };
  const laborieux = regle('entretien-des-animaux-laborieux', ent.cat);
  for (const [soigneur, couvertes] of partage.soins) {
    if (laborieux !== 'off' && couvertes.length) {
      garder(soigneur.id)({
        kind: 'soin-des-animaux', label: t('step.soinDesAnimaux'), test: { skill: { id: SOIN_AUX_ANIMAUX } }, difficulty: laborieux,
        meta: { betes: couvertes.map(({ heros }) => heros.id) },
      });
    }
  }
  for (const b of negligees) {
    jourSansSoins(b);
    garder(b.id)(testDeLaBeteNegligee(sansPitance.has(b.id)));
  }
  for (const bete of betes) {
    const { heros: b, lieu, compagnie } = bete;
    const defer = garder(b.id);
    if (!aUnePlace(bete)) {
      ent.lines.push(...lignesDEntretien(maladiesDuJour(b, d, ent.gameTime, defer, false, undefined, ent.cat, ent.perdre), b.id));
      continue;
    }
    const auGroupe = duGroupe.has(b.id);
    const reposDepuis = auGroupe ? ent.opts.reposDepuis : undefined;
    entretienDesPlaies(ent, b, d, defer);
    recuperer(ent, b, d, defer, reposDepuis);
    const avecSaBande = auGroupe || (!lieu && bandesDuJour.some((x) => x.compagnie === compagnie));
    const veillee = avecSaBande ? soigne(ent, jour, b, { bande: compagnie }, reposeDepuisLAube(d - 1, reposDepuis, ent.cat)) : soigne(ent, jour, b, lieu, true);
    ent.lines.push(...lignesDEntretien(journeeDuCorps(b, d, ent.gameTime, defer, veillee || soignees.has(b.id), incubation && ((maladieId) => incubation(b.id, maladieId)), ent.cat, ent.perdre), b.id));
  }
  ent.set({
    possessions: possessionsDesBetesTouchees(ent.get()).map((p) => (p.nature === 'bete' && payees.has(p.uid) ? { ...p, pitanceJusquAu: d + joursParSemaine(ent.cat) } : p)),
  });
  for (const { id, du } of testsDus) {
    const porteur = porteurParId(ent.get(), id);
    if (porteur && !porteur.dead) differe(ent.get, ent.set, porteur, d, ent.opts.onDeferTest, ent.cat)(...du);
  }
};
/** L'écurie d'une nuit d'auberge sans minuit, jusqu'à celui qui la suit, du jour `today + 1`. LDB 66 l.14 */
export const tenirLesEcuries = (ent: Entretien): void => {
  const aSoigner = betesALaBorne(ent, ent.gameTime).filter((b) => seNourrit(ent, b) && estUnAnimal(b.heros, ent.cat) && b.possession.nature === 'bete' && ent.today + 1 >= (b.possession.ecurieJusquAu ?? 0));
  const auPoste = soigneesAuPoste(ent, aSoigner, ent.gameTime);
  const tenues = new Set(aSoigner.filter((b) => b.heberge && !b.lieu && (auPoste.includes(b) || payerLEcurie(ent, b))).map(({ heros }) => heros.id));
  ent.set({ possessions: possessionsDesBetesTouchees(ent.get()).map((p) => (p.nature === 'bete' && tenues.has(p.uid) ? { ...p, ecurieJusquAu: ent.today + 2 } : p)) });
};
