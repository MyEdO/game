/** Les lieux montrés sur la carte et les établissements qui les composent. La lecture se fait sur la partie
 * courante, y compris au retour d'un tour ou d'une activité. MyEdO/game#5236, #5481, #6503 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { MarqueDeSorte } from '../data/schemas/grammaire/etablissement';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { catalogueDu } from '../engine/catalogueDu';
import { refusDAcces, type Condition } from '../engine/flowCore';
import {
  effectifsEnPlace,
  amenagementSert,
  marqueDeLaSorte,
  niveauEnVue,
  ravitaillementDuLieu,
  structuresVacantes,
  croissanceDuLieu,
  etablissementsBatis,
} from '../engine/croissances';
import { garanti } from '../lib/garanti';
import { condCtx } from './bourseFlow';
import { tenueDuNoeud } from './carteEnVue';
import { biensDesHeros } from './developpement';
import { entrepriseDe, interetDu, niveauxEffectifs, sourcesDeLEntreprise } from './entreprises';
import type { Jeu } from './etat';
import { gardeEnVue } from './gardeEnVue';
import { fretDuLieu, nomDeLaMarchandise } from './etatsDesLieux';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { libelleDAction } from './monde/usable';
import { estLeMJ } from './sieges';
import { nomEnVue } from './visionDuGroupe';
import type { IdDeLieu } from '../lib/idDeLieu';
import {
  commerceDuLieu,
  lieuDuGroupe,
  placeServices,
  richesseDuLieu,
  serviceIcon,
  tailleDuLieu,
  type PlaceService,
  lieuxDeLaVille,
  type MapPlace,
} from './worldMap';
import { visiblePlaces } from './routesDuPlan';
import { humanizeCondition } from './codex/mots/conditions';
import { finDeLaPeriode } from './interlude/periode';
import { recitDeLaRuine } from './recitDeRangee';
import { dechueDuSiege } from './pretentions';
import { ravitaillementApporte } from './recoltes';
import { evalCondition } from '../engine/conditionsDuFlux';

type Etat = Jeu & Partial<CatalogueDeLaPartie>;

function tenue(s: Etat, ref: RefDeLieu) {
  const { tenant, presentes } = tenueDuNoeud(s, ref);
  return {
    tenant: tenant && (tenant.nom ?? nomEnVue(s, tenant.id)),
    factions: presentes.flatMap((f) => f.nom ? [f.nom] : []),
  };
}

function entreprise(s: Etat, ref: RefDeLieu) {
  const e = entrepriseDe(s, ref);
  if (!e) return null;
  const { dette } = e;
  return {
    associes: Object.entries(e.investi).map(([id, apport]) => ({ nom: nomEnVue(s, id), apport })),
    dette: dette && { montant: dette.montant, creancier: dette.creancier, impayes: dette.impayes, interet: interetDu(s, ref) },
    atelier: e.competence && refLabel('skills', e.competence, undefined, catalogueDu(s)),
    revenus: sourcesDeLEntreprise(s, ref).map(({ label, statut }) => ({ nom: label, statut })),
  };
}

/** Les marques agissantes de l'établissement `bati` au niveau `niveau`, ses aménagements qui servent (`amenagementSert`), et ses gens absents jusqu'à l'interlude suivant, comptés par marque ; au
 *  MJ, les gens d'un poste à part sous chaque Conscience professionnelle. AA 74 l.186-206 ; ADE3 09 l.27 */
function marquesEnVue(s: Etat, bati: PlaceService, niveau: number) {
  const cat = catalogueDu(s);
  const mj = estLeMJ(s);
  const vues = new Map<string, { nom: string; conscience?: string; compte?: number; reste?: number; borne?: NonNullable<MarqueDeSorte['duration']>['borne']; absents?: true }>();
  for (const { id, compte, reste, conscience, attente } of (bati.marques ?? []).filter((m) => !m.origine || amenagementSert(bati, m, niveau))) {
    const declaree = garanti(marqueDeLaSorte(bati.kind.id, id, cat), id, 'marque de la sorte');
    if (attente && !declaree.poste) continue;
    const sue = mj ? conscience : undefined;
    const cle = [id, sue, attente].join('/');
    const vue = vues.get(cle);
    vues.set(cle, {
      nom: declaree.label, compte: vue ? (vue.compte ?? 1) + (compte ?? 1) : compte, reste, borne: declaree.duration?.borne,
      ...(sue === undefined ? {} : { conscience: refLabel('effectTableRows', { id: sue }, undefined, cat) }), ...(attente ? { absents: true } : {}),
    });
  }
  return [...vues.values()];
}

/** Ce que demande une croissance : `min` établissements des `sortes`, dont `batis` le sont ; un mécène ; tout (`tous`) ou l'une (`une`) des
 *  demandes `de` ; ou la Condition elle-même, en mots. Lustria 86 l.38, l.64, l.98 */
export type DemandeDeCroissance = { genre: 'structures'; min: number; batis: number; sortes: string[] } | { genre: 'mecene' } | { genre: 'tous' | 'une'; de: DemandeDeCroissance[] } | { genre: 'condition'; texte: string };
function demandeDeCroissance(s: Etat, lieu: MapPlace, c: Condition): DemandeDeCroissance {
  const cat = catalogueDu(s);
  switch (c.kind) {
    case 'etablissements': return { genre: 'structures', min: c.min, batis: etablissementsBatis(lieu, c.sortes, cat).length, sortes: c.sortes.map((id) => refLabel('lieuxServices', { id }, undefined, cat)) };
    case 'mecene': return { genre: 'mecene' };
    case 'all': case 'any': return { genre: c.kind === 'all' ? 'tous' : 'une', de: c.of.map((x) => demandeDeCroissance(s, lieu, x)) };
    default: return { genre: 'condition', texte: humanizeCondition(c, s.campaignNarratif?.etats ?? [], false, cat) };
  }
}

/** Lustria 86 l.30-40, l.64 ; ADE3 06 l.22-46, ADE3 07 l.13-29, ADE3 09 l.11 ; DSLF 060 ; Salzenmund 65 l.57-95 */
export function domainesEnVue(s: Etat) {
  if (!s.worldMap) return [];
  const ici = lieuDuGroupe(s);
  const contexte = condCtx(() => s);
  const cat = catalogueDu(s);
  const duGroupe = new Set(biensDesHeros(s).map(({ ref }) => cleDuNoeud(ref)));
  const vue = { cat, colonie: (lieu: IdDeLieu) => lieuxDeLaVille(s.worldMap, lieu), ravitaillementApporte: ravitaillementApporte(s), niveauxEffectifs: niveauxEffectifs(s) };
  return visiblePlaces(s.worldMap, contexte).map((lieu) => {
    const { id } = lieu;
    const auLieu = contexte.monde ? { ...contexte, monde: { ...contexte.monde, lieuEvalue: id } } : contexte;
    const vacants = structuresVacantes(lieu, vue);
    const fret = new Set((s.fretDesLieux[id] ?? []).map((lot) => lot.cargoId));
    const mecenat = s.mecenes[id];
    const croissance = lieu.croissance && croissanceDuLieu(lieu, cat);
    const paliers = croissance?.paliers.filter((p) => !evalCondition(p.prerequis, auLieu, cat)) ?? [];
    return {
      id, nom: lieu.label, ici: ici?.id === id, ...tenue(s, { lieu: id }),
      garde: gardeEnVue(s, id),
      taille: tailleDuLieu(lieu, contexte), richesse: richesseDuLieu(lieu, contexte),
      colonie: croissance && {
        ravitaillement: ravitaillementDuLieu(lieu, vue), echange: s.ravitaillementEchange[id] ?? 0,
        commerce: commerceDuLieu(lieu, contexte), mecene: mecenat && s.favors.find((f) => f.id === mecenat.faveur)?.owedTo,
        jungle: s.jungle[id], blocus: s.blocus[id],
        dechue: dechueDuSiege(s, id)?.id === s.compagnieDuGroupe,
        ruine: s.ruinesAnnoncees[id] && { jour: finDeLaPeriode(s), recit: recitDeLaRuine(s) },
        paliers: paliers.map(({ taille, richesse, prerequis }) => ({ taille, richesse, demande: demandeDeCroissance(s, lieu, prerequis) })),
      },
      fret: [...fret].map((cargo) => ({ nom: nomDeLaMarchandise(s, cargo), enc: fretDuLieu(s, id, cargo) })),
      etablissements: placeServices(lieu, undefined, cat, vue).map((service) => {
        const bati = lieu.services?.find((x) => x.id === service.id);
        const sorte = entreeDe('lieuxServices', service.kind, cat);
        const ref = bati && { lieu: id, etablissement: bati.id };
        const vacant = vacants.has(service.id);
        const refus = service.acces ? refusDAcces(service.acces, auLieu) : null;
        return {
          id: service.id, nom: service.label, icone: serviceIcon(service), sorte: sorte?.label ?? service.label,
          tenue: ref && tenue(s, ref), niveau: bati?.niveau, effectif: bati && niveauEnVue(vue, id, bati),
          places: bati && effectifsEnPlace(bati, cat).libres,
          marques: bati ? marquesEnVue(s, bati, niveauEnVue(vue, id, bati) ?? 0) : [],
          vacant, refus, duGroupe: !!ref && duGroupe.has(cleDuNoeud(ref)), desc: service.desc, entreprise: ref && entreprise(s, ref),
          offres: vacant || refus || sorte?.bienDeHeros ? [] : service.offres.filter((o) => !refusDAcces(o, auLieu))
            .map((o) => ({ sens: o.negoce, nom: libelleDAction(o) })),
        };
      }),
    };
  });
}
