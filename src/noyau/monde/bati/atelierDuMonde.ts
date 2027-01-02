import type { Scene } from '../scene';
import type { DecorsDuBati } from '../volume/partsDesCases';
import { altitudeDeLaScene } from '../altitude';
import { atelierDeBati, flush, fondreLesLots, porteeDe, type LotDeBati, type PieceDeBati, type UsureDuBati } from './atelier';
import { leverLesPieces } from './etager';
import { morceauxDuBati, type MorceauDeBati } from './morceaux';
import { merchantHouse } from './maison';
import { couleur, lotDe } from './lot';
import { devantures } from './devantures';
import { roofscape } from './toiture';
import { emprisesDuBati, reglerLesAngles } from './angles';
import { poserLesCroisees, vitreAuLoin } from './croisees';
import { facesALHorizon, facesAuLoin } from './auLoin';
import type { DessinDeMorceau } from './dessinsServis';
import type { VueDuBati } from './vues';
import { emprisesAuxEntreesTracees, portesDuBati, type PorteDuBati } from './portesDuBati';
import { coteDuPalier, escaliersDuBati, HAUTEUR_RAMPE } from './escaliersDuBati';
import { ouvrirLeBati } from './ouvertures';
import { tracerRondes } from './ronde';
import { poserOuvragesFluviaux } from './ouvragesFluviaux';
import { hersesDesPassages, traveeDe } from './archesFluviales';
import { piedsDuTalus } from './couronnes';
import { bouchesDesTourelles, poserLesTourelles, toitureDuLogis } from './tourelles';
import { poserLesCheminees } from './cheminees';
import { batirLaCharpente } from './charpente';
import { equarrir } from './equarrir';
import { releverLesVitres } from './vitres';
import { enPierreNaine } from './pierreNaine';
import { silhouettesDe } from './silhouette';
import { ruinesDe } from './ruine';
import { portailsDesClotures, poserClotures } from './clotures';
import { batirLaCage, pleinDeLaCage } from '../batiment/ascenseur';
import { batirLeDedans, batirLesFosses, portesDuDedans } from '../batiment/batir';
import { dedansDesMaisons, dedansDesTours } from '../batiment/corps';

type Batisseur = NonNullable<NonNullable<Scene['emprises']>[number]['batisseur']>;
/** Ce que bâtit `atelierDuMonde` ; les autres emprises vont au volume et aux toits. */
const PORTES_PAR_L_ATELIER: ReadonlySet<Batisseur['type']> = new Set(['maisonMarchande', 'cloture']);

/** La scène sans ce que bâtit `atelierDuMonde`, pour le volume et les toits. */
export function sceneDuVolume(scene: Scene): Scene {
  const emprises = scene.emprises?.filter((e) => !e.batisseur || !PORTES_PAR_L_ATELIER.has(e.batisseur.type));
  return emprises?.length === scene.emprises?.length ? scene : { ...scene, emprises };
}

const PART_D_USURE = { legere: 0.4, forte: 1 };
/** L'usure du dehors d'une maison marchande, si elle en porte une. */
function usureDe({ batisseur: b }: NonNullable<Scene['emprises']>[number]): UsureDuBati | undefined {
  if (b?.type !== 'maisonMarchande' || !(b.suie || b.mousse || b.delabrement)) return undefined;
  return { suie: b.suie ? PART_D_USURE[b.suie] : 0, mousse: b.mousse ? PART_D_USURE[b.mousse] : 0, delabrement: b.delabrement ? PART_D_USURE[b.delabrement] : 0, h: b.h };
}
/** Salit les pièces rattachées à une maison ou à sa travée. */
function salir(pieces: readonly PieceDeBati[], { emprises = [] }: Scene) {
  const usures = new Map(emprises.flatMap((e) => [e.id, traveeDe(e.id)].map((id) => [id, usureDe(e)])));
  for (const p of pieces) p.usure = usures.get(p.emprise);
}

/** Dit à chaque porte le délabrement de sa maison. */
function delabrerLesPortes(portes: readonly PorteDuBati[], { emprises = [] }: Scene) {
  const usures = new Map(emprises.map((e) => [e.id, usureDe(e)?.delabrement]));
  for (const p of portes) { const delabrement = usures.get(p.emprise); if (delabrement) p.delabrement = delabrement; }
}

/** Vieillit le dedans d'une maison délabrée comme son dehors, à l'abri de la suie et de la mousse. */
function vieillirLeDedans(pieces: readonly PieceDeBati[], { emprises = [] }: Scene) {
  const usures = new Map(emprises.map((e) => [e.id, usureDe(e)]));
  for (const p of pieces) if (p.dedans) { const u = usures.get(p.emprise); p.usure = u?.delabrement ? { ...u, suie: 0, mousse: 0 } : undefined; }
}

/** Les `pieces` de `scene` que ses `ruines` laissent, et leurs décombres. */
function ruiner(pieces: readonly PieceDeBati[], ruines: ReturnType<typeof ruinesDe>, scene: Scene): readonly PieceDeBati[] {
  if (ruines.aucune) return pieces;
  const decombres = ruines.decombres();
  salir(decombres, scene);
  return [...pieces.flatMap(ruines.piece), ...decombres];
}

/** Les étapes d'`atelierDuMorceau`, dont `avancer` reçoit la part faite. */
const ETAPES = 10;

/** Les lots des maisons, leurs portes et leurs escaliers, chaque morceau de `scene` bâti à son tour. */
export function atelierDuMonde(scene: Scene, decors: DecorsDuBati) {
  return reunirLeBati(morceauxDuBati(scene, decors).map((morceau) => atelierDuMorceau(morceau)));
}

/** Ce que la marche, le regard et les portes lisent du bâti de `scene`, sans un lot (`releverLeMorceau`) ; le dedans et les cheminées des seules maisons `seules`, si on les dit. */
export function releverLeBati(scene: Scene, decors: DecorsDuBati, seules?: ReadonlySet<string>): BatiDUnMorceau {
  return reunirLeBati(morceauxDuBati(scene, decors).map((morceau) => releverLeMorceau(batirLeMorceau(morceau, undefined, seules))));
}

/** Le bâti de tous les `morceaux` d'une scène. */
export function reunirLeBati(morceaux: readonly BatiDUnMorceau[]): BatiDUnMorceau {
  if (morceaux.length === 1) return morceaux[0];
  const tout = <C extends keyof BatiDUnMorceau>(champ: C) => morceaux.flatMap((m) => m[champ] as (BatiDUnMorceau[C] & readonly unknown[])[number][]);
  return {
    lots: fondreLesLots(tout('lots')), cheminees: tout('cheminees'), feux: tout('feux'), portes: tout('portes'), escaliers: tout('escaliers'), conduits: tout('conduits'),
    solsFluviaux: tout('solsFluviaux'), courtines: tout('courtines'), batiments: tout('batiments'), plans: tout('plans'), sansAcces: tout('sansAcces'),
    vitres: new Map(morceaux.flatMap((m) => [...m.vitres])),
  };
}
export type BatiDUnMorceau = ReturnType<typeof atelierDuMorceau>;

/** Le délabrement de chaque maison de `scene`. */
const delabrementDans = (scene: Scene) => {
  const parMaison = new Map((scene.emprises ?? []).map(({ id, batisseur: b }) => [id, b?.type === 'maisonMarchande' ? b.delabrement : undefined]));
  return (emprise: string) => parMaison.get(emprise);
};
const PORTE_AU_LOIN = 0xdfbf9c;
/** Les murs et les toits des maisons de `scene`, et leurs devantures si `habiller` ; sinon, la seule baie de leurs fenêtres et de leurs portes. */
function batirLesMaisons(scene: Scene, habiller: boolean) {
  const atelier = atelierDeBati(), toiture = roofscape(atelier), devanture = devantures(atelier, delabrementDans(scene)), tracees = emprisesAuxEntreesTracees(scene);
  for (const e of scene.emprises ?? []) {
    const b = e.batisseur;
    if (b?.type !== 'maisonMarchande') continue;
    merchantHouse(e, scene, atelier, toitureDuLogis(e, scene, toiture), tracees.has(e.id));
    if (!habiller) {
      const { ring, repere } = lotDe(e, scene);
      for (const p of e.ajouts ?? []) {
        if ((p.type !== 'porteDeFacade' && p.type !== 'fenetre') || p.cote === undefined) continue;
        const [u, v] = ring[p.cote], [U, V] = ring[(p.cote + 1) % ring.length];
        atelier.rattacher(e.id, p.cote, 'masse');
        atelier.base(repere.x, repere.z, repere.a);
        const [x, , z] = atelier.pt((u + U) / 2, 0, (v + V) / 2);
        atelier.base(x, z, repere.a + Math.atan2(v - V, u - U));
        if (p.type === 'fenetre') {
          const clos = p.volets === 'clos';
          atelier.panel(clos ? 'worn' : 'baie', clos ? couleur(p.couleur) : 0, p.x, p.y - p.h / 2, clos ? 0.08 : 0.02, p.w, p.h);
        } else atelier.panel('door', PORTE_AU_LOIN, p.x, 0, 0.038, p.largeurM, p.hauteurM);
      }
      continue;
    }
    if (b.visExterieure) {
      devanture.habillerTour(e, scene);
      continue;
    }
    devanture.dressLanes(e, scene, tracees.has(e.id));
    devanture.habillerAiles(e, scene);
  }
  return { atelier, toiture, menuiserie: devanture.menuiserie };
}
/** Les clôtures de `scene`. */
function batirLeDehors(scene: Scene) {
  const dehors = atelierDeBati();
  poserClotures(dehors, scene, (scene.emprises ?? []).filter((e) => e.batisseur?.type === 'cloture'));
  return dehors;
}

/** La silhouette d'un morceau, vue de loin : ses murs, ses toits et ses vitres, ni devanture ni dedans, au
 *  niveau que leur donnent les `portes` de la scène, seules peintes ; et ce qui s'en voit encore de l'horizon. */
export function ebaucheDuMorceau([scene, , enFace, voisines]: MorceauDeBati, portes: readonly PorteDuBati[]): { ebauche: LotDeBati[]; horizon: LotDeBati[] } {
  const { atelier, toiture } = batirLesMaisons(scene, false), dehors = batirLeDehors(scene), vis = escaliersDuBati(scene, portes, dehors);
  const { travees, ...ronde } = tracerRondes(scene, vis, enFace), sienne = (id: string) => !voisines?.has(id);
  poserOuvragesFluviaux(dehors, scene, { ...ronde, travees: travees.filter((t) => sienne(t.emprise)) });
  salir(atelier.pieces, scene);
  salir(dehors.pieces, scene);
  const emprises = emprisesDuBati(scene);
  const penchees = silhouettesDe({ ...scene, emprises: scene.emprises?.filter(({ batisseur: b }) => b?.type === 'maisonMarchande' && b.devers) }, []);
  const souches = toiture.souches.flatMap((s) => s.dessiner().pieces);
  salir(souches, scene);
  const ouverts = new Set(portes.map((p) => `${p.emprise}:${p.cote}`)), murs = atelier.pieces.filter((p) => p.faces[0]?.mat !== 'door' || ouverts.has(`${p.emprise}:${p.cote}`));
  const pieces = ruiner([...murs, ...souches, ...dehors.pieces], ruinesDe(scene), scene)
    .filter((p) => sienne(p.emprise) && porteeDe(p) === 'loin').map(penchees.piece).map((p) => ({ ...p, tranche: 0, faces: facesAuLoin(p, emprises.get(p.emprise)).flatMap((f) => (f.mat === 'baie' ? vitreAuLoin(f, p, emprises.get(p.emprise)) : f)) }));
  const lotsDe = (siennes: readonly PieceDeBati[]) => dessiner(siennes, (p) => p, scene, portes, () => 'loin');
  return { ebauche: lotsDe(pieces), horizon: lotsDe(pieces.map((p) => ({ ...p, faces: facesALHorizon(p) }))) };
}

function* finies(pieces: readonly PieceDeBati[], finir: (p: PieceDeBati) => PieceDeBati) {
  for (const p of pieces) yield finir(p);
}
/** Les lots des `pieces` d'une scène, chacune à son altitude au sortir de `finir`. */
function dessiner(pieces: readonly PieceDeBati[], finir: (p: PieceDeBati) => PieceDeBati, scene: Scene, portes: readonly PorteDuBati[], portee: typeof porteeDe): LotDeBati[] {
  const altitude = altitudeDeLaScene(scene, portes);
  const naine = enPierreNaine(scene), achever = (p: PieceDeBati) => naine(finir(p));
  return flush(altitude ? leverLesPieces(pieces, achever, altitude, scene) : finies(pieces, achever), scene.origineDuReleve ?? { x: 0, z: 0 }, portee);
}

/** Le bâti d'un morceau. Ni catalogue en entrée ni fonction en sortie : il se calcule dans un fil de fond
 *  (`hotes/immersion/batiEnFond.ts`) et passe d'un fil à l'autre. */
export function atelierDuMorceau(morceau: MorceauDeBati, avancer?: (part: number) => void) {
  const { pieces, finir, seuils, ...bati } = batirLeMorceau(morceau, avancer), lots = dessiner(pieces, finir, morceau[0], seuils, porteeDe);
  avancer?.(1);
  return { lots, ...bati };
}
/** Un morceau préparé d'avance : `releve`, ce que la marche, le regard et les portes lisent de toute une ville ; et le dessin de
 *  chacune de ses vues. */
export function preparerLeMorceau(morceau: MorceauDeBati): { releve: BatiDUnMorceau; vues: Record<VueDuBati, DessinDeMorceau> } {
  const bati = batirLeMorceau(morceau), { pieces, finir, seuils, portes } = bati, { ebauche, horizon } = ebaucheDuMorceau(morceau, seuils);
  const lots = dessiner(pieces, finir, morceau[0], seuils, porteeDe), dessin = (siens: LotDeBati[]): DessinDeMorceau => ({ lots: siens, vantaux: [] });
  return {
    releve: releverLeMorceau(bati),
    vues: {
      horizon: dessin(horizon), ebauche: dessin(ebauche), dedans: dessin(lots.filter((l) => l.portee === 'dedans')),
      detail: { lots: lots.filter((l) => l.portee !== 'dedans'), vantaux: portes.flatMap(({ id, vantail }) => (vantail ? [[id, vantail]] : [])) },
    },
  };
}
/** Les pièces du dehors des maisons de `scene`, chacune dans sa silhouette, et leurs portes, au repère du relevé : ce qu'un
 *  dessin vu d'un seul regard en lit. MyEdO/game#5217 */
export function dehorsDuBati(scene: Scene, decors: DecorsDuBati): { pieces: PieceDeBati[]; portes: PorteDuBati[] } {
  const batis = morceauxDuBati(scene, decors).map((morceau) => batirLeMorceau(morceau));
  return { pieces: batis.flatMap(({ pieces, finir }) => pieces.filter((p) => !p.dedans).map(finir)), portes: batis.flatMap(({ portes }) => portes.filter((p) => p.epaisseurM === undefined)) };
}
/** Le relevé du morceau bâti `bati` : ni lot, ni vantail de ses portes. */
function releverLeMorceau({ pieces: _pieces, finir: _finir, seuils: _seuils, portes, ...bati }: ReturnType<typeof batirLeMorceau>): BatiDUnMorceau {
  return { ...bati, portes: portes.map(({ vantail: _vantail, ...porte }) => porte), lots: [] };
}

function batirLeMorceau([scene, decors, enFace, voisines]: MorceauDeBati, avancer?: (part: number) => void, seules?: ReadonlySet<string>) {
  const sienne = (id: string) => !voisines?.has(id);
  /** Le dedans et la cheminée d'une maison ne changent rien à sa voisine. */
  const entiere = ({ emprise: id }: { emprise: string }) => sienne(id) && (!seules || seules.has(id));
  const marchandes = (scene.emprises ?? []).filter((e) => e.batisseur?.type === 'maisonMarchande');
  let faites = 0;
  const etape = <T>(resultat: T): T => {
    avancer?.(++faites / ETAPES);
    return resultat;
  };

  const { atelier, toiture, menuiserie } = batirLesMaisons(scene, true);
  etape(null);
  // `masonry` (`city.js`)
  const angles = etape(reglerLesAngles(atelier.pieces, scene));
  // Un vantail se dessine avec sa porte, sale comme son mur.
  salir(angles.pieces, scene);
  const portes = etape(portesDuBati(scene, angles.pieces, decors.auSol));
  const croisees = etape(poserLesCroisees(angles.pieces, scene, atelier, menuiserie, portes));
  const dehors = batirLeDehors(scene);
  const vis = etape(escaliersDuBati(scene, portes, dehors));
  const contours = emprisesDuBati(scene), vitres = releverLesVitres(croisees.pieces, contours);
  const { batiments, plans, tourelles, sansAcces } = etape(dedansDesMaisons(scene, portes, { vitres, souches: toiture.souches, foyers: decors.foyers, decoupes: decors.decoupes, entiere }));
  const escaliers = [...vis, ...tourelles];
  const aBatir = plans.map((plan, i) => [dehors, plan, batiments[i].emprises[0], delabrementDans(scene)(batiments[i].emprises[0])] as const);
  for (const b of aBatir) batirLesFosses(...b);
  const debutDuDedans = dehors.pieces.length;
  for (const b of aBatir) batirLeDedans(...b);
  for (const e of marchandes) if (e.batisseur?.type === 'maisonMarchande' && e.batisseur.charpente) batirLaCharpente(dehors, e.id, lotDe(e, scene));
  for (const p of dehors.pieces.slice(debutDuDedans)) p.dedans = true;
  const cages = plans.flatMap(({ ascenseurs }, i) => ascenseurs.map((l) => ({ l, emprise: batiments[i].emprises[0] })));
  for (const { l, emprise } of cages) {
    dehors.rattacher(emprise, null, 'habillage');
    batirLaCage(dehors, l);
  }
  const paliers = tourelles.map((tour) => ({ tour, sol: coteDuPalier(tour, 1), hauteurRampe: HAUTEUR_RAMPE }));
  const exterieur = etape(poserLesTourelles(scene, croisees.pieces, atelier, menuiserie, paliers));
  salir(exterieur, scene);
  const ronde = tracerRondes(scene, vis, enFace), tours = dedansDesTours(scene, vis, portes, ronde).filter((p) => sienne(p.id));
  const pieces = etape(ouvrirLeBati(scene, exterieur, portes, vis, tourelles, ronde.baies, plans));
  const siennes = { ...ronde, travees: ronde.travees.filter((t) => sienne(t.emprise)) };
  const { solsFluviaux, courtines, pleins } = poserOuvragesFluviaux(dehors, scene, siennes);
  salir(dehors.pieces, scene);
  vieillirLeDedans(dehors.pieces, scene);
  for (const { id, batisseur: b } of scene.emprises ?? []) if (b?.type === 'maisonMarchande' && b.talus && sienne(id))
    courtines.push(...piedsDuTalus(b.talus, contours.get(id)!.anneau).map((pied) => pied.map(([x, y]) => ({ x, y }))));
  const portails = portailsDesClotures(scene, dehors);
  for (const p of dehors.pieces) pieces.push(p);
  const avantLesCheminees = pieces.length;
  const { conduits, cheminees: sorties, feux: atres } = etape(poserLesCheminees(scene, decors, toiture.souches.filter(entiere), pieces, portes, escaliers, plans));
  salir(pieces.slice(avantLesCheminees), scene);
  const silhouettes = silhouettesDe(scene, conduits), ruines = ruinesDe(scene);
  const cheminees = [...sorties.filter((c) => sienne(c.emprise) && !ruines.a(c.emprise)).map((c) => silhouettes.point(c.emprise, c.bouche)), ...marchandes.filter((e) => sienne(e.id)).flatMap((e) => bouchesDesTourelles(e, scene))];
  const feux = [...atelier.feux, ...dehors.feux, ...atres].filter((f) => sienne(f.emprise) && !ruines.a(f.emprise)).map((f) => ({ ...f, foyer: silhouettes.point(f.emprise, f.foyer) }));
  const usureDansLaScene = (id: string) => { const e = scene.emprises?.find((x) => x.id === id); return e && usureDe(e); };
  portes.push(...portails, ...hersesDesPassages(siennes), ...plans.flatMap((plan, i) => portesDuDedans(plan, batiments[i].emprises[0], usureDansLaScene(batiments[i].emprises[0]))));
  delabrerLesPortes(portes, scene);
  const siens = <T extends { emprise: string }>(liste: readonly T[]) => liste.filter((x) => sienne(x.emprise));
  const ici = batiments.map((b, i) => ({ ...b, plan: plans[i] })).filter((b) => sienne(b.emprises[0]));
  return {
    /** Les pièces à dessiner, ce que les ruines en laissent ; `finir` donne à chacune sa silhouette. */
    pieces: siens(ruiner(pieces, ruines, scene)), finir: (p: PieceDeBati) => silhouettes.piece(p.usure?.delabrement === 1 && !p.vantail ? equarrir(p) : p), seuils: portes, cheminees, feux, portes: siens(portes).filter((p) => ruines.tient(p.emprise, [p.x, (p.baseM ?? 0) + p.hauteur, p.z])), escaliers: siens(escaliers), conduits: [...siens([...conduits, ...cages.map(({ l, emprise }) => pleinDeLaCage(l, emprise))]), ...pleins], solsFluviaux, courtines,
    batiments: ici, plans: [...ici.map((b) => b.plan), ...tours], sansAcces: siens(sansAcces),
    vitres: new Map([...vitres].filter(([id]) => sienne(id))),
  };
}
