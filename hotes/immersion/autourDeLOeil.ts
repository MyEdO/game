/** Le dessin d'une ville au fil de la marche : l'ébauche de chacun de ses morceaux, le détail de ceux que l'œil approche.
 *  MyEdO/game#7374 */
import type { BoiteDuPlan } from '../../src/geometry/indexDeBoites';
import { PORTEES_M } from './portee';

type Point = { x: number; y: number };
/** Un morceau dessiné, caché tant qu'on ne le montre pas. */
export interface Dessin { montrer(oui: boolean): void; oublier(): void }

/** Les distances (m) de l'œil à la boîte d'un morceau : sous `detail`, son détail se lit, juste avant que rien n'en paraisse
 *  (`PORTEES_M.pres`), qui se garde jusqu'à `oubli` ; la ville s'ouvre au détail de `rue` et à l'ébauche d'`horizon`. */
export const ABORDS_M = { rue: 45, detail: PORTEES_M.pres + 5, oubli: PORTEES_M.pres + 20, horizon: 400 };
/** Ce que l'ébauche d'un morceau passe devant le détail d'un autre : elle coûte peu et bouche un vide. */
const HATE_DE_L_EBAUCHE = 8;

const ecart = ({ x0, y0, x1, y1 }: BoiteDuPlan, { x, y }: Point) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));

/** Dessine les morceaux de `boites` autour de l'œil parti de `depart`, `travaux` à la fois, les plus proches d'abord. */
export function dessinerAutour(depart: Point, { boites, travaux, ebaucher, detailler, changer }: {
  boites: readonly BoiteDuPlan[];
  travaux: number;
  ebaucher: (rang: number) => Promise<Dessin>;
  detailler: (rang: number) => Promise<Dessin>;
  /** Un morceau vient de paraître, ou de changer de dessin. */
  changer: () => void;
}) {
  const morceaux = boites.map((boite) => ({ boite, occupe: false, sansDetail: false, ebauche: undefined as Dessin | undefined, detail: undefined as Dessin | undefined }));
  type Morceau = (typeof morceaux)[number];
  let oeil = depart, enCours = 0, arrete = false, auPlus = 0;
  const loin = (m: Morceau) => ecart(m.boite, oeil);
  const manquants = () => morceaux.filter((m) => (!m.ebauche && loin(m) <= ABORDS_M.horizon) || (!m.detail && !m.sansDetail && loin(m) <= ABORDS_M.rue)).length;
  let attente: { avancer: (part: number) => void; finir: () => void; refuser: (raison: unknown) => void } | undefined;

  function verifier() {
    if (!attente) return;
    const reste = manquants();
    attente.avancer(1 - reste / auPlus);
    if (reste) return;
    attente.finir();
    attente = undefined;
  }
  function prochain() {
    let choisi: Morceau | undefined, meilleur = Infinity;
    for (const m of morceaux) {
      if (m.occupe || m.detail) continue;
      const d = loin(m), rang = !m.ebauche ? d / HATE_DE_L_EBAUCHE : d <= ABORDS_M.detail ? d : Infinity;
      if (rang < meilleur) [choisi, meilleur] = [m, rang];
    }
    return choisi;
  }
  async function avancerLe(m: Morceau) {
    const rang = morceaux.indexOf(m);
    if (!m.ebauche) {
      const ebauche = await ebaucher(rang);
      if (arrete) return ebauche.oublier();
      m.ebauche = ebauche;
      ebauche.montrer(true);
    } else {
      const detail = await detailler(rang);
      if (arrete || loin(m) > ABORDS_M.oubli) return detail.oublier();
      m.detail = detail;
      m.ebauche.montrer(false);
      detail.montrer(true);
    }
    changer();
  }
  function lancer() {
    while (!arrete && enCours < travaux) {
      const m = prochain();
      if (!m) return;
      enCours++;
      m.occupe = true;
      avancerLe(m).then(() => {
        m.occupe = false;
        enCours--;
        verifier();
        lancer();
      }, (raison: unknown) => {
        // le morceau reste occupé : sa panne ne se rejoue pas
        enCours--;
        if (arrete) return;
        if (attente && !m.ebauche) attente.refuser(raison);
        else console.warn('Un quartier reste en ébauche.', raison);
        m.sansDetail = true;
        verifier();
        lancer();
      });
    }
  }
  return {
    /** Quand la rue de l'œil est dessinée ; `avancer` reçoit la part faite. */
    ouvrir(avancer: (part: number) => void): Promise<void> {
      return new Promise((finir, refuser) => {
        attente = { avancer, finir, refuser };
        auPlus = Math.max(1, manquants());
        verifier();
        lancer();
      });
    },
    suivre(vers: Point) {
      if (vers.x === oeil.x && vers.y === oeil.y) return;
      oeil = vers;
      for (const m of morceaux) {
        if (!m.detail || loin(m) <= ABORDS_M.oubli) continue;
        m.detail.oublier();
        m.detail = undefined;
        m.ebauche!.montrer(true);
        changer();
      }
      lancer();
    },
    arreter() {
      arrete = true;
      for (const { ebauche, detail } of morceaux) { ebauche?.oublier(); detail?.oublier(); }
    },
  };
}
