/**
 * PISTER UNE BANDE AU TOUR DE CAMPAGNE (`ReglageDuTour.pistage`, MyEdO/game#7875) : l'ordre qui suit une proie là où son propre ordre la
 * mène. Qui se suit, le meilleur pisteur, et son Test, à l'écran de son joueur ou à l'insu de tous pour l'IA, opposé à la Discrétion
 * d'une proie avertie. La marche est au tour (`noyau/tourDeCampagne/`). DSLF 118 l.65
 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import type { FaitDuTour } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { testDeRegle } from '../engine/reglesChiffrees';
import type { TestDe } from '../engine/ruleRefs';
import { membreAuTest, peutTenter, refusPersonneNePeutTenter, testValue } from '../engine/skills';
import { cibleDe, DIFFICULTY_LADDER, type TestResult } from '../engine/tests';
import type { Combatant, Difficulty } from '../engine/types';
import { difficulteContre } from '../engine/ops/passifs';
import { garanti } from '../lib/garanti';
import { lieuxAPortee } from './camps';
import { avecLaCompagnie, compagnieParId, designeLaCompagnie, membresDebout } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { effectiveTarget } from './libellesDeJet';
import { monoStep, openSequence } from './rollSeam';
import { jetEnSecret, opposerEnSecret } from './testSansFenetre';
import { montreSesMembres, regardDe } from './vueDesBandes';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

const REGLE = 'suivre-une-bande';

/** La compagnie `c` peut-elle pister la compagnie `x` : d'un autre joueur, en vue, ou dont le dernier lieu connu est celui où `c` se
 *  tient ou à portée de son camp (`lieuxAPortee`) ; jamais sans `ReglageDuTour.pistage` et `vue`. PUR. MyEdO/game#7875 */
export function seSuit(s: EnJeu, c: Compagnie): (x: Compagnie) => boolean {
  if (!s.reglageDuTour?.pistage || !s.reglageDuTour.vue || !c.position) return () => false;
  const regard = regardDe(s, c);
  const connus = new Set([c.position.lieu, ...lieuxAPortee(s, c).map((p) => p.id)]);
  return (x) => {
    if (x.garde || x.candidats || x.cachee || montreSesMembres(s, c, x)) return false;
    const vu = regard(x);
    return vu.vue || (vu.souvenir !== undefined && connus.has(vu.souvenir.lieu));
  };
}

/** Le membre debout de la compagnie `id` qui jette le Test nommé `cle`, le meilleur ou le plus faible ; `undefined` : nul ne le peut. PUR. */
function jeteur(s: EnJeu, id: IdDeCompagnie, cle: TestDe<typeof REGLE>, sens: Parameters<typeof membreAuTest>[2]): Combatant | undefined {
  const cat = catalogueDu(s);
  const { skill } = testDeRegle(REGLE, cle, cat);
  return membreAuTest(membresDebout(s, id).filter((h) => peutTenter(h, { skill }, cat)), { skill }, sens, cat);
}

/** Le refus de pister d'une compagnie `id` dont aucun membre debout ne le peut ; `null` : l'un d'eux le peut. PUR. */
export const refusSansPisteur = (s: EnJeu, id: IdDeCompagnie): RaisonDuRefus | null =>
  (jeteur(s, id, 'pister', 'meilleur') ? null : refusPersonneNePeutTenter({ skill: testDeRegle(REGLE, 'pister', catalogueDu(s)).skill }));

/** La proie `proie` se sait-elle suivie par la compagnie `id` : au départ du tour, elle la voyait à son lieu ou à un lieu voisin. PUR. */
function avertie(s: EnJeu, id: IdDeCompagnie, proie: IdDeCompagnie): boolean {
  const { [proie]: trajet, ...trajets } = s.tourDeCampagne!.trajets;
  const avant: EnJeu = trajet ? { ...s, compagnies: avecLaCompagnie(s.compagnies, proie, (c) => ({ ...c, position: trajet.depuis })), tourDeCampagne: { ...s.tourDeCampagne!, trajets } } : s;
  return regardDe(avant, compagnieParId(avant, proie)!)(compagnieParId(avant, id)!).vue;
}

/** La Difficulté `declaree` de suivre la proie `proie` pour `pisteur`, à l'odorat s'il le possède (spécialité), telle que la fixe celui de
 *  ses membres debout qui s'y prête le mieux. PUR. VDM 43 l.28 */
function difficulteDeLaPiste(s: EnJeu, proie: IdDeCompagnie, pisteur: Combatant, declaree: Difficulty): Difficulty {
  const cat = catalogueDu(s);
  const { skill } = testDeRegle(REGLE, 'pister', cat);
  const sense = [...pisteur.skills, ...pisteur.talents].some((x) => x.spec === 'odorat') ? 'odorat' as const : undefined;
  const parMembre = membresDebout(s, proie).map((c) => difficulteContre(c, { skill, sense }, undefined, declaree, cat));
  return DIFFICULTY_LADDER.find((d) => parMembre.includes(d)) ?? declaree;
}

/** Le jet du héros `h` au Test nommé `cle`, derrière la proie `proie` s'il la piste, tiré à l'insu de tous. */
function jeter(s: EnJeu, h: Combatant, cle: TestDe<typeof REGLE>, proie?: IdDeCompagnie): TestResult {
  const cat = catalogueDu(s);
  const { skill, difficulty: declaree } = testDeRegle(REGLE, cle, cat);
  const difficulty = proie ? difficulteDeLaPiste(s, proie, h, declaree) : declaree;
  return { ...jetEnSecret({ porteur: h.id, teste: { skill } }, cibleDe(effectiveTarget(h, { skill }, difficulty, undefined, cat)), cat), base: testValue(h, { skill }, undefined, cat) };
}

/** Le jet `jet` de pistage de la compagnie `id` la mène-t-il derrière la proie `proie` : réussi, ou, d'une proie avertie, l'emportant sur la
 *  Discrétion de son membre le moins discret (`opposerEnSecret`). Fait `piste` au journal. DSLF 118 l.65 */
export function jugerLaPiste(get: Get, id: IdDeCompagnie, proie: IdDeCompagnie, jet: TestResult | undefined): boolean {
  const s: EnJeu = get();
  const guetteur = avertie(s, id, proie) ? jeteur(s, proie, 'se-cacher', 'plusFaible') : undefined;
  const suivie = !!jet && (guetteur ? opposerEnSecret(jet, jeter(s, guetteur, 'se-cacher'), catalogueDu(s)) : !!jet.success);
  dire(get, id, proie, suivie ? 'suivie' : 'perdue');
  return suivie;
}

const dire = (get: Get, id: IdDeCompagnie, proie: IdDeCompagnie, issue: Extract<FaitDuTour, { genre: 'piste' }>['issue']): void =>
  void get().ecrireAuJournal({ sorte: 'tour', fait: { genre: 'piste', numero: get().tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), id), suivie: designeLaCompagnie(get(), proie), issue } });

/** Le Test de pistage de la compagnie `id`, tenue par un siège, derrière la proie `proie` : son étape s'ouvre, ou faux si nul n'y sait pister. */
export function ouvrirLaPiste(get: Get, set: SetFn, id: IdDeCompagnie, proie: IdDeCompagnie): boolean {
  const s: EnJeu = get();
  const cat = catalogueDu(s);
  const { skill, difficulty } = testDeRegle(REGLE, 'pister', cat);
  const etape = monoStep({
    id: `pistage-${id}-${proie}`, kind: 'pistage', label: dataLabel(designeLaCompagnie(s, proie).nom), difficulty: (h) => difficulteDeLaPiste(s, proie, h, difficulty), stake: derivedStake({ kind: 'regle', id: REGLE }, cat),
    test: { skill }, groupe: { membres: membresDebout(s, id) }, meta: { pistage: { compagnie: id, proie }, differeLaSuite: true },
  }, cat);
  if (!etape) return false;
  openSequence(get, set, { title: dataLabel(garanti(entreeDe('regles', REGLE, cat), REGLE, 'règle du pistage').label), purpose: 'test', steps: [etape] });
  return true;
}

/** Le jet de pistage de la compagnie `id`, derrière la proie `proie`, que mène l'IA, `undefined` si nul n'y sait pister. */
export function pisterEnSecret(s: EnJeu, id: IdDeCompagnie, proie: IdDeCompagnie): TestResult | undefined {
  const pisteur = jeteur(s, id, 'pister', 'meilleur');
  return pisteur && jeter(s, pisteur, 'pister', proie);
}
