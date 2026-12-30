/**
 * L'USAGE d'une arme et d'une protection EN COMBAT (MyEdO/game#738) : la première attaque portée avec l'arme, le premier
 * coup encaissé sous l'armure ou le bouclier, une fois par combat et par exemplaire (`BattleState.objetsUtilises`) ;
 * chaque munition tirée est un exemplaire. L'ouverture du combat, la première attaque et le premier coup encaissé révèlent
 * aussi le défaut des runes de l'objet (`revelerLesDefauts`). ADE II 21 l.210 ; DPG 33 l.51 ; ZI 48 l.31
 */
import type { Combatant, ItemInstance } from '../../engine/types';
import { isOutOfAction } from '../../engine/conditions';
import { piecesPorteesA, qualitesQuiServent } from '../../engine/pieceDArmure';
import { garanti } from '../../lib/garanti';
import { isHeld } from '../../engine/weaponLoad';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { entreeDeFait, faitDObjet } from '../../engine/faits';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { objetTenu } from '../../engine/items/gabarit';
import { detruireLArmeTenue } from '../../engine/items/lacher';
import { revelerLesDefauts, reveillerDOffice } from '../defautsDeRune';
import { aiDriven } from '../netOwnership';
import { objetsPoses } from '../monde/auras';
import { inBattleId } from '../monde/combatants';
import type { CombatHook, CombatHookCtx } from '../combatHooks';
import type { FragmentDeTables } from '../tablesPosees';
import { deSansFenetre } from '../testSansFenetre';
import { utiliserLObjetPorte } from '../triggeredEffects';

/** `porteur` use de chacun de ses `objets` dont la magie veille et qu'il n'a pas déjà utilisé dans ce combat. */
function utiliserEnCombat({ get, set, battle, sink }: CombatHookCtx, porteur: Combatant, objets: readonly ItemInstance[]): void {
  const utilises = (battle.objetsUtilises ??= []);
  for (const it of objets) {
    if (it.magieEndormie !== undefined || utilises.includes(it.uid)) continue;
    utilises.push(it.uid);
    for (const entree of utiliserLObjetPorte(get, set, porteur, it)) sink(entree, porteur);
  }
}

/** L'attaque brise l'arme épuisée, sinon tire en secret le dé qui l'épuise. ZI 48 l.31 */
const lArmeSEpuise: CombatHook = {
  id: 'epuisement-de-l-arme',
  phase: 'onAttackResolved',
  run: ({ self, weapon, objet, get, sink }) => {
    const cat = get().catalogue;
    const epuisement = entreeDe('trappings', objet?.trappingId, cat)?.epuisement;
    if (!self || !objet || !epuisement || !weapon) return;
    if (objet.epuisee) {
      detruireLArmeTenue(self, weapon, cat);
      sink(entreeDeFait(self, faitDObjet(self, objetTenu(objet), 'brisee')), self);
    } else if (deSansFenetre(epuisement.dice) <= epuisement.auPlus) {
      objet.epuisee = true;
      delete objet.onHitEffects;
      recomputeLoadout(self, cat);
    }
  },
};

const lArmeAttaque: CombatHook = {
  id: 'usage-de-l-arme',
  phase: 'onAttackResolved',
  run: (ctx) => {
    const { self, objet, munition, get, set, sink } = ctx;
    if (!self) return;
    if (objet) {
      utiliserEnCombat(ctx, self, [objet]);
      for (const entree of revelerLesDefauts(get, set, self, objet, 'attaque')) sink(entree, self);
    }
    if (munition) for (const entree of utiliserLObjetPorte(get, set, self, munition)) sink(entree, self);
  },
};

const laProtectionEncaisse: CombatHook = {
  id: 'usage-de-la-protection',
  phase: 'onHitTaken',
  run: (ctx) => {
    const { self, location, get, set, sink } = ctx;
    if (!self) return;
    const cat = get().catalogue;
    const encaissent = [
      ...(location ? piecesPorteesA(self, location, cat) : []),
      ...(self.items ?? []).filter((it) => it.shield && isHeld(self, it)),
    ];
    utiliserEnCombat(ctx, self, encaissent);
    for (const it of encaissent) for (const entree of revelerLesDefauts(get, set, self, it, 'coup')) sink(entree, self);
  },
};

/** Ceux que l'IA mène réveillent leurs runes capricieuses dès l'ouverture du combat, hors les héros d'un joueur. DPG 33 l.60 */
const lesRunesSeReveillent: CombatHook = {
  id: 'reveil-des-runes-capricieuses',
  phase: 'onCombatStart',
  run: ({ get, set, battle }) => {
    for (const { id, kind, aiControlled } of battle.combatants) {
      const c = garanti(inBattleId(get().battle, id), id, 'combattant');
      if ((kind === 'ennemi' || aiControlled) && aiDriven(get(), c) && !isOutOfAction(c, get().catalogue)) reveillerDOffice(get, set, c);
    }
  },
};

/** Les objets portés, tenus ou posés dans la scène agissent dès l'ouverture du combat. DPG 33 l.51 */
const lesRunesVeillent: CombatHook = {
  id: 'defauts-a-l-ouverture',
  phase: 'onCombatStart',
  run: ({ get, set, battle, sink }) => {
    const { catalogue: cat, scene, objetsAuSol } = get();
    const enEtat = battle.combatants.filter((c) => !isOutOfAction(c, cat));
    for (const c of enEtat) for (const it of c.items ?? []) {
      if (qualitesQuiServent(c, it, cat).length) for (const entree of revelerLesDefauts(get, set, c, it, 'combat')) sink(entree, c);
    }
    // DPG 34 l.265
    const temoin = enEtat.find((c) => c.kind === 'heros');
    const dites = temoin ? objetsPoses(scene, objetsAuSol, cat).flatMap(({ objet }) => revelerLesDefauts(get, set, temoin, objet, 'combat')) : [];
    for (const entree of dites) sink(entree);
    if (dites.length) set({ objetsAuSol: { ...objetsAuSol } });
  },
};

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = { crochetsDeCombat: [lArmeAttaque, lArmeSEpuise, laProtectionEncaisse, lesRunesSeReveillent, lesRunesVeillent] } satisfies FragmentDeTables;
