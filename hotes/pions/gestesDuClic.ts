/** LES GESTES QU'UN JOUEUR DEMANDE À L'HÔTE (MyEdO/game#6358, MyEdO/game#7875) : un à la fois ; ceux qu'un même clic joue (`Jeu`, sa `suite`)
 *  partent l'un après l'autre, chacun quand le précédent est joué, et rien d'autre ne part entre-temps. */
export interface GestesDuClic {
  demander(action: string, args: unknown[]): void;
  /** Le geste parti est joué : le suivant du même clic part. */
  joue(): void;
  /** Le geste parti est refusé, ou sa partie close : le reste du clic est oublié. */
  oublier(): void;
}

/** `envoyer` porte un geste à l'hôte. */
export function gestesDuClic(envoyer: (action: string, args: unknown[]) => void): GestesDuClic {
  let parti = false, enClic = false;
  let restent: Parameters<typeof envoyer>[] = [];
  const partir = (geste: Parameters<typeof envoyer> | undefined): void => {
    parti = geste !== undefined;
    if (geste) envoyer(...geste);
  };
  return {
    demander(...geste) {
      if (parti) {
        if (enClic) restent.push(geste);
        return;
      }
      enClic = true;
      queueMicrotask(() => { enClic = false; });
      partir(geste);
    },
    joue: () => partir(restent.shift()),
    oublier() {
      restent = [];
      partir(undefined);
    },
  };
}
