/**
 * LA CHASSE À L'HOMME (MyEdO/game#7467, plan `docs/plans/2026-12-22-chasseurs-de-primes.md`) : à la clôture du tour, chaque
 * compagnie au lieu d'un recherché dont elle porte la prime (`chassesDe`) le somme de se rendre ; il cède, fuit ou se bat ;
 * pris, ou tué au combat du tour, le mandat est rempli et la prime se touche au lieu qui l'affiche. S'il se cache
 * (`Compagnie.cachee`), elle se renseigne au lieu du mandat, puis le piste à sa cachette (plan
 * `docs/plans/2026-12-22-cibles-cachees.md`). DSLF 102 l.21-25 ; DSLF 104 l.7-29
 */
import type { Get, Set as SetFn } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeCompagnie } from './designations';
import type { Jeu } from './etat';
import type { CascadeStep } from './pendings/cascade';
import type { Cloture } from './pendings/cloture';
import type { BuiltCascadeStep } from './stepBrand';
import type { CascadeApplier } from './cascade';
import type { Combatant, EffectSource } from '../engine/types';
import type { FaitDuTour } from '../engine/journal';
import { effetAgit } from '../engine/suspension';
import { qualitesQuiServent } from '../engine/pieceDArmure';
import type { TestDe } from '../engine/ruleRefs';
import { avecLeDelit, rangDeGravite, sansMandat } from '../engine/justice';
import { testDeRegle } from '../engine/reglesChiffrees';
import { catalogueDu } from '../engine/catalogueDu';
import { groupePoursuivant } from '../engine/weaponGroup';
import { reecrireFlow } from '../engine/marcheDuFlux';
import { attackTestOf, combatValue } from '../engine/modeDeCombat';
import { testValue, type TestDesigne } from '../engine/skills';
import { formatMoney, fromBrass } from '../engine/money';
import { nomDe } from '../engine/nom';
import { findTableEntry } from '../engine/tables';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { issueOpposee } from './jetDeLEtape';
import { cloturer, comptePorteursDeSuite } from './effets/suites';
import { entreesDeLEmission } from './effets/journal';
import { MAIN_RENDUE } from './effets/marche';
import { poserLObjectif } from './effets/objectifs';
import { emitCombatEvent } from './combatEvents';
import {
  avecLaCompagnie,
  compagnieDeLaPlace,
  compagnieParId,
  designeLaCompagnie,
  effectifDeLaCompagnie,
  enLice,
  membresDebout,
  placeDuHeros,
} from './compagnies';
import { ecrireLeCasier, remettreALaCompagnie } from './justiceFlow';
import { chassesDe, lieuDeLaTraque, recitDuMandat, type Chasse } from './mandats';
import { jouerLaRangee } from './rangeesDeTable';
import { tenuParUnSiege } from './coureurs';
import { ouvrirLaPoursuite } from './pursuitFlow';
import { choiceStep, monoStep, openSequence } from './rollSeam';
import { displayStep } from './etapesSansTest';
import { jetSurfaced } from './sieges';
import { designeLeLieu } from './worldMap';

/** Ce que juge une paire d'étapes d'une chasse : la compagnie, l'objectif qu'elle porte, et le Test qui s'y oppose ; `encore`,
 *  les poursuivants dont l'occasion suit. */
export interface ActeDeTraque { chasseur: IdDeCompagnie; objectif: string; acte: 'piste' | 'sommation' | 'poursuite' | 'reddition'; encore?: string[] }

/** Mène hors d'atteinte la compagnie d'un recherché qui a semé ses chasseurs. */
type Fuir = (compagnie: IdDeCompagnie) => void;

/** L'avance d'un recherché qui prend la fuite devant ses chasseurs. LDB 15 l.90 (maison) */
const DISTANCE_DE_LA_FUITE = 4;

/** La règle de la chasse, enjeu de ses Tests et source de leurs Tests nommés (`testDeRegle`). DSLF 104 l.15-20 */
const REGLE_DE_LA_CHASSE = { kind: 'regle', id: 'chasse-a-l-homme' } as const satisfies EffectSource;

/** La charge de la chasse `c` est-elle légère : aucune, ou un délit Modéré au plus. DSLF 104 l.17-19 (maison) */
const chargeLegere = ({ vise: { mandat } }: Chasse): boolean => mandat.gravite === undefined || rangDeGravite(mandat.gravite) <= rangDeGravite('modere');

/** La table des actes contre un recherché caché, lue par le rang de l'acte : se renseigner, puis pister. DSLF 104 l.7-13 */
const TABLE_DE_LA_PISTE = 'piste-d-un-recherche';

/** La rangée de `TABLE_DE_LA_PISTE` que joue la chasse `c`, ses Tests face à la cible : la piste d'une cible blessée se suit au contexte `pisteDeBlesse`. LDB 43 l.204 */
const rangeeDeLaPiste = (s: CatalogueDeLaPartie, { objectif, vise: { cible } }: Chasse) => {
  const rangee = findTableEntry(findEffectTableById(TABLE_DE_LA_PISTE, catalogueDu(s)).entries, objectif.mandat.piste ? 2 : 1);
  const blesse = objectif.mandat.piste && cible.wounds.current < cible.wounds.max;
  return { ...rangee, ...(rangee.consequence ? { consequence: reecrireFlow(rangee.consequence, (n) => (n.kind === 'test' ? { ...n, test: { ...n.test, autrePartie: cible.id, ...(blesse ? { contexte: 'pisteDeBlesse' as const } : {}) } } : n)) } : {}) }; // MDG 53 l.34
};

/** La chasse que la compagnie `chasseur` joue ce tour, la mieux payée : en lice (`enLice`) au lieu où elle se joue
 *  (`lieuDeLaTraque`), contre une cible vivante dont la compagnie n'attend pas déjà le combat (`Objective.mandat.refus`). */
function chasseDuTour(s: Jeu & CatalogueDeLaPartie, chasseur: IdDeCompagnie): Chasse | undefined {
  const c = compagnieParId(s, chasseur);
  if (!c?.position || !enLice(s, c)) return undefined;
  return chassesDe(s, chasseur).find((chasse) => {
    const { objectif, vise } = chasse;
    return !vise.cible.dead && lieuDeLaTraque(s, chasse) === c.position!.lieu && !(objectif.mandat.refus && enLice(s, compagnieParId(s, vise.compagnie)!));
  });
}

const journaliser = (get: Get, { objectif, vise }: Chasse, chasseur: IdDeCompagnie, suite: Pick<Extract<FaitDuTour, { genre: 'chasse' }>, 'issue' | 'justice'>): void => void get().ecrireAuJournal({ sorte: 'tour', fait: {
  genre: 'chasse', numero: get().tourDeCampagne!.numero, chasseur: designeLaCompagnie(get(), chasseur), cible: { id: objectif.mandat.target, nom: nomDe(vise.cible) }, ...suite,
} });

/** Le titre des séquences d'une chasse : le nom de sa règle. */
const titreDeLaChasse = (s: Jeu & CatalogueDeLaPartie) => dataLabel(garanti(entreeDe('regles', REGLE_DE_LA_CHASSE.id, catalogueDu(s)), REGLE_DE_LA_CHASSE.id, 'règle de la chasse').label);

/** La paire d'étapes de l'acte `acte` de la chasse `c` : la compagnie qui chasse par le Test de groupe de ses membres debout,
 *  puis sa cible, seule ; `lances`, les poursuivants qui ont chacun leur occasion, la jouent l'un après l'autre.
 *  LDB 12 l.187-206 ; CRB 032 l.126 */
function paireDeLaChasse(s: Jeu & CatalogueDeLaPartie, { objectif, vise }: Chasse, chasseur: IdDeCompagnie, acte: ActeDeTraque['acte'], tests: readonly [TestDe<'chasse-a-l-homme'>, TestDe<'chasse-a-l-homme'>], lances?: readonly string[]): BuiltCascadeStep[] {
  const cat = catalogueDu(s);
  const [seul, ...encore] = lances ?? [];
  const debout = membresDebout(s, chasseur);
  return ([[tests[0], designeLaCompagnie(s, chasseur).nom, seul === undefined ? debout : debout.filter((h) => h.id === seul)], [tests[1], nomDe(vise.cible), [vise.cible]]] as const).map(([cle, nom, membres], i) => {
    const test = testDeRegle('chasse-a-l-homme', cle, cat);
    return garanti(monoStep({
      id: `${objectif.id}-${chasseur}-${acte}-${seul === undefined ? '' : `${seul}-`}${i}`, kind: 'traque', label: dataLabel(nom), difficulty: test.difficulty, stake: derivedStake(REGLE_DE_LA_CHASSE, cat),
      test: { skill: test.skill }, groupe: { membres: [...membres] }, meta: { traque: { chasseur, objectif: objectif.id, acte, ...(encore.length ? { encore } : {}) }, differeLaSuite: true, ...(i ? { subi: true } : {}) },
    }, cat), objectif.id, 'Test de la chasse');
  });
}

/** Les chasses du tour, l'une après l'autre, des compagnies `chasseurs` (toutes, par défaut) : cachée, la cible est cherchée
 *  par la rangée de l'acte (`TABLE_DE_LA_PISTE`), que porte le premier membre debout pour sa compagnie ; en vue, sommée
 *  de se rendre, à la porte des jets (`openSequence`), Très difficile hors de termes favorables (`chargeLegere`) ; à terre sans compagnon debout,
 *  prise sans jet ; à terre, ses compagnons se battent. Les suivantes sont confiées à sa suite (`cloturer`). DSLF 104 l.7-19 */
export function chasserLeTour(get: Get, set: SetFn, chasseurs: readonly IdDeCompagnie[] = get().compagnies.map((c) => c.id)): void {
  const [chasseur, ...reste] = chasseurs;
  if (chasseur === undefined) return;
  const s = get();
  const chasse = chasseDuTour(s, chasseur);
  const avant = comptePorteursDeSuite(s);
  if (chasse) {
    const { cible, compagnie } = chasse.vise;
    const debout = membresDebout(s, compagnie);
    if (compagnieParId(s, compagnie)!.cachee) {
      const label = dataLabel(garanti(rangeeDeLaPiste(s, chasse).label, TABLE_DE_LA_PISTE, 'libellé de l’acte'));
      openSequence(get, set, { title: label, purpose: 'sequence', steps: [displayStep({
        id: `${chasse.objectif.id}-${chasseur}-piste`, kind: 'traque', label, actorId: membresDebout(s, chasseur)[0].id, meta: { traque: { chasseur, objectif: chasse.objectif.id, acte: 'piste' }, differeLaSuite: true },
      })] });
    } else if (debout.some((h) => h.id === cible.id)) {
      openSequence(get, set, {
        title: titreDeLaChasse(s), purpose: 'test',
        steps: paireDeLaChasse(s, chasse, chasseur, 'sommation', [chargeLegere(chasse) ? 'sommer-sous-termes-favorables' : 'sommer', 'refuser-de-se-rendre']),
      });
    } else if (debout.length) refuser(get, set, chasse, chasseur);
    else remplirLeMandat(get, set, chasse, chasseur);
  }
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'chasserLeTour', chasseurs: reste }]);
}

/** La chasse de la compagnie `chasseur` que porte l'objectif `objectif`. */
const chasseEnCours = (s: Jeu, chasseur: IdDeCompagnie, objectif: string): Chasse =>
  garanti(chassesDe(s, chasseur).find((c) => c.objectif.id === objectif), objectif, 'chasse en cours');

/** Joue la rangée de la piste (`rangeeDeLaPiste`) de la chasse `objectif`, au nom de la compagnie `chasseur`. DSLF 104 l.7-13 */
function jouerLaPiste(get: Get, set: SetFn, chasseur: IdDeCompagnie, objectif: string): void {
  const s = get();
  const membres = membresDebout(s, chasseur);
  s.ecrireAuJournal(jouerLaRangee(get, set, rangeeDeLaPiste(s, chasseEnCours(s, chasseur, objectif)), membres, { referent: membres[0].id }));
}

/** Réécrit l'objectif de la chasse `c` par `patch`. */
const reecrireLaChasse = (set: SetFn, { objectif }: Chasse, patch: Partial<Chasse['objectif']>): void =>
  set((s: Jeu) => ({ objectives: s.objectives.map((o) => (o === objectif ? { ...objectif, ...patch } : o)) }));

/** L'op `pister` du héros `heroId` : la chasse que sa compagnie joue ce tour (`chasseDuTour`) avance d'un pas contre une
 *  cible cachée (`Compagnie.cachee`) ; sa cachette connue (`Objective.mandat.piste`), puis elle en est débusquée, ce que
 *  dit l'objectif (`recitDuMandat`). Rien sans telle chasse, ni de qui ne laisse aucune trace. DSLF 104 l.7-13 */
export function avancerLaPiste(get: Get, set: SetFn, heroId: string): void {
  const s = get();
  const place = placeDuHeros(s, heroId);
  if (!place) return;
  const chasseur = compagnieDeLaPlace(s, place);
  const chasse = chasseDuTour(s, chasseur);
  if (!chasse) return;
  const sienne = compagnieParId(s, chasse.vise.compagnie)!;
  if (!sienne.cachee || !sienne.position) return;
  if (effectifDeLaCompagnie(s, sienne.id).some((h) => effetAgit(h, 'sans-trace') || h.items?.some((it) => qualitesQuiServent(h, it, s.catalogue).some(({ caps }) => caps?.sansTrace)))) return journaliser(get, chasse, chasseur, { issue: 'sansTrace' }); // VDM 39 l.275 ; VDM 78 l.35
  const { objectif } = chasse;
  if (objectif.mandat.piste) {
    set({ compagnies: avecLaCompagnie(s.compagnies, sienne.id, ({ cachee: _cachee, ...c }) => c) });
    reecrireLaChasse(set, chasse, { texte: recitDuMandat(get(), chasse.vise) });
    journaliser(get, chasse, chasseur, { issue: 'debusque' });
    get().ecrireAuJournal(entreesDeLEmission(get, set, (sink) => emitCombatEvent('onProieTrouvee', { get, set, battle: null, audience: membresDebout(get(), chasseur), sink })));
    return;
  }
  reecrireLaChasse(set, chasse, { mandat: { ...objectif.mandat, piste: true }, texte: recitDuMandat(s, chasse.vise, true) });
  journaliser(get, chasse, chasseur, { issue: 'piste' });
}

/** La cible de la chasse `c` se battra : `Objective.mandat.refus`. DSLF 104 l.17 */
function refuser(get: Get, set: SetFn, c: Chasse, chasseur: IdDeCompagnie): void {
  reecrireLaChasse(set, c, { mandat: { ...c.objectif.mandat, refus: true } });
  journaliser(get, c, chasseur, { issue: 'refus' });
}

/** Le Test du chasseur `h` à la poursuite : celui de l'arme qu'il porte d'un Groupe qui y sert (`groupePoursuivant`), quand il
 *  y vaut mieux que le Test de Mouvement de la règle. DSLF 104 l.19 (maison) */
function testDuChasseur(h: Combatant, cat: Catalogue): TestDesigne | undefined {
  const entrave = h.weapons.find((w) => groupePoursuivant(groupeDeLArme(w, cat), cat));
  return entrave && combatValue(h, 'distance', entrave, cat) > testValue(h, testDeRegle('poursuite', 'a-pied', cat), undefined, cat)
    ? attackTestOf(h, entrave, 'distance', { cat }) : undefined;
}

/** Le recherché de la chasse `c` s'enfuit (`fuir`). DSLF 104 l.17 */
function semer(get: Get, c: Chasse, chasseur: IdDeCompagnie, fuir: Fuir): void {
  journaliser(get, c, chasseur, { issue: 'fuite' });
  fuir(c.vise.compagnie);
}

/** Juge la poursuite d'un recherché : semés, ses chasseurs le perdent (`semer`), sauf l'occasion de ceux qui ont continué
 *  seuls ; rejoint, il se rend ou se bat au choix du siège
 *  qui le tient ; sans siège, ou dernier vivant du groupe dû à un poseur (`dernierDuGroupe`), il se bat (`refuser`). DSLF 104 l.17 ; LDB 15 l.94 ; CRB 032 l.126 */
export function jugerLaTraque(get: Get, set: SetFn, { chasseur, objectif, verdict }: Extract<Cloture, { verbe: 'jugerLaTraque' }>, fuir: Fuir): void {
  const s = get();
  const chasse = chasseEnCours(s, chasseur, objectif);
  const { cible } = chasse.vise;
  const lances = verdict.abandonnes.flatMap((x) => x.face ?? []);
  if (!verdict.rejoints && lances.length) return void openSequence(get, set, { title: titreDeLaChasse(s), purpose: 'sequence', steps: paireDeLaChasse(s, chasse, chasseur, 'poursuite', ['poursuivre', 'fuir'], lances) });
  if (!verdict.rejoints) return semer(get, chasse, chasseur, fuir);
  if (!jetSurfaced(s, cible) || dernierDuGroupe(s, chasse.vise)) return refuser(get, set, chasse, chasseur);
  openSequence(get, set, {
    title: titreDeLaChasse(s), purpose: 'sequence',
    steps: [garanti(choiceStep({
      id: `${objectif}-${chasseur}-reddition`, kind: 'traque', label: t('step.recherche.rejoint', { nom: nomDe(cible) }), actorId: cible.id,
      options: [{ key: 'seRendre', label: t('opt.recherche.seRendre') }, { key: 'seBattre', label: t('opt.recherche.seBattre') }],
      meta: { traque: { chasseur, objectif, acte: 'reddition' }, differeLaSuite: true },
    }), objectif, 'choix du recherché rejoint')],
  });
}

/** Juge à son étape `step` l'acte d'une chasse : la piste, par sa rangée (`jouerLaPiste`) ; le choix du recherché rejoint
 *  (`jugerLaTraque`) ; au second de ses deux Tests (`issueOpposee`), la sommation gagnée, ou la poursuite, la cible est prise
 *  (`remplirLeMandat`) ; la sommation perdue, à charge légère la cible fuit, sinon elle se bat (`refuser`) ; la poursuite
 *  perdue, elle s'enfuit (`semer`). La fuite se joue à la poursuite de la règle (`ouvrirLaPoursuite`), à l'avance confortable
 *  du livre, quand un siège tient un coureur, sinon par ses deux Tests opposés. DSLF 104 l.17-19 ; LDB 15 l.90 (maison) */
export function jugerLaChasse(get: Get, set: SetFn, step: CascadeStep, ctx: Parameters<CascadeApplier>[4], fuir: Fuir): ReturnType<CascadeApplier> {
  const { chasseur, objectif, acte, encore } = garanti(step.meta?.traque, step.id, 'acte de la chasse');
  if (acte === 'piste') return void jouerLaPiste(get, set, chasseur, objectif);
  if (acte === 'reddition') return void (step.chosen === 'seRendre' ? remplirLeMandat : refuser)(get, set, chasseEnCours(get(), chasseur, objectif), chasseur);
  const paire = ctx.steps[ctx.index - 1];
  if (paire?.meta?.traque?.objectif !== objectif || paire.meta.traque.chasseur !== chasseur || paire.meta.traque.acte !== acte || paire.meta.traque.encore?.length !== encore?.length) return undefined;
  const s = get();
  const chasse = chasseEnCours(s, chasseur, objectif);
  if (issueOpposee(paire, step, catalogueDu(s)).winner === 'attaquant') remplirLeMandat(get, set, chasse, chasseur);
  else if (acte === 'poursuite' && encore) return { insert: paireDeLaChasse(s, chasse, chasseur, 'poursuite', ['poursuivre', 'fuir'], encore) };
  else if (acte === 'poursuite') semer(get, chasse, chasseur, fuir);
  else if (chargeLegere(chasse)) {
    const fuyards = [{ id: chasse.vise.cible.id }];
    const poursuivants = membresDebout(s, chasseur).map((h) => ({ id: h.id, teste: testDuChasseur(h, catalogueDu(s)) }));
    if (tenuParUnSiege(s, {}, [...fuyards, ...poursuivants])) return void ouvrirLaPoursuite(get, set, { fuyards, poursuivants, distance: DISTANCE_DE_LA_FUITE, suite: { verbe: 'jugerLaTraque', chasseur, objectif } });
    return { insert: paireDeLaChasse(s, chasse, chasseur, 'poursuite', ['poursuivre', 'fuir']) };
  } else refuser(get, set, chasse, chasseur);
  return undefined;
}

/** Le recherché `cible`, que le mandat remet à la compagnie de son poseur, est-il le dernier vivant du groupe engagé.
 *  MyEdO/game#7658 (maison) */
const dernierDuGroupe = (s: Jeu, { cible, mandat }: Chasse['vise']): boolean => mandat.poseur !== undefined && placeDuHeros(s, cible.id)?.ou === 'groupe' && !s.party.some((h) => h.id !== cible.id && !h.dead);

/** Remplit le mandat de la chasse `c` de la compagnie `chasseur` : l'objectif devient celui de toucher la prime, due selon
 *  que la cible vit, au lieu du mandat ; prise vivante, plus aucun mandat ne court contre elle, elle répond du délit qu'il
 *  porte, ou est remise à la compagnie qui paie. Tuée quand elle était due vivante, la prime est perdue. Rien contre le dernier
 *  vivant du groupe dû à un poseur (`dernierDuGroupe`). DSLF 102 l.21-25 ; DSLF 104 l.24 */
function remplirLeMandat(get: Get, set: SetFn, c: Chasse, chasseur: IdDeCompagnie): void {
  const s = get();
  const { objectif, vise: { cible, mandat } } = c;
  if (!cible.dead && dernierDuGroupe(s, c.vise)) return;
  const prime = cible.dead ? mandat.mort : mandat.vivant;
  const justice = mandat.poseur === undefined ? { justice: true as const } : {};
  if (prime === undefined) return journaliser(get, c, chasseur, { issue: 'perdu', ...justice });
  const { mandat: _mandat, ...reste } = objectif;
  poserLObjectif(get, set, {
    ...reste, titre: t('mandat.toucher', { nom: nomDe(cible) }), montantAuSolde: prime, when: { kind: 'position', lieu: { lieu: { id: mandat.lieu } } },
    texte: t('mandat.toucher.recit', { nom: nomDe(cible), montant: formatMoney(fromBrass(prime)), lieu: designeLeLieu(s.worldMap, mandat.lieu).nom }),
  });
  journaliser(get, c, chasseur, cible.dead ? { issue: 'mort' } : { issue: 'pris', ...justice });
  if (cible.dead) return;
  const { gravite } = mandat;
  ecrireLeCasier(get, set, cible, (casier) => (gravite ? avecLeDelit(sansMandat(casier), { gravite }) : sansMandat(casier)));
  if (objectif.poseur !== undefined && compagnieParId(s, objectif.poseur)) remettreALaCompagnie(get, set, cible.id, objectif.poseur);
}

/** Les mandats que remplit l'issue d'un combat du tour : contre chaque membre du camp `vaincu`, mort au combat ou vivant, la
 *  première compagnie du camp `vainqueur` qui le chasse (`remplirLeMandat`), sauf contre `epargnes` : les morts d'avant lui, et ceux qui
 *  l'ont fui. DSLF 104 l.17-29 */
export function remplirAuCombat(get: Get, set: SetFn, vainqueur: readonly IdDeCompagnie[], vaincu: readonly IdDeCompagnie[], epargnes: ReadonlySet<string>): void {
  for (const { id } of vaincu.flatMap((v) => effectifDeLaCompagnie(get(), v))) {
    if (epargnes.has(id)) continue;
    const s = get();
    const [prise] = vainqueur.flatMap((chasseur) => chassesDe(s, chasseur).filter((c) => c.vise.cible.id === id).map((chasse) => ({ chasse, chasseur })));
    if (prise) remplirLeMandat(get, set, prise.chasse, prise.chasseur);
  }
}
