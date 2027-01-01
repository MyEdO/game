import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { coeurDeLaPartie, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { VERROUS_AU_PLUS, verrouSchema } from '../../data/schemas/grammaire/arete';
import {
  DIFFICULTE_PAR_DEFAUT,
  DIFFICULTY_NAMES,
  libelleDeDifficulte,
  FACES_D_ARETE,
  porteAuteur,
  projetEdite,
  sceneEditee,
  secretAuteur,
  verrousAuteur,
  segmentDeLaSelection,
  structuresDeLArete,
  objetsInstanciablesDuProjet,
} from '../../noyau/index';
import type { Verrou, BrouillonDArete, Difficulty, GesteDEdition, PatchDArete, SessionDEdition, WallSeg } from '../../noyau/index';
import { t } from '../../i18n';
import { choix, ligne } from '../elements';
import type { Bouton, Choix, Ligne } from '../elements';
import { boutonDEdition } from './champs';

/** Le pas des réglettes de l'allège et de la chute suspendue, en mètres, et leur plancher (`wallSegSchema`). */
const PAS_D_ALLEGE = 0.1;
const PAS_DE_SUSPENSION = 0.5;
export const arrondi = (m: number) => Math.round(m * 100) / 100;

/** Le geste d'inspecteur qui écrit `patch` sur l'arête sélectionnée et, s'il est donné, pose le brouillon `brouillon`. */
const surLArete = (patch: PatchDArete | null, brouillon?: BrouillonDArete | null): GesteDEdition =>
  ({ geste: 'arete', ...(patch ? { patch } : {}), ...(brouillon !== undefined ? { brouillon } : {}) });

/** Les crans de la solidité d'un verrou, et leur plancher (`verrouSchema`). */
const CRANS_DE_SOLIDITE = [{ champ: 'BE', pas: -1, min: 0 }, { champ: 'BE', pas: 1, min: 0 }, { champ: 'B', pas: -1, min: 1 }, { champ: 'B', pas: 1, min: 1 }] as const;

/** Les verrous `verrous` de la porte sélectionnée : de chacun, son genre, sa qualité hors d'une corde, d'une serrure sa clé
 *  parmi les objets du projet et si elle est magique, sa solidité, le retirer ; en ajouter un, une serrure de porte classique. */
function verrousDeLInspecteur(s: SessionDEdition, verrous: readonly Verrou[]): (Choix | Ligne | Bouton)[] {
  const ecrire = (suite: readonly Verrou[]) => surLArete({ verrous: suite.length ? [...suite] : null, ...(suite.length ? { closed: true } : {}) });
  const { genre: genres, qualite: qualites } = verrouSchema.shape;
  const objets = objetsInstanciablesDuProjet(projetEdite(s).narratif, s.catalogue);
  return [
    ...verrous.flatMap((v, rang) => {
      const id = `arete/verrou/${rang}`;
      const avec = (suite: Verrou) => ecrire(verrous.map((x, i) => (i === rang ? suite : x)));
      const { qualite = 'classique', crochetage, cle, genre: _genre, ...reste } = v;
      return [
        choix(`${id}/genre`, t('ecran.editeur.inspecteur.verrou', { n: rang + 1 }), [
          ...genres.options.map((g) => boutonDEdition(`${id}/genre/${g}`, libelleDeValeur(genres, g),
            avec({ ...reste, genre: g, ...(g === 'corde' ? {} : { qualite, ...(crochetage ? { crochetage } : {}) }), ...(g === 'serrure' && cle ? { cle } : {}) }), v.genre === g)),
          boutonDEdition(`${id}/magique`, t('ecran.editeur.inspecteur.verrou.magique'), avec(v.magique ? sansMagie(v) : { ...v, magique: true }), !!v.magique),
          boutonDEdition(`${id}/retirer`, t('ecran.editeur.inspecteur.verrou.retirer'), ecrire(verrous.filter((_, i) => i !== rang))),
        ]),
        ...(v.genre === 'corde' ? [] : [choix(`${id}/qualite`, t('ecran.editeur.inspecteur.verrou.qualite'),
          qualites.unwrap().options.map((q) => boutonDEdition(`${id}/qualite/${q}`, libelleDeValeur(qualites.unwrap(), q), avec({ ...v, qualite: q }), v.qualite === q)))]),
        ...(v.genre === 'serrure' ? [choix(`${id}/cle`, t('ecran.editeur.inspecteur.verrou.cle'), [
          boutonDEdition(`${id}/cle/aucune`, t('ecran.editeur.inspecteur.verrou.cle.aucune'), avec(sansCle(v)), !cle),
          ...objets.map((o) => boutonDEdition(`${id}/cle/${o.id}`, o.label, avec({ ...v, cle: { id: o.id } }), cle?.id === o.id)),
        ], 'liste')] : []),
        ligne(`${id}/solidite`, v.solidite ? t('ecran.editeur.inspecteur.verrou.solidite', v.solidite) : t('ecran.editeur.inspecteur.verrou.solidite.structure')),
        ...(v.solidite
          ? [...CRANS_DE_SOLIDITE.map(({ champ, pas, min }) => {
            const vise = v.solidite![champ] + pas;
            return boutonDEdition(`${id}/solidite/${champ}/${pas > 0 ? 'plus' : 'moins'}`, t(`ecran.editeur.inspecteur.verrou.solidite.${champ}`, { pas: pas > 0 ? '+1' : '−1' }),
              avec({ ...v, solidite: { ...v.solidite!, [champ]: Math.max(min, vise) } }), false, vise < min ? t('ecran.editeur.inspecteur.auPlancher') : null);
          }), boutonDEdition(`${id}/solidite/aucune`, t('ecran.editeur.inspecteur.aucune'), avec(sansSolidite(v)))]
          : [boutonDEdition(`${id}/solidite/dire`, t('ecran.editeur.inspecteur.verrou.solidite.dire'), avec({ ...v, solidite: { BE: 2, B: 8 } }))]),
      ];
    }),
    ...(verrous.length < VERROUS_AU_PLUS ? [boutonDEdition('arete/verrou/ajouter', t('ecran.editeur.inspecteur.verrou.ajouter'), ecrire([...verrous, { genre: 'serrure', qualite: 'classique' }]))] : []),
  ];
}
const sansCle = ({ cle: _cle, ...reste }: Verrou): Verrou => reste;
const sansSolidite = ({ solidite: _solidite, ...reste }: Verrou): Verrou => reste;
const sansMagie = ({ magique: _magique, ...reste }: Verrou): Verrou => reste;

/** Les Blessures que la Structure de `seg` a perdues, jusqu'à toutes celles de sa fiche ; vide sans Structure. AA 77 l.38-41 */
function blessuresDeLInspecteur(s: SessionDEdition, seg: WallSeg): (Ligne | Bouton)[] {
  const max = entreeDe('structures', seg.structure, s.catalogue)?.char.B, { blessuresPerdues: perdues = 0 } = seg;
  if (max === undefined) return [];
  return [
    ligne('arete/blessures', t('ecran.editeur.inspecteur.blessuresPerdues', { n: String(perdues), max: String(max) })),
    boutonDEdition('arete/blessures/moins', t('ecran.editeur.inspecteur.moins', { pas: 1 }), surLArete({ blessuresPerdues: perdues > 1 ? perdues - 1 : null }), false, perdues ? null : t('ecran.editeur.inspecteur.auPlancher')),
    boutonDEdition('arete/blessures/plus', t('ecran.editeur.inspecteur.plus', { pas: 1 }), surLArete({ blessuresPerdues: perdues + 1 }), false, perdues < max ? null : t('ecran.editeur.inspecteur.auPlafond')),
  ];
}

/** L'inspecteur de l'arête sélectionnée de la session `s` (vide sans elle) : cloison ou porte ; d'une porte, fermée au
 *  départ et secrète, la difficulté de Perception et la face d'où elle se découvre, et ses verrous ; d'une cloison, fenêtre, volets
 *  clos ; d'une fenêtre ou d'une cloison à Structure, franchissable, la hauteur d'allège et la chute suspendue ; son matériau, ses Blessures perdues, son apparence, son escalade (échelle,
 *  paroi : difficulté, Grimpeur requis) ; la supprimer. Ce que le schéma exige sans valeur par défaut (la difficulté et
 *  la face d'une porte secrète, l'allège d'une croisée franchissable) attend au brouillon de la session, dit en alerte. */
export function inspecteurDArete(s: SessionDEdition): (Choix | Ligne | Bouton)[] {
  const seg = segmentDeLaSelection(sceneEditee(s), s.sel);
  if (!seg) return [];
  const brouillon = s.brouillon ?? {};
  const avec = (b: BrouillonDArete) => (Object.keys(b).length ? b : null);
  const sans = <K extends keyof BrouillonDArete>(...cles: K[]) => avec(Object.fromEntries(Object.entries(brouillon).filter(([k]) => !cles.includes(k as K))));
  const bascule = (id: 'fermee' | 'secrete' | 'fenetre' | 'volets' | 'franchissable' | 'grimpeur', presse: boolean, jeu: GesteDEdition, refus: string | null = null) => boutonDEdition(`arete/${id}`, t(`ecran.editeur.inspecteur.${id}`), jeu, presse, refus);
  const porte = porteAuteur(seg);
  const elements: (Choix | Ligne | Bouton)[] = [
    choix('arete/sorte', t('ecran.editeur.inspecteur.sorte'), [
      boutonDEdition('arete/cloison', t('ecran.editeur.arete.wall'), surLArete({ door: null, closed: null }), !porte),
      boutonDEdition('arete/porte', t('ecran.editeur.arete.door'), surLArete({ door: true, window: null, shuttered: null, crossable: null, allege: null, suspendu: null }, sans('crossable')), porte),
    ]),
  ];
  if (porte) {
    const secret = secretAuteur(seg) ?? brouillon.secret;
    elements.push(
      bascule('fermee', !!seg.closed, surLArete({ closed: seg.closed ? null : true }), secretAuteur(seg) ? t('ecran.editeur.inspecteur.fermee.secrete') : null),
      bascule('secrete', !!secret, secret ? surLArete(secretAuteur(seg) ? { secret: null } : null, sans('secret')) : surLArete(null, { ...brouillon, secret: {} })),
    );
    if (secret) {
      const choisir = (v: Partial<NonNullable<BrouillonDArete['secret']>>) => {
        const suite = { ...secret, ...v };
        return suite.difficulty && suite.face
          ? surLArete({ secret: { difficulty: suite.difficulty, face: suite.face }, closed: true }, sans('secret'))
          : surLArete(null, { ...brouillon, secret: suite });
      };
      elements.push(
        choix('arete/perception', t('ecran.editeur.inspecteur.perception'), (Object.keys(DIFFICULTY_NAMES) as Difficulty[])
          .map((d) => boutonDEdition(`arete/perception/${d}`, libelleDeDifficulte(d, coeurDeLaPartie(catalogueDuProcessus())), choisir({ difficulty: d }), secret.difficulty === d)), 'liste'),
        choix('arete/face', t('ecran.editeur.inspecteur.face'), FACES_D_ARETE.map(([f, libelle]) => boutonDEdition(`arete/face/${f}`, libelle, choisir({ face: f }), secret.face === f))),
        ...(secret.difficulty && secret.face ? [] : [ligne('arete/secreteIncomplete', t('ecran.editeur.inspecteur.secrete.incomplete'), 'alerte')]),
      );
    }
    elements.push(...verrousDeLInspecteur(s, verrousAuteur(seg)));
  } else {
    elements.push(bascule('fenetre', !!seg.window, seg.window ? surLArete({ window: null }, seg.structure ? undefined : sans('crossable')) : surLArete({ window: true })));
    if (seg.window) elements.push(bascule('volets', !!seg.shuttered, surLArete({ shuttered: seg.shuttered ? null : true })));
    if (seg.window || seg.structure) {
      const franchissable = !!(seg.crossable || brouillon.crossable);
      elements.push(
        bascule('franchissable', franchissable, franchissable ? surLArete(seg.crossable ? { crossable: null } : null, sans('crossable')) : surLArete(null, { ...brouillon, crossable: true })),
      );
      if (franchissable) {
        const allege = seg.allege;
        const poserLAllege = (m: number) => surLArete({ crossable: true, allege: arrondi(Math.max(0, m)) }, sans('crossable'));
        elements.push(
          allege === undefined
            ? ligne('arete/allege', t('ecran.editeur.inspecteur.allege.manquante'), 'alerte')
            : ligne('arete/allege', t('ecran.editeur.inspecteur.allege', { m: String(allege) })),
          boutonDEdition('arete/allege/moins', t('ecran.editeur.inspecteur.moins', { pas: PAS_D_ALLEGE }), poserLAllege((allege ?? 0) - PAS_D_ALLEGE), false, allege ? null : t('ecran.editeur.inspecteur.auPlancher')),
          boutonDEdition('arete/allege/plus', t('ecran.editeur.inspecteur.plus', { pas: PAS_D_ALLEGE }), poserLAllege((allege ?? 0) + PAS_D_ALLEGE)),
        );
      }
      if (seg.crossable) {
        const suspendu = seg.suspendu;
        const poserLaChute = (m: number) => surLArete({ suspendu: arrondi(Math.max(PAS_DE_SUSPENSION, m)) });
        elements.push(
          ligne('arete/suspendu', suspendu === undefined ? t('ecran.editeur.inspecteur.suspendu.aucune') : t('ecran.editeur.inspecteur.suspendu', { m: String(suspendu) })),
          boutonDEdition('arete/suspendu/aucune', t('ecran.editeur.inspecteur.aucune'), surLArete({ suspendu: null }), false, suspendu === undefined ? t('ecran.editeur.inspecteur.suspendu.aucune') : null),
          boutonDEdition('arete/suspendu/moins', t('ecran.editeur.inspecteur.moins', { pas: PAS_DE_SUSPENSION }), poserLaChute((suspendu ?? 0) - PAS_DE_SUSPENSION), false, suspendu !== undefined && suspendu > PAS_DE_SUSPENSION ? null : t('ecran.editeur.inspecteur.auPlancher')),
          boutonDEdition('arete/suspendu/plus', t('ecran.editeur.inspecteur.plus', { pas: PAS_DE_SUSPENSION }), poserLaChute(suspendu === undefined ? PAS_DE_SUSPENSION : suspendu + PAS_DE_SUSPENSION)),
        );
      }
    }
  }
  const climb = seg.climb;
  elements.push(
    choix('arete/structure', t('ecran.editeur.structures'), [
      boutonDEdition('arete/structure/defaut', t('ecran.editeur.structure.defaut'), surLArete({ structure: null }), seg.structure === undefined),
      ...structuresDeLArete(porte ? 'door' : 'wall', s.catalogue).map((st) => boutonDEdition(`arete/structure/${st.id}`, st.label, surLArete({ structure: st.id, blessuresPerdues: null }), seg.structure === st.id)),
    ], 'liste'),
    ...blessuresDeLInspecteur(s, seg),
    choix('arete/apparence', t('ecran.editeur.inspecteur.apparence'), [
      boutonDEdition('arete/apparence/derivee', t('ecran.editeur.inspecteur.apparence.derivee'), surLArete({ appearance: null }), seg.appearance === undefined),
      ...(s.catalogue['structureAppearance.json'] ?? []).map((a) => boutonDEdition(`arete/apparence/${a.id}`, a.label, surLArete({ appearance: a.id }), seg.appearance === a.id)),
    ], 'liste'),
    choix('arete/escalade', t('ecran.editeur.inspecteur.escalade'), [
      boutonDEdition('arete/escalade/non', t('ecran.editeur.inspecteur.escalade.non'), surLArete({ climb: null }), !climb),
      boutonDEdition('arete/escalade/echelle', t('ecran.editeur.inspecteur.escalade.echelle'), surLArete({ climb: { kind: 'ladder' } }), climb?.kind === 'ladder'),
      boutonDEdition('arete/escalade/paroi', t('ecran.editeur.inspecteur.escalade.paroi'), surLArete({ climb: { ...(climb?.kind === 'surface' ? climb : {}), kind: 'surface' } }), climb?.kind === 'surface'),
    ]),
  );
  if (climb?.kind === 'surface') {
    elements.push(
      choix('arete/escalade/difficulte', t('ecran.editeur.inspecteur.escalade.difficulte'), (Object.keys(DIFFICULTY_NAMES) as Difficulty[])
        .map((d) => boutonDEdition(`arete/escalade/difficulte/${d}`, libelleDeDifficulte(d, coeurDeLaPartie(catalogueDuProcessus())), surLArete({ climb: { ...climb, difficulty: d } }), (climb.difficulty ?? DIFFICULTE_PAR_DEFAUT) === d)), 'liste'),
      bascule('grimpeur', !!climb.requiresGrimpeur, surLArete({ climb: { kind: 'surface', ...(climb.difficulty ? { difficulty: climb.difficulty } : {}), ...(climb.requiresGrimpeur ? {} : { requiresGrimpeur: true }) } })),
    );
  }
  elements.push(boutonDEdition('arete/supprimer', t('ecran.editeur.inspecteur.supprimer'), { geste: 'supprimer' }));
  return elements;
}
