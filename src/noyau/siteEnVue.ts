/**
 * LE SITE EN VUE : les fouilles que le site du groupe offre et les poursuites en scène, chacune avec ses chances, son refus
 * et son combat. PUR. Lustria 84 l.9-51 ; MyEdO/game#5274.
 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { type RangeeDeSite } from '../data/schemas/catalogue/sites';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { activityById, specsAuTest } from '../engine/activities';
import { travelActivitySpecs, type ActivityDef } from '../engine/equipageDEtape';
import { catalogueDu } from '../engine/catalogueDu';
import { avisDesForces, forceAuCombat, forceDuGroupe, type AvisDeCombat } from './prevision';
import { cibleDe } from '../engine/tests';
import { DIFFICULTE_PAR_DEFAUT, type Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { voiesDeLActivite } from './activityIssue';
import type { Jeu } from './etat';
import { compagnieTenante, refusDeLaTenue } from './compagnies';
import { chancesDuJet } from './soldeDuJet';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { placeDeLaGarde, plateauDeLaGarde, victoireSurLaGarde } from './gardeDuSite';
import type { GesteFermable } from './actionsDuNoyau';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { libelleDuTeste } from './rollSeam';
import { candidatsDuTest } from './jetDeGroupe';
import {
  defenses,
  engagesDuGroupe,
  equipeDeLaFouille,
  poursuivants,
  rangeeEnCours,
  refusDAffronterLaGarde,
  refusDeFouillerLeSite,
  siteDuGroupe,
} from './sites';

/** Une fouille de la rangée en vue : son Activité, ses jours, sa répétition, sa piste, si elle est close, son geste par
 *  héros du groupe avec son refus, et le combat des membres debout du groupe (`engages`) contre ses adversaires (`refusDAffronterLaGarde`), `null` quand
 *  elle n'en oppose aucun ici. */
export interface FouilleEnVue {
  activite: string;
  nom: string;
  jours: number;
  repetable: boolean;
  surPiste: boolean;
  close: boolean;
  /** `test` : la Compétence du Test et les chances de ce héros, en pour cent ; `null` sans jet. */
  gestes: (GesteFermable & { heros: string; test: { libelle: string; chances: number } | null })[];
  /** `avis` : ce que vaut le combat, à la force des adversaires et du groupe (`avisDesForces`). */
  combat: (GesteFermable & { engages: number; adversaires: { creature: string; nom: string; nombre: number }[]; avis: AvisDeCombat }) | null;
}

/** Le site où se tient le groupe : sa rangée, les règles que ses fouilles désignent (défenses et butin, #5274 A2), la
 *  piste déclarée et les fouilles de la rangée. */
export interface SiteEnVue {
  /** `dit` : ce que le lieu donne à voir, dans les mots de sa table. */
  rangee: { id: string; nom: string; dit?: string };
  regles: string[];
  surPiste: boolean;
  fouilles: FouilleEnVue[];
  /** Suite de la victoire sur un maître que l'hôte oppose à la place de la garde ; absente lorsque la voie est libre. */
  victoire?: FlowDeScene;
}

function testDuFouilleur(s: Jeu & Partial<CatalogueDeLaPartie>, h: Combatant, def: ActivityDef): { libelle: string; chances: number } | null {
  const cat = catalogueDu(s);
  const jouables = specsAuTest(travelActivitySpecs(h, def, {}, cat));
  const propose = jouables.length ? candidatsDuTest(equipeDeLaFouille(s, h, def), voiesDeLActivite(jouables), { difficulty: DIFFICULTE_PAR_DEFAUT }, cat)?.propose : undefined;
  return propose?.teste ? { libelle: libelleDuTeste(propose.teste, cat), chances: Math.round(chancesDuJet(s, { porteur: h.id, teste: propose.teste }, cibleDe(propose)) * 100) } : null;
}

function actionEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, def: ActivityDef, rangee?: RangeeDeSite): FouilleEnVue {
  const cat = catalogueDu(s), engages = engagesDuGroupe(s);
  return {
    activite: def.id, nom: def.label, jours: def.jours ?? 0, repetable: !!rangee?.repetable, surPiste: !!rangee?.surPiste,
    close: !!siteDuGroupe(s)?.closes.includes(def.id),
    gestes: s.party.map((h) => ({ heros: h.id, test: testDuFouilleur(s, h, def), geste: { verbe: 'fouillerLeSite', args: [h.id, def.id] }, refus: refusDeLaTenue(compagnieTenante(s, h.id)) ?? refusDeFouillerLeSite(s, h.id, def.id) })),
    combat: def.adversaires && placeDeLaGarde(plateauDeLaGarde(s)) ? {
      engages: engages.length,
      adversaires: def.adversaires.map(({ id, count: nombre }) => ({ creature: id, nom: refLabel('creatures', { id }, undefined, cat), nombre })),
      avis: avisDesForces(forceDuGroupe(s), def.adversaires.reduce((n, { id, count }) => { const c = entreeDe('creatures', id, cat)?.char; return n + count * forceAuCombat(c?.B, c?.['capacite-de-combat']); }, 0)),
      geste: { verbe: 'affronterLaGarde', args: [def.id] }, refus: refusDAffronterLaGarde(s, def.id),
    } : null,
  };
}

/** Les conséquences actuellement jouables, y compris au retour dans une colonie sans site. */
export function poursuitesEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): FouilleEnVue[] {
  return poursuivants(s).map((def) => actionEnVue(s, def));
}

/** Le site où se tient le groupe (`EtatDeJeu.site`) ; `null` hors de tout site. PUR. */
export function siteEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): SiteEnVue | null {
  const enCours = rangeeEnCours(s);
  if (!enCours) return null;
  const { etat, rangee } = enCours;
  const defs = rangee.fouilles.map((id) => garanti(activityById(id, catalogueDu(s)), id, 'Activité de fouille'));
  const fouilles = defs.filter((d) => !d.poursuite && !d.defense);
  const gardes = fouilles.some((d) => !etat.closes.includes(d.id)) ? defenses(etat, rangee, catalogueDu(s)) : [];
  const plateau = plateauDeLaGarde(s);
  return {
    rangee: { id: rangee.id, nom: rangee.label, ...(rangee.desc === undefined ? {} : { dit: rangee.desc }) },
    regles: [...new Set(defs.flatMap((d) => (d.rule ? [d.rule.id] : [])))],
    surPiste: etat.surPiste,
    ...(gardes.length && etat.lieu && plateau && !poursuivants(s).length ? {
      victoire: victoireSurLaGarde(plateau, gardes[0]),
    } : {}),
    fouilles: [...gardes, ...fouilles].map((def) => actionEnVue(s, def, rangee)),
  };
}
