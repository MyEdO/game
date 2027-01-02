import { tousLesHerosDeScenario } from './_heros';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import { carteEcrite, type CarteEcrite } from '../../noyau/worldMap';
import type { TestScenario } from './_shared';
import type { Combatant } from '../../engine/types';
import type { FabriqueDId } from '../../engine/fabriqueDId';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { idDeLieuSchema, idDEtablissementSchema } from '../../data/schemas/grammaire/lieu';
import type { TenantDesigne } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/**
 * Recette de la tenue d'une maison (MyEdO/game#5212) : la demeure du
 * bourg, un établissement de la carte, est tenue par une faction en donnée d'auteur. Une voisine dialogante offre ses
 * réponses selon le tenant de la maison (Condition `tenant`), et l'une d'elles fait prendre la maison au groupe (op du
 * monde `changerDeTenant`), ce qui change les réponses offertes. Le bourg réserve aussi une maison au bien d'un héros
 * (`bienDeHeros`, MyEdO/game#5484) : le premier héros, dont une mention désigne une demeure, la tient dès le lancement.
 * Prose de FIXTURE (scénario de test, pas du contenu de campagne livré).
 */
const BOURG = idDeLieuSchema.parse('p-bourg-tenu');
const MAISON = idDEtablissementSchema.parse('demeure-du-marchand');
const MAISON_DU_HEROS = idDEtablissementSchema.parse('maison-du-heros');

/** La Condition « la maison est tenue par `tenant` ». */
const maisonTenuePar = (tenant: TenantDesigne) => ({ kind: 'tenant' as const, lieu: { lieu: { id: BOURG }, etablissement: { id: MAISON } }, tenant });

const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-tenue-d-une-maison',
  label: 'Tenue d’une maison — démo',
  desc: 'Arène de test.',
  size: [10, 8],
  terrain: 'pave',
  heroStart: [1, 4],
  startMessage:
    { texte: 'Une voisine balaie le pas de sa porte, face à la demeure du marchand. Ce qu’elle en dit dépend de qui la tient.' },
  entities: [
    {
      id: 'voisine', kind: 'personnage', creature: { id: 'humain' }, label: 'Voisine',
      pos: { x: 6, y: 3 }, dialogueId: { id: 'dlg-voisine' },
    },
  ],
  dialogues: [
    {
      id: 'dlg-voisine',
      start: { id: 'accueil' },
      nodes: [
        {
          id: 'accueil',
          desc: '« Vous regardez la demeure du marchand ? »',
          choix: [
            {
              id: 'tenue-par-la-main-pourpre',
              label: '[Tenue par la Main Pourpre] « Qui vit dans cette maison ? »',
              when: maisonTenuePar({ faction: { id: 'main-pourpre' } }),
              flow: flowFromEffects([{ type: 'journal', desc: 'La voisine baisse la voix : « Des gens qui portent des gants pourpres. »' }, { type: 'endDialogue' }]),
            },
            {
              id: 'prendre-la-maison',
              label: '[Tenue par la Main Pourpre] Chasser les occupants et prendre la maison.',
              when: maisonTenuePar({ faction: { id: 'main-pourpre' } }),
              flow: flowFromEffects([
                { type: 'ops', ops: [{ op: 'changerDeTenant', lieu: { lieu: { id: BOURG }, etablissement: { id: MAISON } }, tenant: { compagnie: 'groupe' } }] },
                { type: 'journal', desc: 'La demeure du marchand est désormais au groupe.' },
                { type: 'endDialogue' },
              ]),
            },
            {
              id: 'tenue-par-le-groupe',
              label: '[Tenue par le groupe] « Cette maison est à nous, désormais. »',
              when: maisonTenuePar({ compagnie: 'groupe' }),
              flow: flowFromEffects([{ type: 'journal', desc: 'La voisine sourit, soulagée.' }, { type: 'endDialogue' }]),
            },
            {
              id: 'passer-son-chemin',
              label: 'Passer son chemin.',
              flow: flowFromEffects([{ type: 'endDialogue' }]),
            },
          ],
        },
      ],
    },
  ],
}, cat);

/** Le bourg, seul lieu de la carte, sa demeure tenue par la Main Pourpre (EDOC 091 l.5) et la maison réservée au bien
 *  d'un héros. */
const construireCarte = (): CarteEcrite => ({
  id: 'test-tenue-carte',
  label: 'Carte de la tenue',
  places: [{
    id: BOURG, label: 'Bourg', pos: { x: 50, y: 50 }, scene: { id: 'test-tenue-d-une-maison' }, taille: 3,
    services: [
      { id: MAISON, kind: { id: 'demeure' }, label: 'Demeure du marchand', tenant: { faction: { id: 'main-pourpre' } } },
      { id: MAISON_DU_HEROS, kind: { id: 'demeure' }, label: 'Maison du héros', bienDeHeros: true },
    ],
  }],
  routes: [],
});

/** Les héros du scénario, le premier portant une maison de ville, mention qui désigne une demeure. */
const groupe = (idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): Combatant[] => tousLesHerosDeScenario(idNeuf, cat).map((h, i) =>
  (i === 0 ? { ...h, mentions: [{ nature: 'immeuble', label: 'Maison de ville', sorte: { id: 'demeure' }, nombre: 1 }] } : h));

export const scenario: TestScenario = {
  id: 'tenue-d-une-maison',
  order: 27,
  category: 'scenarios',
  icon: 'navigation/campagne',
  title: 'Tenue d’une maison (Condition tenant)',
  tests:
    'Le tenant d’un établissement de la carte (#5212) : une demeure tenue par une faction en donnée d’auteur, lue par la ' +
    'Condition `tenant` d’un choix de dialogue ; prendre la maison (op `changerDeTenant`, la compagnie du groupe) change ' +
    'les choix offerts. Le premier héros tient dès le lancement la maison que le bourg réserve au bien d’un héros (#5484).',
  partyNote: 'Pré-tirés',
  construire: (idNeuf, cat) => ({ party: groupe(idNeuf, cat), scene: construireScene(cat), worldMap: carteEcrite(construireCarte()) }),
};
