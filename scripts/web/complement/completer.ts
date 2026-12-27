/**
 * Le fil d'une page tient sa donnée sans ses longs textes, ses dessins ni le corps de sa campagne, que `complements.mjs` a sortis du paquet : chacun
 * se lit à sa place comme s'il y était. Le complément se télécharge en fond une fois la page montée ; une lecture qui le
 * devance le demande sur-le-champ, le noyau restant synchrone. #7810
 */

/** Une place vidée de la donnée : le chemin de l'objet qui la porte, puis ses clés. */
type Place = readonly [chemin: readonly (string | number)[], cles: readonly string[]];

/** Le texte de l'`url`, lu avant de rendre la main ; sous Node, où une recette importe la page construite, au disque. */
function lireSurLeChamp(url: string): string {
  if (typeof XMLHttpRequest === 'undefined') return process.getBuiltinModule('node:fs').readFileSync(new URL(url), 'utf8');
  const demande = new XMLHttpRequest();
  demande.open('GET', url, false);
  demande.send();
  if (demande.status !== 200) throw new Error(`Complément de la donnée introuvable (${demande.status}) : ${url}`);
  return demande.responseText;
}

/** Le téléchargement de fond, un complément à la fois : la lecture qui en devance un ne partage pas la ligne avec tous. */
let file: Promise<void> | undefined;

/** Rend `donnee`, chaque place de `places` lue au complément `url`, une liste de valeurs dans l'ordre des places. */
export function completer<T extends object>(donnee: T, places: readonly Place[], url: string): T {
  let texte: string | undefined;
  let valeurs: readonly unknown[] | undefined;
  const valeur = (rang: number): unknown => {
    valeurs ??= JSON.parse(texte ?? lireSurLeChamp(url)) as unknown[];
    texte = undefined;
    return valeurs[rang];
  };
  /** Télécharge le complément en fond ; un échec le laisse à la lecture qui le demande. */
  const devancer = async () => {
    const lu = valeurs ? undefined : await fetch(url).then((r) => (r.ok ? r.text() : undefined), () => undefined);
    if (!valeurs) texte = lu;
  };
  // Un fil de fond ne télécharge que ce qu'il lit, et la page, qu'après son premier écran, monté d'un bloc à son évaluation.
  if (typeof document !== 'undefined') file = (file ?? new Promise<void>((montee) => { setTimeout(montee); })).then(devancer);
  let rang = 0;
  for (const [chemin, cles] of places) {
    const porteur = chemin.reduce<object>((o, pas) => Reflect.get(o, pas) as object, donnee);
    for (const cle of cles) {
      const place = rang++;
      const poser = (value: unknown) => Object.defineProperty(porteur, cle, { value, writable: true, enumerable: true, configurable: true });
      Object.defineProperty(porteur, cle, {
        enumerable: true, configurable: true, set: poser,
        get() {
          const lue = valeur(place);
          poser(lue);
          return lue;
        },
      });
    }
  }
  return donnee;
}
