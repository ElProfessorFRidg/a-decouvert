// Le nom d'un endroit dans une phrase : « au Beffroi », « à l'Opera Corner », « chez Lidl ».
// Une enseigne se dit « chez », un lieu prend son article d'après son premier mot, ou le dernier
// quand le nom est anglais. Sans indice, « chez » reste juste.
const NAME_M =
    'beffroi bar cafe pub club corner snack restaurant resto bistrot bistro comptoir kebab tabac casino cinema theatre stade musee parc zoo bowling billard marche magasin garage camping hotel palais chateau moulin port quai jardin salon grill diner food truck fournil petrin four relais troquet bouchon caveau cellier carre cercle labo lab studio store shop market house hall room lounge spot temple garden center centre drive express zinc square loft bunker hangar dock macumba network'.split(
      ' ',
    ),
  NAME_F =
    'boulangerie brasserie pizzeria taverne cave boutique pharmacie patisserie epicerie superette friterie creperie sandwicherie boucherie librairie laverie station cantine guinguette cabane maison ferme piscine patinoire salle place gare rotisserie rhumerie cidrerie discotheque alimentation cafeteria trattoria cantina bodega plage villa fabrique cuisine table chope mousse pinte halle galerie fnac poste sncf ratp'.split(
      ' ',
    ),
  NAME_S = 'halles arcades galeries caves docks copains freres'.split(' '),
  NAME_G = new Map([
    ...NAME_M.map(w => [w, 'le ']),
    ...NAME_F.map(w => [w, 'la ']),
    ...NAME_S.map(w => [w, 'les ']),
  ]),
  // Ici, un nom inconnu est un lieu, pas une enseigne
  NAME_PLACE = new Set('bar boite chicha billard cine theatre musee festival parc'.split(' ')),
  NAME_ART = /^(le |la |les |l['’] ?)(?=\S)/i,
  // « Au Bureau », « Chez Marcel » : le nom contient déjà le mot
  NAME_AT = /^(au|aux|chez|à la|a la|à l['’]) ?/i;
const nameCat = n => TX.find(t => t.amt < 0 && recatName(t) === n)?.cat;
/** [article, reste du nom] ; l'article est vide pour une enseigne ou une personne. */
function nameBits(name, cat = nameCat(name)) {
  const own = name.match(NAME_ART);
  if (own) return [own[1].toLowerCase().replace(/['’] ?$/, "'"), name.slice(own[0].length)];
  if (name[0] === '[' || NAME_AT.test(name)) return ['', name];
  const W = plain(name)
      .replace(/[^a-z0-9' ]/g, ' ')
      .split(' ')
      .filter(Boolean),
    first = W[0] || '';
  // « 3 Brasseurs », « Trois Rois »
  const many = W.length > 1 && /^([2-9]|1\d|deux|trois|quatre|cinq|sept)$/.test(first),
    g =
      NAME_G.get(first) ||
      NAME_G.get(W.at(-1)) ||
      (NAME_PLACE.has(cat)
        ? many
          ? 'les '
          : /(erie|ette|elle|ance|tion|iere|euse)$/.test(first)
            ? 'la '
            : 'le '
        : '');
  if (!g || g === 'les ') return [g, name];
  return [
    /^([aeiou](?!')|h(otel|opital|orloge|uitre|ippo|eure|erbe))/.test(first) && first !== 'onze'
      ? "l'"
      : g,
    name,
  ];
}
const NAME_CHEZ = { 'le ': 'au ', 'la ': 'à la ', "l'": "à l'", 'les ': 'aux ' },
  NAME_DE = { 'le ': 'du ', 'la ': 'de la ', "l'": "de l'", 'les ': 'des ' };
/** « le Beffroi », « Lidl » */
const nameThe = (n, c) => nameBits(n, c).join('');
/** « au Beffroi », « chez Lidl » */
function nameAt(n, c) {
  const [a, x] = nameBits(n, c);
  return a ? NAME_CHEZ[a] + x : NAME_AT.test(n) ? n[0].toLowerCase() + n.slice(1) : 'chez ' + n;
}
/** « du Beffroi », « d'Amazon » */
function nameOf(n, c) {
  const [a, x] = nameBits(n, c);
  return a ? NAME_DE[a] + x : (/^[aeiou]/.test(plain(n)) ? "d'" : 'de ') + n;
}
/** Pose un nom dans un texte à trous : `find` rend le nom du trou, ou rien. */
const namePut = (t, find) =>
  t.replace(/(?<![\p{L}\d])(?:(chez|à|de) )?(\{m\}|\[[^\]]*\])/giu, (all, prep, hole, at) => {
    const [n, c] = find(hole.slice(1, -1)) || [];
    if (!n) return all;
    const p = prep?.toLowerCase(),
      said = p === 'de' ? nameOf(n, c) : p ? nameAt(n, c) : nameThe(n, c),
      // Une enseigne garde son écriture ; seul l'article prend la majuscule du début de phrase
      start = p ? prep[0] !== p[0] : said !== n && /(^|\n|[.!?|] )$/.test(t.slice(0, at));
    return start ? cap(said) : said;
  });
