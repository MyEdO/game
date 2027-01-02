/** Un jour franchi : ceux qui l'ont vécu, leurs tables, leurs veilleurs. */
import {
  type Entretien,
  absent,
  assure,
  eauAuLieu,
  entretienDesPlaies,
  finirSonEtapeDeRepos,
  jeune,
  nourriParSonTravail,
  recuperer,
  vecuDe,
  vecuParLaCompagnie,
  veilleursDuLieu,
  vivant,
} from './faits';
import { MINUTES_PER_DAY, dayIndex } from '../../engine/clock';
import { lieuALaBorne, membresALaScene, membresAuLogement, membresNonLoges, sceneDuGroupeDepuis, sceneDuLogement } from '../lieuDeLaReserve';
import type { Combatant, UpkeepDeferTest } from '../../engine/types';
import type { Logement } from '../etatDesCompagnies';
import type { IdDeCompagnie } from '../designations';
import { inBattleId, porteurParId, possessionEnJeu } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { peutTenter, testValue } from '../../engine/skills';
import { HEAL_SKILL } from '../../engine/healing';
import { testDeRegle } from '../../engine/reglesChiffrees';
import { differe, RESISTANCE } from './tests';
import { paieLaNote, payeParSaCompagnie } from './carnets';
import { lignesDEntretien } from './lignes';
import { dailyFoodUpkeep, feedFromMeal, rationsDeLaCale, rationsPour, vivresDuGroupe } from '../../engine/provisions';
import { AUCUNS_VIVRES, journeeDuCorps, journeeDuHeros, joursEntreLesTestsDeFaim, maladiesDuJour, nourrisDuJour, vivresDuVoyageur } from './journee';
import { joursSurLesSacs } from '../gages';
import { nomDe } from '../../engine/nom';
import { expositionAuCru } from '../campDuTrajet';
import type { ContagionSpec } from '../contagion';
import { lieuDuFret } from '../etatsDesLieux';
import { applyRecoveryDay, needsRecoveryRoll, reposeDepuisLAube, testDeRecuperation } from '../../engine/rest';
import { contagionsDesCouchages } from '../ouvertureDuRepos';
import { fichesGardees } from '../monde/sceneNpc';
import type { Applique } from '../../engine/faits';
import { hebergerLePnjGarde } from '../combatPlacement';

export type Jour = ReturnType<typeof jourFranchi>;
type TablesDuJour = ReturnType<typeof attablerLeJour>;
/** Le jour `d` franchi : ses bornes, qui l'y a vécu et où. */
export const jourFranchi = (ent: Entretien, d: number) => {
  const minuit = d * MINUTES_PER_DAY;
  const debut = minuit - MINUTES_PER_DAY;
  const reserveDuJour = ent.servicesDeLaReserve.map((entree) => ({
    entree, heros: entree.membre.heros, lieu: lieuALaBorne(entree.membre, minuit), services: entree.services,
  })).filter(({ heros, lieu }) => d > vecuDe(ent, heros.id).jour && (lieu !== null || !ent.enBande.has(heros.id)) && (lieu !== null || ent.idsDeLaReserveDuGroupe.has(heros.id) || ent.idsAuMonde.has(heros.id)));
  const idsLoges = new Set(reserveDuJour.filter(({ lieu }) => lieu).map(({ heros }) => heros.id));
  const bandesDuJour = ent.bandes.filter(({ compagnie }) => d > vecuParLaCompagnie(ent, compagnie).jour).map((b) => ({ ...b, membres: b.membres.filter((h) => !idsLoges.has(h.id)) }));
  const engages = bandesDuJour.flatMap(({ compagnie, membres }) => membres.map((h) => ({ h: vivant(ent, h), compagnie })));
  const sceneDuGroupe = sceneDuGroupeDepuis(ent.etat, debut);
  return { d, minuit, debut, reserveDuJour, bandesDuJour, engages, sceneDuGroupe };
};
/** Le jour `d` veillé du `patient` au `lieu` (`auRepos` : il s'est reposé toute la journée), parmi ceux qui sont auprès de
 *  lui ce jour (`presents`) : son soignant porteur de dé (`porteurParId`), celui qui a la meilleure valeur de Guérison,
 *  à égalité le premier de l'ordre (`maison`, `traitement-des-maladies`), diffère le Test qui le protège, avec les
 *  présents que ses DR désignent, des maladies déclarées du patient le jour veillé (`dayIndex(debut)`) ; rend si la
 *  Durée se réduit, tout veilleur compris. LDB 09 l.265 ; CRB 039 l.201 */
export const soigne = (ent: Entretien, { d, debut, reserveDuJour, bandesDuJour, sceneDuGroupe }: Jour, patient: Combatant, lieu: Logement | null | { bande: IdDeCompagnie }, auRepos: boolean): boolean => {
  const memeCompagnie = (h: Combatant) => ent.compagnieParHeros.get(h.id) === ent.compagnieParHeros.get(possessionEnJeu(ent.etat, patient.id)?.ownerId ?? patient.id);
  const loges = (membres: readonly { heros: Combatant }[]) => membres.map(({ heros }) => heros).filter(memeCompagnie);
  const sceneDuLieu = lieu && 'noeud' in lieu ? sceneDuLogement(lieu.noeud, ent.etat) : undefined;
  const presents = lieu && 'bande' in lieu
    ? [...garanti(bandesDuJour.find((b) => b.compagnie === lieu.bande), lieu.bande, 'bande du patient').membres, ...(lieu.bande === ent.etat.compagnieDuGroupe && sceneDuGroupe !== undefined ? [...ent.veilleursDuGroupe, ...loges(membresALaScene(reserveDuJour, debut, sceneDuGroupe, ent.etat))] : [])]
    : !lieu || lieu.depuis > debut ? []
      : [...veilleursDuLieu(ent, sceneDuLieu), ...loges(membresAuLogement(reserveDuJour, debut, lieu.noeud)),
        ...(sceneDuGroupe !== undefined && sceneDuLieu === sceneDuGroupe ? ent.party.filter(memeCompagnie) : [])];
  const candidats = presents.filter((h) => h !== patient && peutTenter(h, { skill: { id: HEAL_SKILL } }, ent.cat));
  const valeur = (h: Combatant) => testValue(h, { skill: { id: HEAL_SKILL } }, undefined, ent.cat);
  const soignant = candidats.filter((h) => porteurParId(ent.get(), h.id)).reduce<Combatant | undefined>((meilleur, h) => (!meilleur || valeur(h) > valeur(meilleur) ? h : meilleur), undefined);
  if (!candidats.length) return false;
  const maladies = (patient.diseases ?? []).filter((dz) => dz.phase === 'active').map((dz) => dz.id);
  if (soignant && maladies.length) {
    const protection = testDeRegle('traitement-des-maladies', 'protection-du-soignant', ent.cat);
    differe(ent.get, ent.set, soignant, d, ent.opts.onDeferTest, ent.cat)({
      kind: 'protection-du-soignant', label: protection.label, test: { skill: protection.skill }, difficulty: protection.difficulty,
      meta: { patientId: patient.id, maladies, jour: dayIndex(debut), presents: presents.map((h) => h.id) },
    });
  }
  return !ent.traitement?.soinAuRepos || auRepos;
};
/** Attable les compagnies du jour, repas offerts ou payés servis, sauf ceux que tiennent leurs sacs (`joursSurLesSacs`) : qui les Talents nourrissent, et ce que doit chaque table. */
export const attablerLeJour = (ent: Entretien, { d, minuit, engages, reserveDuJour }: Jour) => {
  const tables = new Map<IdDeCompagnie, { membres: Combatant[]; bouches: Combatant[] }>();
  const attabler = (h: Combatant, aNourrir: boolean): void => {
    const compagnie = garanti(ent.compagnieParHeros.get(h.id), h.id, 'compagnie du héros');
    const { membres, bouches } = tables.get(compagnie) ?? { membres: [], bouches: [] };
    tables.set(compagnie, { membres: [...membres, h], bouches: aNourrir ? [...bouches, h] : bouches });
  };
  const nonLoges = membresNonLoges(reserveDuJour, ent.idsAuMonde);
  const sacs = new Map(ent.couvertDuTour && [...new Set(ent.compagnieParHeros.values())].map((compagnie) => {
    const siens = [...engages.map(({ h }) => h), ...nonLoges.map((h) => vivant(ent, h))].filter((h) => !absent(ent, h) && ent.compagnieParHeros.get(h.id) === compagnie);
    return [compagnie, joursSurLesSacs(siens, ent.cat) > 0] as const;
  }));
  /** Le tour paie-t-il sa journée à `h` : vrai quand elle est servie, faux quand ses sacs la tiennent ou que la bourse ne la couvre pas. */
  const servi = (h: Combatant): boolean => {
    const surLesSacs = sacs.get(garanti(ent.compagnieParHeros.get(h.id), h.id, 'compagnie du héros')) === true;
    return payeParSaCompagnie(ent, h, d, surLesSacs) && !surLesSacs;
  };
  for (const { h, compagnie } of engages) {
    if (absent(ent, h)) continue;
    const couvert = (compagnie === ent.etat.compagnieDuGroupe ? ent.opts.fedDaily : undefined) ?? ent.couvertDuTour;
    // LDB 23 l.17 ; LDB 58 l.36 ; règle `argent-a-gaspiller` ; MyEdO/game#7129
    if (couvert === 'offert' || nourriParSonTravail(ent, h.id, minuit) || (couvert === 'paye' && servi(h))) {
      ent.lines.push(...lignesDEntretien(feedFromMeal(h), h.id));
    }
    attabler(h, !assure(ent, h) && !jeune(ent, h, minuit));
  }
  for (const heros of nonLoges) {
    if (absent(ent, heros)) continue;
    if (ent.couvertDuTour && !nourriParSonTravail(ent, heros.id, minuit) && servi(vivant(ent, heros))) ent.lines.push(...lignesDEntretien(feedFromMeal(vivant(ent, heros)), heros.id));
    attabler(vivant(ent, heros), !assure(ent, heros));
  }
  // LDB 10 l.860, l.911 ; CRB 021 l.270, l.324
  const nourris = new Map([...tables].flatMap(([compagnie, { membres, bouches }]) => [...nourrisDuJour(ent.etat, compagnie, membres, d - 1, bouches)]));
  const servis = new Set<Combatant>();
  const tableDe = (h: Combatant) => ([...tables.values()].find(({ membres }) => membres.includes(h))?.membres ?? []).filter((c) => c !== h)
    .map((autre) => ({ autre, due: servis.has(autre) || jeune(ent, autre, minuit) || nourris.has(autre.id) || assure(ent, autre) ? 0 : rationsPour(autre, 1, ent.cat) }));
  for (const porteur of new Set(nourris.values())) {
    const siens = [...tables.values()].flatMap(({ bouches }) => bouches).filter((h) => h !== porteur && nourris.get(h.id) === porteur).map(nomDe);
    ent.lines.push({ entree: { sorte: 'repasDuTalent', porteur: nomDe(porteur), nourri: nourris.has(porteur.id), siens }, actorId: porteur.id, repas: true });
  }
  return { nourris, servis, tableDe };
};
/** Ce qu'un repas cru du jour `d` fait devoir à `h` (`expositionAuCru`), rangé dans `dues` ; `undefined` : le cru n'y rend pas malade.
 *  DSLF 117 l.13 */
const repasCru = (ent: Entretien, h: Combatant, d: number, dues: ContagionSpec[]): (() => void) | undefined => {
  const exposition = expositionAuCru(ent.get(), h, d - 1);
  return exposition && (() => { dues.push(exposition); });
};
/** La journée de ceux qui voyagent, le groupe engagé et les bandes des joueurs. */
export const journeeDesEngages = (ent: Entretien, jour: Jour, { nourris, servis, tableDe }: TablesDuJour): void => {
  const { d, minuit, engages } = jour;
  const { incubation } = ent;
  const dues: ContagionSpec[] = [];
  for (const { h, compagnie } of engages) {
    if (absent(ent, h)) continue;
    const duGroupe = compagnie === ent.etat.compagnieDuGroupe;
    const reposDepuis = duGroupe ? ent.opts.reposDepuis : undefined;
    const defer = differe(ent.get, ent.set, h, d, ent.opts.onDeferTest, ent.cat);
    const lignesDuJour = journeeDuHeros(h, {
      gardeManger: jeune(ent, h, minuit) ? AUCUNS_VIVRES : nourris.has(h.id) || assure(ent, h) ? vivresDuGroupe : ent.cale && duGroupe ? rationsDeLaCale(ent.cale, minuit, ent.cat) : vivresDuVoyageur(ent.get, h, tableDe(h), ent.cat, repasCru(ent, h, d, dues)),
      hasWater: ent.abreuvees.has(compagnie) || (duGroupe && ent.waterLitres != null ? ent.waterLitres > 0 : duGroupe ? eauAuLieu(ent, lieuDuFret(ent.etat)) : ent.eauDuPays),
      soigne: soigne(ent, jour, h, { bande: compagnie }, reposeDepuisLAube(d - 1, reposDepuis, ent.cat)),
      joursEntreLesTestsDeFaim: joursEntreLesTestsDeFaim(ent.get, h.id),
      ...(incubation ? { peutDeclarer: (maladieId: string) => incubation(h.id, maladieId) } : {}),
    }, d, ent.gameTime, defer, ent.cat, ent.perdre);
    entretienDesPlaies(ent, h, d, defer);
    finirSonEtapeDeRepos(ent, h, d - 1);
    recuperer(ent, h, d, defer, reposDepuis);
    ent.lines.push(...lignesDuJour);
    servis.add(h);
  }
  ent.contagion(...dues);
};
/** La journée des réservistes, chacun au logement où il se tient. */
export const journeeDesReservistes = (ent: Entretien, jour: Jour, { nourris, servis, tableDe }: TablesDuJour): void => {
  const { d, minuit, debut, reserveDuJour } = jour;
  const dues: ContagionSpec[] = [];
  for (const { entree, heros, lieu: borne, services } of reserveDuJour) {
    const h = vivant(ent, heros);
    if (absent(ent, h)) continue;
    const defer = differe(ent.get, ent.set, h, d, ent.opts.onDeferTest, ent.cat);
    const service = borne ? services.get(borne) : undefined;
    const prise = service?.pitance ? { lodging: 'dehors', food: service.pitance } as const : null;
    const lieu = borne && prise && !paieLaNote(ent, entree, borne, prise, minuit) ? null : borne;
    if (lieu && prise) {
      ent.lines.push(...lignesDEntretien(feedFromMeal(h), h.id));
      for (const c of contagionsDesCouchages(service!.nuit, prise, h, dayIndex(debut), ent.cat)) ent.contagion(c);
    }
    const lignesDuJour = journeeDuHeros(h, {
      gardeManger: nourris.has(h.id) || (!lieu && assure(ent, h)) ? vivresDuGroupe : vivresDuVoyageur(ent.get, h, tableDe(h), ent.cat, repasCru(ent, h, d, dues)), hasWater: eauAuLieu(ent, borne?.noeud.lieu) || (!lieu && ent.abreuvees.has(ent.compagnieParHeros.get(h.id))), soigne: soigne(ent, jour, h, lieu, !nourriParSonTravail(ent, h.id, minuit)),
      joursEntreLesTestsDeFaim: joursEntreLesTestsDeFaim(ent.get, h.id),
    }, d, ent.gameTime, defer, ent.cat, ent.perdre);
    entretienDesPlaies(ent, h, d, defer);
    finirSonEtapeDeRepos(ent, h, d - 1);
    recuperer(ent, h, d, defer, undefined);
    ent.lines.push(...lignesDuJour);
    servis.add(h);
  }
  ent.contagion(...dues);
};
/** Un réserviste sans lieu à ce minuit n'y mange ni n'y est soigné : ses maladies le vivent. */
export const journeeDesAbsents = (ent: Entretien, { d, engages, reserveDuJour }: Jour): void => {
  for (const { membre } of ent.servicesDeLaReserve) {
    const h = vivant(ent, membre.heros);
    if (absent(ent, h) || d <= vecuDe(ent, h.id).jour || engages.some((e) => e.h.id === h.id) || reserveDuJour.some(({ heros }) => heros.id === h.id)) continue;
    ent.lines.push(...lignesDEntretien(maladiesDuJour(h, d, ent.gameTime, differe(ent.get, ent.set, h, d, ent.opts.onDeferTest, ent.cat), false, undefined, ent.cat, ent.perdre), h.id));
  }
};
/** Un détenu, et la fiche gardée d'un PNJ de scène, chaque jour franchi, où que soit sa geôle ou sa scène : maladies,
 *  convalescence et nuit, et la faim du PNJ qui en a (`Combatant.hunger`), que rien ne nourrit. Ses Tests différés sont ceux d'un héros, joués d'office ; un PNJ qui en doit est hébergé, ses
 *  jours vécus, parmi les acteurs en jeu (`hebergerLePnjGarde`). Sous bataille, ils attendent la fin de rencontre, hors
 *  la nuit de 4e, sans jet. CRB 038 l.13 ; LDB 20 ; LDB 18 l.294 ; LDB 16 l.92 ; #2333 ; #5350 */
export const journeesDesGardes = (ent: Entretien) => {
  const gardees = ent.entretienDu ? fichesGardees(ent.get()) : [];
  const detenus = ent.entretienDu ? ent.get().detenus : [];
  const reposDesGardes: Applique = [];
  const horsBataille = !ent.get().battle;
  const gardes = [
    ...detenus.map(({ heros, compagnie }) => ({ gardee: heros, sceneId: undefined, depuis: vecuParLaCompagnie(ent, compagnie).jour })),
    ...gardees.map(({ sceneId, fiche }) => ({ gardee: fiche, sceneId, depuis: ent.last })),
  ];
  for (const { gardee, sceneId, depuis } of gardes) {
    const fiche = inBattleId(ent.bataille, gardee.id) ?? gardee;
    if (fiche.dead) continue;
    const dusDuPnj: ((fiche: Combatant) => void)[] = [];
    for (let d = Math.max(ent.last, depuis) + 1; d <= ent.today; d++) {
      const defer: UpkeepDeferTest = sceneId === undefined ? differe(ent.get, ent.set, fiche, d, ent.opts.onDeferTest, ent.cat) : (...du) => { dusDuPnj.push((enJeu) => differe(ent.get, ent.set, enJeu, d, ent.opts.onDeferTest, ent.cat)(...du)); };
      entretienDesPlaies(ent, fiche, d, defer);
      if (sceneId !== undefined && fiche.hunger) dailyFoodUpkeep(fiche, AUCUNS_VIVRES, testValue(fiche, RESISTANCE, undefined, ent.cat), defer, ent.cat); // LDB 18 l.340 ; TT 10 l.195
      reposDesGardes.push(...journeeDuCorps(fiche, d, ent.gameTime, defer, false, undefined, ent.cat, ent.perdre));
      if (ent.quotidien) recuperer(ent, fiche, d, defer, undefined);
      else if (horsBataille && needsRecoveryRoll(fiche, ent.cat)) defer({ ...testDeRecuperation(fiche, d - 1, undefined, ent.cat), meta: { journee: { jour: d - 1 } } });
      else if (dusDuPnj.length) dusDuPnj.push((enJeu) => applyRecoveryDay(enJeu, null, reposDesGardes, ent.cat));
      else applyRecoveryDay(fiche, null, reposDesGardes, ent.cat);
    }
    for (const jouer of dusDuPnj) jouer(hebergerLePnjGarde(ent.get, ent.set, sceneId, fiche));
  }
  return { gardees, detenus, reposDesGardes };
};
