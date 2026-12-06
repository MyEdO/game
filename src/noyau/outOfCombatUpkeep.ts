/** LDB 13 l.45-47 */
import type { Combatant } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { TriggeredEffect } from '../engine/flowCore';
import { flowHasTest, flowLitLeRoundDeCombat, spellOps } from '../engine/flowCore';
import {
  endOfRound,
  bleedDeathRoll,
  tickDeath,
  inDeathCondition,
  sourceDeLEtat,
  COND,
} from '../engine/conditions';
import { fateSaveOrDie } from '../engine/fortune';
import { t } from '../i18n';
import { battleRng } from './battleRng';
import { journaliser } from './combatLog';
import { touchActors } from './combatOrParty';
import { comptePorteursDeSuite, confierLaSuite, drainPendingLog, MAIN_RENDUE, type SignalDeSuite } from './combatEffects';
import { applyTriggeredEffects, sourcesDEtats } from './triggeredEffects';
import { betesHorsRencontre, porteurParId } from './monde/combatants';
import { jouerLesFinsDEffet } from './combat/triggeredTest';
import { reserveSoumiseALEntretien } from './compagnies';
import { ficheGardee, fichesGardees } from './monde/sceneNpc';
import { hebergerLePnjGarde } from './combatPlacement';
import { libererLesPnjsHeberges } from './cascade';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { Get, Set } from './flowTypes';
import { nomDe } from '../engine/nom';
import { TIME_COST } from '../engine/timeCost';
import { ligneDeTexte, type EntreeDuJournal } from '../engine/journal';

interface EffetDEtatEnFinDeRound {
  effet: TriggeredEffect;
  stacks: number;
}

interface EntretienDuPorteur {
  avecAgonie: boolean;
  effetsRestants?: EffetDEtatEnFinDeRound[];
}

/** Un porteur des Rounds écoulés : un héros du groupe ou de la réserve soumise à l'entretien, ou la fiche gardée d'un PNJ
 *  sous sa scène (`sceneId`). */
interface PorteurDesRounds {
  id: string;
  sceneId?: string;
}

export interface RepriseEntretienDesRounds {
  rounds: number;
  porteurs: PorteurDesRounds[];
  index: number;
  roundActif: boolean;
  entretien?: EntretienDuPorteur;
}

function effetsDEtatEnFinDeRound(c: Combatant): EffetDEtatEnFinDeRound[] {
  return sourcesDEtats(c).flatMap(({ effects, stacks }) =>
    effects.filter((effet) => effet.trigger === 'onRoundEnd').map((effet) => ({ effet, stacks: stacks ?? 1 })));
}

function infligeDesDegats({ effet }: EffetDEtatEnFinDeRound): boolean {
  return spellOps(effet.flow, 'target').some((op) => op.op === 'wounds');
}

/** Sans péril (agonie ou dégâts), un effet ne joue hors combat que s'il porte un Test ou dit sa conduite hors des Rounds
 *  de combat (Condition `roundDeCombat`). #1877 ; #6156 */
function joueSansPeril({ effet }: EffetDEtatEnFinDeRound): boolean {
  return flowHasTest(effet.flow) || flowLitLeRoundDeCombat(effet.flow);
}

/** `c` porte-t-il une durée en Rounds que `tickDurations` décompte ? */
function porteUneDureeEnRounds(c: Combatant): boolean {
  return (c.activeEffects ?? []).some((e) => !e.awaitingExtension && e.duration.scale === 'rounds')
    || c.conditions.some((x) => x.roundsLeft != null)
    || (c.castPenalties ?? []).some((p) => p.roundsLeft != null)
    || c.focus?.roundsLeft != null;
}

function faitPasserUnRound(c: Combatant): boolean {
  return (c.activeEffects ?? []).some((e) => !e.awaitingExtension && e.opsPerRound != null) || porteUneDureeEnRounds(c);
}

function direLEntretien(get: Get, set: Set, c: Combatant, lignes: readonly EntreeDuJournal[]): void {
  journaliser(get, set, [...lignes, ...drainPendingLog(get, set).map((event) => event.entree)], 'etat', { actorId: c.id });
}

/** LDB 16 l.105 ; LDB 18 l.15, l.34 */
function traiterLAgonie(c: Combatant, catalogue: Catalogue): EntreeDuJournal[] {
  const { died, log } = bleedDeathRoll(c, battleRng(), catalogue);
  const lignes = died ? log : [...log, ...tickDeath(c, catalogue)];
  if (!died && !inDeathCondition(c, catalogue)) return lignes;
  const sortie: EntreeDuJournal[] = [];
  const nom = fateSaveOrDie(c, { genre: died ? 'hemorragie' : 'agonie' }, died ? sourceDeLEtat(c, COND.hemorragique) : null, false, sortie) ? 'upkeep.fateSaved' : 'upkeep.succumb';
  return [...lignes, ligneDeTexte(t(nom, { name: nomDe(c) })), ...sortie];
}

/** Les Rounds que `minutes` font passer hors combat, joués par l'entretien du groupe, de la réserve soumise à l'entretien
 *  (`reserveSoumiseALEntretien`), des bêtes qui suivent le groupe (`betesHorsRencontre`), puis des fiches gardées des PNJ
 *  de scène (`fichesGardees`), où que soit leur scène. #5350 ; MyEdO/game#5585 ; #6143 */
export function jouerLEntretienDesRoundsEcoules(get: Get, set: Set, minutes: number): SignalDeSuite {
  const rounds = Math.floor(minutes / TIME_COST.combatRound);
  if (get().battle || rounds <= 0) return undefined;
  const porteurs = [
    ...get().party.map((c) => ({ id: c.id })),
    ...reserveSoumiseALEntretien(get()).map(({ heros }) => ({ id: heros.id })),
    ...betesHorsRencontre(get()).map((c) => ({ id: c.id })),
    ...fichesGardees(get()).map((g) => ({ id: g.fiche.id, sceneId: g.sceneId })),
  ];
  return reprendreEntretienDesRounds(get, set, { rounds, porteurs, index: 0, roundActif: false });
}

/** Le porteur `p` : le héros (`porteurParId`), ou la fiche gardée du PNJ (`ficheGardee`), lue sans copie. */
function porteurDesRounds(get: Get, p: PorteurDesRounds): Readonly<Combatant> | undefined {
  return p.sceneId === undefined ? porteurParId(get(), p.id) : ficheGardee(get(), p.sceneId, p.id);
}

/** Les étapes reprennent après la dernière conséquence jouée, avec le lot d'effets du porteur déjà entamé. Les porteurs,
 *  mutés en place, se publient (`touchActors`) une fois, à la suite confiée ou à la fin des Rounds. */
export function reprendreEntretienDesRounds(get: Get, set: Set, reprise: RepriseEntretienDesRounds): SignalDeSuite {
  const { porteurs } = reprise;
  let { rounds, index, roundActif, entretien } = reprise;
  let mute = false;
  while (rounds > 0) {
    for (; index < porteurs.length; index++, entretien = undefined) {
      const p = porteurs[index];
      const lu = porteurDesRounds(get, p);
      if (!lu || lu.dead) continue;
      const neuf = !entretien;
      if (!entretien) {
        const effets = effetsDEtatEnFinDeRound(lu);
        const avecAgonie = lu.wounds.current <= 0 || effets.some(infligeDesDegats);
        if (!avecAgonie && !effets.some(joueSansPeril) && !faitPasserUnRound(lu)) continue;
        entretien = { avecAgonie };
      }
      // Le PNJ qui vit ce Round entre parmi les acteurs en jeu, comme un héros. #5350
      const c = p.sceneId === undefined ? lu as Combatant : hebergerLePnjGarde(get, set, p.sceneId, lu);
      mute = true;
      if (neuf) {
        roundActif = true;
        const avant = comptePorteursDeSuite(get());
        const { forgerUnId, campaignNarratif, catalogue } = get();
        const resolveTrapping = objetDuNarratif(campaignNarratif, catalogue);
        const fin = endOfRound(c, battleRng(), forgerUnId, resolveTrapping, catalogue);
        direLEntretien(get, set, c, [...fin.journal, ...jouerLesFinsDEffet(get, set, c, fin.echus)]);
        if (comptePorteursDeSuite(get()) > avant) {
          set(touchActors(get()));
          confierLaSuite(set, [{ verbe: 'reprendreEntretienDesRounds', reprise: { rounds, porteurs, index, roundActif, entretien } }]);
          return MAIN_RENDUE;
        }
      }

      const { avecAgonie } = entretien;
      const effets = entretien.effetsRestants ?? effetsDEtatEnFinDeRound(c)
        .filter((e) => avecAgonie || joueSansPeril(e));
      for (const [position, { effet, stacks }] of effets.entries()) {
        const avant = comptePorteursDeSuite(get());
        const lignes = applyTriggeredEffects(get, c, [effet], 'onRoundEnd', { set, rng: battleRng(), stacks });
        direLEntretien(get, set, c, lignes);
        if (comptePorteursDeSuite(get()) > avant) {
          set(touchActors(get()));
          const enCours = { avecAgonie, effetsRestants: effets.slice(position + 1) };
          confierLaSuite(set, [{ verbe: 'reprendreEntretienDesRounds', reprise: { rounds, porteurs, index, roundActif, entretien: enCours } }]);
          return MAIN_RENDUE;
        }
      }
      if (avecAgonie) direLEntretien(get, set, c, traiterLAgonie(c, get().catalogue));
    }
    if (!roundActif) break;
    rounds--;
    index = 0;
    roundActif = false;
  }
  if (mute) set(touchActors(get()));
  libererLesPnjsHeberges(get, set);
  return undefined;
}
