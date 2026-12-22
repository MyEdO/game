/**
 * LA CHASSE À L'HOMME (MyEdO/game#7467, plan `docs/plans/2026-12-22-chasseurs-de-primes.md`) : à la clôture du tour, chaque
 * compagnie au lieu d'un recherché dont elle porte la prime (`chassesDe`) le somme de se rendre ; il cède, fuit ou se bat ;
 * pris, ou tué au combat du tour, le mandat est rempli et la prime se touche au lieu qui l'affiche. DSLF 102 l.21-25 ;
 * DSLF 104 l.15-29
 */
import type { Get, Set as SetFn } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeCompagnie } from './designations';
import type { Jeu } from './etat';
import type { CascadeStep } from './pendings';
import type { BuiltCascadeStep } from './stepBrand';
import type { CascadeApplier } from './cascade';
import type { Combatant, EffectSource } from '../engine/types';
import type { FaitDuTour } from '../engine/journal';
import type { TestDe } from '../engine/ruleRefs';
import { avecLeDelit, rangDeGravite, sansMandat } from '../engine/justice';
import { testDeRegle } from '../engine/reglesChiffrees';
import { catalogueDu } from '../engine/catalogueDu';
import { formatMoney, fromBrass } from '../engine/money';
import { nomDe } from '../engine/nom';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { issueOpposee } from './cascade';
import { cloturer, comptePorteursDeSuite, MAIN_RENDUE, poserLObjectif } from './combatEffects';
import { compagnieParId, designeLaCompagnie, effectifDeLaCompagnie, enLice, membresDebout, placeDuHeros } from './compagnies';
import { ecrireLeCasier, remettreALaCompagnie } from './justiceFlow';
import { chassesDe, type Chasse } from './mandats';
import { monoStep, openSequence } from './rollSeam';
import { designeLeLieu } from './worldMap';

/** Ce que juge une paire d'étapes d'une chasse : la compagnie, l'objectif qu'elle porte, et le Test qui s'y oppose. */
export interface ActeDeChasse { chasseur: IdDeCompagnie; objectif: string; acte: 'sommation' | 'poursuite' }

/** La règle de la chasse, enjeu de ses Tests et source de leurs Tests nommés (`testDeRegle`). DSLF 104 l.15-20 */
const REGLE_DE_LA_CHASSE = { kind: 'regle', id: 'chasse-a-l-homme' } as const satisfies EffectSource;

/** La charge de la chasse `c` est-elle légère : aucune, ou un délit Modéré au plus. DSLF 104 l.17-19 (maison) */
const chargeLegere = ({ vise: { mandat } }: Chasse): boolean => mandat.gravite === undefined || rangDeGravite(mandat.gravite) <= rangDeGravite('modere');

/** La chasse que la compagnie `chasseur` joue ce tour, la mieux payée : en lice (`enLice`) au lieu d'une cible vivante, dont
 *  la compagnie n'attend pas déjà le combat (`Objective.mandat.refus`). */
function chasseDuTour(s: Jeu & CatalogueDeLaPartie, chasseur: IdDeCompagnie): Chasse | undefined {
  const c = compagnieParId(s, chasseur);
  if (!c?.position || !enLice(s, c)) return undefined;
  return chassesDe(s, chasseur).find(({ objectif, vise }) => {
    const sienne = compagnieParId(s, vise.compagnie);
    return !vise.cible.dead && sienne?.position?.lieu === c.position!.lieu && !(objectif.mandat.refus && enLice(s, sienne));
  });
}

const journaliser = (get: Get, { objectif, vise }: Chasse, chasseur: IdDeCompagnie, suite: Pick<Extract<FaitDuTour, { genre: 'chasse' }>, 'issue' | 'justice'>): void => void get().ecrireAuJournal({ sorte: 'tour', fait: {
  genre: 'chasse', numero: get().tourDeCampagne!.numero, chasseur: designeLaCompagnie(get(), chasseur), cible: { id: objectif.mandat.cible, nom: nomDe(vise.cible) }, ...suite,
} });

/** La paire d'étapes de l'acte `acte` de la chasse `c` : la compagnie qui chasse par le Test de groupe de ses membres debout,
 *  puis sa cible, seule. LDB 12 l.187-206 */
function paireDeLaChasse(s: Jeu & CatalogueDeLaPartie, { objectif, vise }: Chasse, chasseur: IdDeCompagnie, acte: ActeDeChasse['acte'], tests: readonly [TestDe<'chasse-a-l-homme'>, TestDe<'chasse-a-l-homme'>]): BuiltCascadeStep[] {
  const cat = catalogueDu(s);
  return ([[tests[0], designeLaCompagnie(s, chasseur).nom, membresDebout(s, chasseur)], [tests[1], nomDe(vise.cible), [vise.cible]]] as const).map(([cle, nom, membres], i) => {
    const test = testDeRegle('chasse-a-l-homme', cle, cat);
    return garanti(monoStep({
      id: `${objectif.id}-${chasseur}-${acte}-${i}`, kind: 'chasse', label: dataLabel(nom), difficulty: test.difficulty, stake: derivedStake(REGLE_DE_LA_CHASSE, cat),
      test: { skill: test.skill }, groupe: { membres: [...membres] }, meta: { chasse: { chasseur, objectif: objectif.id, acte }, differeLaSuite: true },
    }, cat), objectif.id, 'Test de la chasse');
  });
}

/** Les chasses du tour, l'une après l'autre, des compagnies `chasseurs` (toutes, par défaut) : la cible sommée
 *  de se rendre, à la porte des jets (`openSequence`), Très difficile hors de termes favorables (`chargeLegere`) ; à terre sans compagnon debout,
 *  prise sans jet ; à terre, ses compagnons se battent. Les suivantes sont confiées à sa suite (`cloturer`). DSLF 104 l.17-19 */
export function chasserLeTour(get: Get, set: SetFn, chasseurs: readonly IdDeCompagnie[] = get().compagnies.map((c) => c.id)): void {
  const [chasseur, ...reste] = chasseurs;
  if (chasseur === undefined) return;
  const s = get();
  const chasse = chasseDuTour(s, chasseur);
  const avant = comptePorteursDeSuite(s);
  if (chasse) {
    const { cible, compagnie } = chasse.vise;
    const debout = membresDebout(s, compagnie);
    if (debout.some((h) => h.id === cible.id)) {
      openSequence(get, set, {
        title: garanti(entreeDe('regles', REGLE_DE_LA_CHASSE.id, catalogueDu(s)), REGLE_DE_LA_CHASSE.id, 'règle de la chasse').label, purpose: 'test',
        steps: paireDeLaChasse(s, chasse, chasseur, 'sommation', [chargeLegere(chasse) ? 'sommer-sous-termes-favorables' : 'sommer', 'refuser-de-se-rendre']),
      });
    } else if (debout.length) refuser(get, set, chasse, chasseur);
    else remplirLeMandat(get, set, chasse, chasseur);
  }
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'chasserLeTour', chasseurs: reste }]);
}

/** La cible de la chasse `c` se battra : `Objective.mandat.refus`. DSLF 104 l.17 */
function refuser(get: Get, set: SetFn, c: Chasse, chasseur: IdDeCompagnie): void {
  set((s: Jeu) => ({ objectives: s.objectives.map((o) => (o === c.objectif ? { ...c.objectif, mandat: { ...c.objectif.mandat, refus: true as const } } : o)) }));
  journaliser(get, c, chasseur, { issue: 'refus' });
}

/** Juge à son étape `step` l'acte d'une chasse, au second de ses deux Tests (`issueOpposee`) : la sommation gagnée, ou la
 *  poursuite, la cible est prise (`remplirLeMandat`) ; la sommation perdue, à charge légère la cible fuit et la poursuite
 *  s'ouvre, sinon elle se bat (`refuser`) ; la poursuite perdue, elle s'enfuit (`fuir`). DSLF 104 l.17-19 */
export function jugerLaChasse(get: Get, set: SetFn, step: CascadeStep, ctx: Parameters<CascadeApplier>[4], fuir: (compagnie: IdDeCompagnie) => void): ReturnType<CascadeApplier> {
  const paire = ctx.steps[ctx.index - 1];
  const { chasseur, objectif, acte } = garanti(step.meta?.chasse, step.id, 'acte de la chasse');
  if (paire?.meta?.chasse?.objectif !== objectif || paire.meta.chasse.chasseur !== chasseur || paire.meta.chasse.acte !== acte) return undefined;
  const s = get();
  const chasse = garanti(chassesDe(s, chasseur).find((c) => c.objectif.id === objectif), objectif, 'chasse en cours');
  if (issueOpposee(paire, step, catalogueDu(s)).winner === 'attaquant') remplirLeMandat(get, set, chasse, chasseur);
  else if (acte === 'poursuite') {
    journaliser(get, chasse, chasseur, { issue: 'fuite' });
    fuir(chasse.vise.compagnie);
  } else if (chargeLegere(chasse)) return { insert: paireDeLaChasse(s, chasse, chasseur, 'poursuite', ['poursuivre', 'fuir']) };
  else refuser(get, set, chasse, chasseur);
  return undefined;
}

/** Le recherché `cible` est-il le dernier vivant du groupe engagé. MyEdO/game#7420 (maison) */
const dernierDuGroupe = (s: Jeu, cible: Combatant): boolean => placeDuHeros(s, cible.id)?.ou === 'groupe' && !s.party.some((h) => h.id !== cible.id && !h.dead);

/** Remplit le mandat de la chasse `c` de la compagnie `chasseur` : l'objectif devient celui de toucher la prime, due selon
 *  que la cible vit, au lieu du mandat ; prise vivante, plus aucun mandat ne court contre elle, elle répond du délit qu'il
 *  porte, ou est remise à la compagnie qui paie. Tuée quand elle était due vivante, la prime est perdue. Rien contre le dernier
 *  vivant du groupe. DSLF 102 l.21-25 ; DSLF 104 l.24 */
function remplirLeMandat(get: Get, set: SetFn, c: Chasse, chasseur: IdDeCompagnie): void {
  const s = get();
  const { objectif, vise: { cible, mandat } } = c;
  if (!cible.dead && dernierDuGroupe(s, cible)) return;
  const prime = cible.dead ? mandat.mort : mandat.vivant;
  const justice = mandat.poseur === undefined ? { justice: true as const } : {};
  if (prime === undefined) return journaliser(get, c, chasseur, { issue: 'perdu', ...justice });
  const { mandat: _mandat, ...reste } = objectif;
  poserLObjectif(get, set, {
    ...reste, titre: t('mandat.toucher', { nom: nomDe(cible) }), montantAuSolde: prime, quand: { kind: 'position', lieu: { lieu: { id: mandat.lieu } } },
    text: t('mandat.toucher.recit', { nom: nomDe(cible), montant: formatMoney(fromBrass(prime)), lieu: designeLeLieu(s.worldMap, mandat.lieu).nom }),
  });
  journaliser(get, c, chasseur, cible.dead ? { issue: 'mort' } : { issue: 'pris', ...justice });
  if (cible.dead) return;
  const { gravite } = mandat;
  ecrireLeCasier(get, set, cible, (casier) => (gravite ? avecLeDelit(sansMandat(casier), gravite) : sansMandat(casier)));
  if (objectif.poseur !== undefined && compagnieParId(s, objectif.poseur)) remettreALaCompagnie(get, set, cible.id, objectif.poseur);
}

/** Les mandats que remplit l'issue d'un combat du tour : contre chaque membre du camp `vaincu`, mort au combat ou vivant, la
 *  première compagnie du camp `vainqueur` qui le chasse (`remplirLeMandat`) ; `mortsAvant` : ceux qui l'étaient avant.
 *  DSLF 104 l.20-29 */
export function remplirAuCombat(get: Get, set: SetFn, vainqueur: readonly IdDeCompagnie[], vaincu: readonly IdDeCompagnie[], mortsAvant: ReadonlySet<string>): void {
  for (const { id } of vaincu.flatMap((v) => effectifDeLaCompagnie(get(), v))) {
    if (mortsAvant.has(id)) continue;
    const s = get();
    const [prise] = vainqueur.flatMap((chasseur) => chassesDe(s, chasseur).filter((c) => c.vise.cible.id === id).map((chasse) => ({ chasse, chasseur })));
    if (prise) remplirLeMandat(get, set, prise.chasse, prise.chasseur);
  }
}
