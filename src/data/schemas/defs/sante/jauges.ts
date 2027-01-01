/**
 * Schéma de `jauges.json` — les JAUGES nommées : un score que son `porteur` tient (`JaugesPortees`,
 * `src/engine/jauges.ts`), né à sa `base` et déplacé par l'op `jauge`, d'une variation libre ou d'un de ses `facteurs`.
 * `once`, `cadence`, `groupe` d'un facteur (valeur `maison` de l'entrée) : `compterLeFacteur`, `noterLeFacteur`.
 * `gatedByRule`, `onlyGroups` : `tientLaJauge`. `surete` : `onHorsSurete` (`src/noyau/combat/roundHooks.ts`), EW 18 l.13-15. `remiseAuCombat` : `poursuivreLOuverture` (`src/noyau/combat/ouverture.ts`), EW 18 l.9. `revueA` : `reglerLesJaugesDe` (`src/noyau/upkeep.ts`). `effects` : `effectSourcesOf`.
 * `paliers` : `palierDeLaJauge`, leurs effets passifs par `passifsDesJauges` et `passifsDesJaugesDuPersonnage`. MDG 74 l.11-71 ; MDG 79 l.7, l.19-46
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { listeCle } from '../../grammaire/collection-cle';
import { attitudeSchema, type Attitude } from '../../grammaire/faction';
import { facteurDeJaugeSchema } from '../../grammaire/facteurDeJauge';
import {
  circonstanceDeJaugeSchema,
  sujetDuConstat,
  type ConstatDeJauge,
} from '../../grammaire/jauge';
import { mecaniqueDe } from '../../grammaire/mecanique/declarationsRecursives';
import { REGIMES_DES_EFFETS_DECLENCHES } from '../../grammaire/mecanique/regimes';
import { flowPorteUneOp, isFlowNode, type EffectOp, type Flow } from '../../../../engine/flowCore';
import { palierDeJaugeSchema } from '../../grammaire/palierDeJauge';
import { libelleDeValeur } from '../../grammaire/meta';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import { ref, refs } from '../../grammaire/ref';
import { CIBLE_D_APPARTENANCE } from '../../grammaire/sousListes';
import { ecartsDeCouverture } from '../../grammaire/ecarts-de-couverture';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { periodeDHorlogeSchema } from '../../grammaire/valeurs/durees';
import { plageSchema } from '../../grammaire/valeurs/plages';

export const file = 'jauges.json';
export const famille = 'entite';

const porteurDeJaugeSchema = enumNomme({ navire: 'Navire', personnage: 'Personnage', lieu: 'Lieu', pays: 'Pays d’un lieu', vehicule: 'Véhicule', chef: 'Chef', avisDeChef: 'Avis d’un chef sur une compagnie', relation: 'Une faction envers une autre', campagne: 'Une compagnie, le long de la campagne' });

/** Les porteurs qui lisent chaque champ réservé d'une jauge. */
const RESERVES: Readonly<Record<string, readonly z.output<typeof porteurDeJaugeSchema>[]>> = {
  gatedByRule: ['personnage', 'chef', 'avisDeChef', 'relation', 'pays'], onlyGroups: ['personnage'], revueA: ['personnage'], effects: ['personnage', 'vehicule'], surete: ['vehicule'], figurants: ['lieu'], reparation: ['vehicule'], remiseAuCombat: ['vehicule'],
};
/** Les porteurs dont la partie constate ce qui leur arrive. */
const CONSTATES = { lieu: 'lieu', pays: 'lieu', chef: 'chef', avisDeChef: 'chef', relation: 'relation' } as const;

/** L'effet déclenché d'une jauge : celle d'un véhicule y ouvre un Critique de coque. EW 18 l.13 */
const effetDeJauge = mecaniqueDe({ ...REGIMES_DES_EFFETS_DECLENCHES, critiquesDeCoque: 'admis' }).triggeredEffect;

const doc = document(
  'jauges',
  famille,
  {
    porteur: porteurDeJaugeSchema,
    base: z.number().int(),
    surete: plageSchema.optional(),
    remiseAuCombat: z.literal(true).optional(),
    /** MDG 21 l.39 ; #7491 */
    reparation: mecaniqueDe({}).reparationDeCritique.optional(),
    gatedByRule: ref('regleOptionnelle').optional(),
    onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }).optional(),
    once: z.literal(true).optional(),
    cadence: periodeDHorlogeSchema.optional(),
    revueA: enumNomme({ aventure: 'À la fin de l’aventure' }).optional(),
    facteurs: listeCle(facteurDeJaugeSchema, 'id', { espace: {} }),
    circonstances: listeSansCle(z.array(circonstanceDeJaugeSchema).min(1)).optional(),
    paliers: listeCle(palierDeJaugeSchema, 'id').optional(),
    effects: z.array(effetDeJauge).optional(),
    /** Une carrière s'y répète à volonté. MyEdO/game#7801 */
    figurants: listeSansCle(refs('career', { min: 1 })).optional(),
  },
  {
    porteur: { label: 'Porteur', hint: 'Qui tient la jauge' },
    base: { label: 'Base', hint: 'Le score de départ' },
    surete: { label: 'Plage sûre', hint: 'Hors d’elle, le score continue de varier et l’incident de la jauge se joue' },
    remiseAuCombat: { label: 'À sa base au combat', hint: 'À l’ouverture de chaque combat, le score revient à sa base ; sans elle, il passe d’un combat à l’autre' },
    reparation: { label: 'Réparation', hint: 'Hors du combat : une réussite rend un point, jusqu’à la base' },
    gatedByRule: { label: 'Règle optionnelle requise', hint: 'Présente : nul ne tient la jauge sans cette règle optionnelle active' },
    onlyGroups: { label: 'Groupes autorisés', hint: 'Présents : seul un membre de l’un de ces Groupes tient la jauge, visible dès sa base' },
    once: { label: 'Chaque facteur une seule fois', hint: 'Un facteur déjà compté sur un porteur n’y compte plus' },
    cadence: { label: 'Recalcul périodique', hint: 'Les facteurs se notent, puis se tirent ensemble au terme de chaque période ; sans elle, un facteur joue aussitôt' },
    revueA: { label: 'Revue hors période', hint: 'Les facteurs notés se tirent aussi à l’ouverture de l’interlude, qui rouvre une période' },
    facteurs: { label: 'Facteurs', hint: 'Ce qui déplace la jauge, chacun de son effet en dés signés ; dans un même groupe un seul compte : le meilleur effet obtenu, ou le dernier noté d’une jauge à recalcul périodique' },
    circonstances: { label: 'Constats', hint: 'Ce que la partie constate au lieu, ou du chef, à chaque période, et le facteur que chaque constat suscite' },
    paliers: { label: 'Paliers', hint: 'Les effets passifs du porteur selon son score, d’un seul tenant ; une borne extrême chiffrée arrête le score' },
    figurants: { label: 'Figurants', hint: 'Les carrières des habitants qu’une page montre à l’humeur du lieu' },
    effects: { label: 'Effets déclenchés', hint: 'Ce qu’un événement fait à qui tient la jauge' },
  },
  {
    codex: { keys: ['jauges'] },
    edit: { dataset: 'jauges' },
  },
  {
    exiges: ['source'],
    espace: { discriminant: 'porteur' },
    affinerEntree: (entree) => entree.superRefine((v, ctx) => {
      const { id, porteur, base, surete, once: uneFois, effects, cadence, revueA, facteurs, circonstances, paliers } = v as {
        id: string; porteur: z.output<typeof porteurDeJaugeSchema>; base: number; surete?: z.output<typeof plageSchema>; effects?: { trigger: string; on: unknown; flow: unknown }[]; once?: true; cadence?: unknown; revueA?: unknown; facteurs: { id: string; groupe?: string; aBord?: unknown; effet: { dice: { n: number } } }[]; circonstances?: { fait: ConstatDeJauge; caractere?: unknown; facteur: { id: string } }[];
        paliers?: { id: string; min: number | null; max: number | null; passive?: unknown; parRole?: unknown; conduite?: unknown; attitude?: Attitude; pays?: unknown; parAge?: z.output<typeof palierDeJaugeSchema>['parAge'] }[];
      };
      for (const [champ, porteurs] of Object.entries(RESERVES)) {
        if (champ in v && !porteurs.includes(porteur)) ctx.addIssue({ code: 'custom', path: [champ], message: `Ce champ ne vaut que pour une jauge de ${porteurs.map((p) => libelleDeValeur(porteurDeJaugeSchema, p).toLowerCase()).join(' ou de ')}.` });
      }
      if (porteur === 'vehicule' && !surete) ctx.addIssue({ code: 'custom', path: ['surete'], message: 'La réserve d’un véhicule dit sa plage sûre.' });
      if (surete && surete.min > surete.max) ctx.addIssue({ code: 'custom', path: ['surete'], message: 'Le minimum dépasse le maximum.' });
      effects?.forEach(({ on, flow }, i) => {
        if (!isFlowNode(flow) || !flowPorteUneOp(flow as Flow<EffectOp>, (o) => o.op === 'shipCritical')) return;
        if (porteur !== 'vehicule' || on !== 'soi') ctx.addIssue({ code: 'custom', path: ['effects', i], message: 'Un Critique de coque s’ouvre sur le véhicule qui tient la jauge, en combat : « on: soi ».' });
      });
      if (revueA && !cadence) ctx.addIssue({ code: 'custom', path: ['revueA'], message: 'Sans recalcul périodique, un facteur joue aussitôt : rien n’est à revoir.' });
      if (uneFois && cadence) ctx.addIssue({ code: 'custom', path: ['once'], message: 'Une jauge à recalcul périodique rejoue ses facteurs : « une seule fois » ne s’y combine pas.' });
      if (!uneFois && !cadence) facteurs.forEach((f, i) => {
        if (f.groupe !== undefined) ctx.addIssue({ code: 'custom', path: ['facteurs', i, 'groupe'], message: 'Un groupe non cumulatif exige une jauge où chaque facteur compte une seule fois, ou à recalcul périodique.' });
      });
      facteurs.forEach((f, i) => {
        if (f.aBord && (porteur !== 'navire' || !uneFois)) ctx.addIssue({ code: 'custom', path: ['facteurs', i, 'aBord'], message: 'Seule une jauge de navire où chaque facteur compte une seule fois compte les occupants du bord.' });
      });
      if (porteur === 'campagne') {
        if (cadence) ctx.addIssue({ code: 'custom', path: ['cadence'], message: 'Une jauge de campagne n’a pas de recalcul périodique : l’op « jauge » la déplace aussitôt.' });
        facteurs.forEach((f, i) => {
          if (f.effet.dice.n) ctx.addIssue({ code: 'custom', path: ['facteurs', i, 'effet'], message: 'Le facteur d’une jauge de campagne est un nombre : un dé se tire par le « delta » de l’op « jauge ».' });
        });
      }
      const sujet = Object.entries(CONSTATES).find(([p]) => p === porteur)?.[1];
      if (circonstances && (!sujet || !cadence)) ctx.addIssue({ code: 'custom', path: ['circonstances'], message: 'Seule une jauge de lieu, de chef ou de relation à recalcul périodique lit des constats.' });
      else circonstances?.forEach((c, i) => {
        if (sujetDuConstat(c.fait) !== sujet) ctx.addIssue({ code: 'custom', path: ['circonstances', i, 'fait'], message: 'Une jauge de lieu lit ce qui se constate au lieu, celle d’un chef ce qui lui arrive, celle d’une relation ce qu’une faction fait à une autre.' });
        if (c.caractere && sujet !== 'chef') ctx.addIssue({ code: 'custom', path: ['circonstances', i, 'caractere'], message: 'Seul un chef a un caractère.' });
      });
      circonstances?.forEach((c, i) => {
        if (!facteurs.some((f) => f.id === c.facteur.id)) ctx.addIssue({ code: 'custom', path: ['circonstances', i, 'facteur', 'id'], message: `« ${c.facteur.id} » n’est pas un facteur de cette jauge.` });
      });
      if (porteur === 'relation' && attitudeSchema.options.some((a) => paliers?.filter((p) => p.attitude === a && p.min !== null && p.max !== null).length !== 1)) ctx.addIssue({ code: 'custom', path: ['paliers'], message: 'Une jauge de relation donne à chaque attitude un seul palier, borné.' });
      if (!paliers) return;
      paliers.forEach((p, i) => {
        if (p.parRole && porteur !== 'navire') ctx.addIssue({ code: 'custom', path: ['paliers', i, 'parRole'], message: 'Seule une jauge de navire donne des effets aux titulaires de rôles.' });
        if (p.conduite && porteur !== 'chef' && porteur !== 'avisDeChef') ctx.addIssue({ code: 'custom', path: ['paliers', i, 'conduite'], message: 'Seule une jauge de chef règle la conduite d’un chef.' });
        if (p.attitude && porteur !== 'relation') ctx.addIssue({ code: 'custom', path: ['paliers', i, 'attitude'], message: 'Seule une jauge de relation dit une attitude entre factions.' });
        if ((p.pays !== undefined) !== (porteur === 'pays')) ctx.addIssue({ code: 'custom', path: ['paliers', i, 'pays'], message: 'Chaque palier d’une jauge de pays, et lui seul, dit ce que la guerre fait du lieu.' });
        if (!p.parAge) return;
        const refuser = (message: string) => ctx.addIssue({ code: 'custom', path: ['paliers', i, 'parAge'], message });
        if (porteur !== 'personnage') refuser('Seul un personnage a un âge.');
        if (p.passive) refuser('Un palier donne ses effets passifs à tout âge, ou par tranche d’âge, jamais les deux.');
        const trous = ecartsDeCouverture(p.parAge, 'ouverte', 'ouverte', (a) => `la tranche d’âge ${a.min ?? '…'} à ${a.max ?? '…'}`);
        if (trous.length) refuser(`jauges.json : les tranches d’âge du palier « ${p.id} » ne se suivent pas d’un seul tenant — ${trous.join(' ; ')}.`);
      });
      const bornes = [...paliers].sort((a, b) => (a.min ?? -Infinity) - (b.min ?? -Infinity));
      const [bas, haut] = [bornes[0]?.min ?? 'ouverte', bornes[bornes.length - 1]?.max ?? 'ouverte'] as const;
      const ecarts = ecartsDeCouverture(paliers, bas, haut, (p) => `le palier « ${p.id} »`);
      if ((bas !== 'ouverte' && base < bas) || (haut !== 'ouverte' && base > haut)) ecarts.push(`la base ${base} est hors des paliers`);
      if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['paliers'], message: `jauges.json : les paliers de « ${id} » ne couvrent pas son score d'un seul tenant — ${ecarts.join(' ; ')}.` });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
