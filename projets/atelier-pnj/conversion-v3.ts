/** Le convertisseur du document de l'Atelier des PNJ de la version 3, où un PNJ créé façon PJ garde les choix d'espèce et
 *  le Talent de carrière de son brouillon, en document brut de la version 4, que `conversion-v4.ts` lit, où il garde ce brouillon entier et sa
 *  divinité : appelé par la lecture du document (`lireLeDocument`), qui juge le brouillon rebâti. Des choix illisibles, qui
 *  ne rebâtissent aucun brouillon, ou dont la graine tire d'autres Initiales que celles de la fiche, laissent le PNJ sans lui,
 *  et c'est dit (`brouillonPerdu`). La version 3 comptait les relances des Talents d'espèce tirés (`talentRerolls`) : la
 *  version 4 garde leurs jets (`jetsDesTalents`). Né avec son Destin et sa Résilience, il devient important. LDB 17 l.9 ; LDB 18 l.46
 *  À retirer le 2027-06-03. MyEdO/game#7427 ; MyEdO/game#6123 */
import { z } from 'zod';
import { estObjet } from '../../src/lib/objet.mjs';
import {
  champsDeChoix,
  fluxDeCreation,
  parAdresse,
  parserSousCatalogue,
  rollDice,
  tableDeTalents,
  tiragesDeTalentAFaire,
  type CreatorDraft,
} from '../../src/noyau';
import { brouillonDuPJ, catalogue, CHAR_KEYS, fautesDuPersonnage, ficheALaDivinite, leve, type BrouillonSuivi, type SceneEntity } from './atelier';
import { suiviALaDivinite } from './magie';
import { brouillonPerdu, FORMAT, type Conversion } from './mesPnj';

/** La clé du document de la version 3 au stockage du navigateur. */
export const CLE_DU_STOCKAGE_V3 = 'atelier-des-pnj-v3';
/** La clé du PNJ en cours de la version 3 au stockage du navigateur. */
export const CLE_DU_PNJ_EN_COURS_V3 = 'atelier-des-pnj-v3-en-cours';

/** Les choix du brouillon d'un PNJ de la version 3, clé à clé ceux de la création, et sa divinité. */
const choixSchema = z.strictObject({
  seed: champsDeChoix.seed, speciesSkillAdvances: champsDeChoix.speciesSkillAdvances, speciesTalentChoices: champsDeChoix.speciesTalentChoices,
  randomSpecPicks: champsDeChoix.randomSpecPicks, talentRerolls: parAdresse(z.number().int().nonnegative()), talentsRolled: z.boolean().optional(), specChoices: champsDeChoix.specChoices,
  careerTalent: champsDeChoix.careerTalent, divinite: z.string().optional(),
});

/** Les jets des Talents d'espèce que `d` tire (`tiragesDeTalentAFaire`), chacun recalculé de sa graine au flux de son
 *  adresse et de son rang (`fluxDeCreation`), autant de fois que `relances` en compte et une de plus. */
const jetsDesTalents = (d: CreatorDraft, relances: Readonly<Record<string, number>>): CreatorDraft['jetsDesTalents'] =>
  Object.fromEntries(tiragesDeTalentAFaire(d, catalogue()).map(({ adresse, table }) => [
    adresse,
    Array.from({ length: (relances[adresse] ?? 0) + 1 }, (_, rang) => rollDice(tableDeTalents(table, catalogue()).die, fluxDeCreation(d.seed, 'talents', adresse, rang))),
  ]));

/** Le brouillon suivi que rebâtissent les choix `c` de `ent`, créé façon PJ : celui de leur graine, d'un PNJ important, à
 *  son espèce et à sa première carrière (`brouillonDuPJ`), sous ces choix, complété (`leve`), à leur divinité
 *  (`suiviALaDivinite`) ; lève si ses choix le refusent. */
function brouillonRepris({ species, carrieres }: NonNullable<SceneEntity['heros']>, c: z.output<typeof choixSchema>): BrouillonSuivi {
  const d = brouillonDuPJ(species.id, Object.keys(carrieres)[0], c.seed, { important: true });
  const choisi: CreatorDraft = {
    ...d, careerTalent: c.careerTalent ?? d.careerTalent, speciesPlus5: c.speciesSkillAdvances?.plus5 ?? [], speciesPlus3: c.speciesSkillAdvances?.plus3 ?? [],
    speciesTalentChoices: c.speciesTalentChoices ?? {}, randomSpecPicks: c.randomSpecPicks ?? {}, jetsDesTalents: {}, specChoices: c.specChoices ?? {},
  };
  return suiviALaDivinite(leve({ ...choisi, jetsDesTalents: c.talentsRolled === false ? {} : jetsDesTalents(choisi, c.talentRerolls ?? {}) }, 'presentation'), c.divinite);
}

/** Le document de la version 3 `brut` en document brut de la version 4 : le brouillon de chaque PNJ rebâti de ses choix
 *  (`brouillonRepris`) et écrit important, et ce que dit chaque brouillon perdu ; un PNJ que le noyau refuse passe tel quel, la lecture
 *  l'écarte et le dit ; un document qui n'est pas de la version 3 est refusé entier. */
export function convertirLeDocumentV3(brut: unknown): Conversion {
  const doc = z.strictObject({ format: z.literal(FORMAT), version: z.literal(3), pnj: z.array(z.unknown()), rencontres: z.array(z.unknown()) }).safeParse(brut);
  if (!doc.success) return { erreur: `Document de l’atelier illisible : ${doc.error.issues[0].message}` };
  const refus: string[] = [];
  const pnj = doc.data.pnj.map((x) => {
    if (!estObjet(x)) return x;
    const { brouillon: choix, ...reste } = x;
    if (fautesDuPersonnage(reste.entite).length) return reste;
    const lue = reste.entite as SceneEntity;
    const ent: SceneEntity = lue.heros ? { ...lue, important: true } : lue;
    const enveloppe = { ...reste, entite: ent };
    if (choix === undefined) return enveloppe;
    const perdu = (raison: string | null) => {
      refus.push(brouillonPerdu(ent, raison));
      return enveloppe;
    };
    if (!ent.heros) return perdu('ce PNJ n’est pas créé façon PJ');
    const lu = parserSousCatalogue(choixSchema, choix, catalogue());
    if (!lu.success) return perdu(null);
    try {
      const suivi = brouillonRepris(ent.heros, lu.data);
      // La version 3 n'écrivait pas aux Initiales le bonus d'un Talent d'espèce choisi après coup : celles de sa graine nue valent aussi.
      const { species, carrieres, initiales } = ent.heros;
      const nu = brouillonDuPJ(species.id, suivi.brouillon.careerId, lu.data.seed, { important: true });
      const deSaGraine = [suivi.brouillon, nu].some((d) => {
        const tirees = ficheALaDivinite(d, carrieres, suivi.divinite).initiales;
        return CHAR_KEYS.every((k) => tirees[k] === initiales[k]);
      });
      if (!deSaGraine) return perdu('il a été tiré à nouveau depuis');
      return { ...enveloppe, ...suivi };
    } catch {
      return perdu(null);
    }
  });
  return { document: { ...doc.data, version: 4, pnj }, refus };
}
