import { nommerChamps } from '../../grammaire/meta';
/** MSRC 31 l.3-33, MSRC 32 l.3-17 ; MSRC 24 l.21-36 ; SYL 09 l.137-139 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { maisonSchema, sourceRefSchema } from '../../grammaire/valeurs/source';
import { tirageSchema } from '../../grammaire/valeurs/des';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { ecluseSchema } from '../../grammaire/ecluse';
import { ref } from '../../grammaire/ref';
import { marquerCollection, marqueDeListe } from '../../grammaire/collection-cle';

export const file = 'river-perils.json';
export const famille = 'config';

const doc = document(
  'river-perils',
  famille,
  {
  perils: marquerCollection(
    z.array(
      nommerChamps(z.strictObject({
        id: z.string(),
        label: z.string(),
        kind: enumNomme({ navigation: 'Évité par la navigation', obstacle: 'Barre le passage', perception: 'Connu ou repéré par le timonier', certain: 'Subi sans Test', ecluse: 'Une écluse de la route' }),
        /** La Difficulté du Test d'évitement, celle de la navigation sinon ; `manoeuvre` y ajoute les DR de Manœuvre du bateau.
         *  SYL 09 l.138 */
        difficulty: difficultySchema.optional(),
        manoeuvre: z.literal(true).optional(),
        /** Test de Navigation raté : `hullHits` coups à la coque, chacun de `damagePerHit` Dégâts, plus les DR de l'échec sous
         *  `plusDR`, puis le risque d'échouage. MSRC 31 l.9 ; SYL 09 l.138 */
        echec: nommerChamps(z.strictObject({ hullHits: z.number(), damagePerHit: z.number(), plusDR: z.literal(true).optional(), echouageChancePct: z.number().optional() }), {
          hullHits: { label: 'Coups à la coque' },
          damagePerHit: { label: 'Dégâts par coup' },
          plusDR: { label: 'Dégâts augmentés des DR de l’échec' },
          echouageChancePct: { label: 'Risque d’échouage (%)' },
        }).optional(),
        /** Ce que cause un péril certain, sans aucun Test : le bateau s'échoue, ou sa coque prend un État. SYL 09 l.137, l.139 */
        echouage: z.literal(true).optional(),
        etat: ref('etat').optional(),
        /** Barrage (l.128) : Endurance/Blessures tirées, bélier +`ramDamage`. */
        obstacle: nommerChamps(z
          .strictObject({ endurance: tirageSchema, enduranceMult: z.number(), blessures: tirageSchema, ramDamage: z.number() }), {
          endurance: { label: 'Endurance' },
          enduranceMult: { label: 'Multiplicateur d’Endurance' },
          blessures: { label: 'Blessures' },
          ramDamage: { label: 'Dégâts d’éperonnage' },
        })
          .optional(),
        /** MSRC 31 l.11 */
        clear: nommerChamps(z
          .strictObject({ objects: tirageSchema, encPerObject: tirageSchema, encPerHour: z.number() }), {
          objects: { label: 'Objets' },
          encPerObject: { label: 'Encombrement par objet' },
          encPerHour: { label: 'Encombrement par heure' },
        })
          .optional(),
        /** Rochers/eaux peu profondes (MSRC 31 l.21-27) : Dégâts + chances de percée/échouage. */
        onHit: nommerChamps(z
          .strictObject({ hullDamage: z.number(), holeChancePct: z.number().optional(), echouageChancePct: z.number().optional() }), {
          hullDamage: { label: 'Dégâts de coque' },
          holeChancePct: { label: 'Risque de brèche (%)' },
          echouageChancePct: { label: 'Risque d’échouage (%)' },
        })
          .optional(),
        /** Écluse : posée par le nombre d'écluses de sa route (`MapRoute.ecluses`), jamais par un tirage. */
        ecluse: ecluseSchema.optional(),
        ref: z.string(),
        source: sourceRefSchema,
        maison: maisonSchema.optional(),
      }), {
        id: { label: 'Identifiant' },
        label: { label: 'Libellé' },
        kind: { label: 'Type' },
        difficulty: { label: 'Difficulté de l’évitement' },
        manoeuvre: { label: 'Manœuvre du bateau comptée' },
        echouage: { label: 'Échoue le bateau', hint: 'Sans aucun Test' },
        etat: { label: 'État de la coque', hint: 'Pris sans aucun Test, gardé jusqu’au nettoyage à un lieu d’amarrage' },
        echec: { label: 'À l’échec' },
        obstacle: { label: 'Obstacle' },
        clear: { label: 'Dégagement' },
        onHit: { label: 'À l’impact' },
        ecluse: { label: 'Écluse' },
        ref: { label: 'Référence' },
        source: { label: 'Source' },
        maison: { label: 'arbitrage maison' },
      }),
    ).superRefine((perils, ctx) => {
      // Un péril qui fait LANCER dit ce que l'échec coûte : sans `onFail`, l'enjeu du Test d'évitement
      // (`fleuvePerilNavigation`) n'aurait ni coups ni Dégâts à annoncer — le jet redeviendrait muet (#1117).
      for (const p of perils) {
        if (p.kind === 'navigation' && !p.echec) {
          ctx.addIssue({ code: 'custom', message: `${p.id} : péril à Test d'évitement sans onFail — le jet ne pourrait pas dire son enjeu` });
        }
        if (Number(p.echouage !== undefined) + Number(p.etat !== undefined) !== (p.kind === 'certain' ? 1 : 0)) {
          ctx.addIssue({ code: 'custom', message: `${p.id} : un péril « certain » cause un échouage ou un État de la coque, l'un des deux, et lui seul` });
        }
      }
    }),
    marqueDeListe<{ id: string }>('id', {}),
  ),
  },
  { perils: { label: 'Dangers fluviaux', hint: 'Catalogue des dangers de la navigation fluviale' } },
  {
    edit: { niche: { categories: { riverPerils: 'perils' } } },
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
