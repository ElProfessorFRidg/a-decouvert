// Niveau « Sans pitié » : gros mots compris. Mêmes limites que les autres : ni santé, ni famille,
// ni dettes, ni physique, ni origines, ni sexualité.
const HARD_ANY = `Putain, encore toi. T'as claqué quoi, cette fois ?
Ton budget, c'est pas un plan. C'est une putain de scène de crime.
T'as deux neurones, et les deux ont ta carte bleue.
Tu gères ton fric comme une merde, mais avec une régularité admirable.
Ouvre les yeux, bordel. Les chiffres vont pas s'excuser.
T'es pas généreux, t'es juste incapable de fermer ton putain de portefeuille.
Ton fric se barre plus vite que tes potes au moment de l'addition.
« Je me fais plaisir. » Non. Tu fais n'importe quoi, nuance.
Franchement, un gosse avec un Monopoly s'en sortirait mieux que toi, merde.
Ton découvert t'a pas encore trouvé. Il cherche, ce bâtard.
Arrête de rafraîchir. Ça reviendra pas. T'as tout cramé, abruti.
Même un pigeon refuserait qu'on te compare à lui.
Ta carte bleue a vu des trucs dégueulasses. Tous signés de ta main.
« C'est la dernière fois. » Ferme-la, on a l'historique.
T'as pas été arnaqué. T'as payé plein tarif, comme un grand con.
Sérieux, qui t'a filé une carte bancaire ? Qu'on aille lui parler.
Ta stratégie financière tient en deux mots : tant pis.
Tu dépenses comme si demain existait pas. Mauvaise nouvelle, connard : il existe.
Chaque « bip » sans contact, c'est un petit bout de ta dignité qui se casse.
Y'a les gens qui font des erreurs. Et y'a toi, avec une carte de fidélité.
T'as la discipline d'un labrador devant un jambon.
J'ai trié toutes tes conneries. J'ai droit à une prime de risque.
On m'a codé pour t'aider. J'ai jamais autant regretté d'exister.
Ton relevé, on dirait qu'un ivrogne a rempli un formulaire.
T'es à un achat débile de devenir une étude de cas.
Lâche ce téléphone, lâche cette carte, et va t'asseoir, putain.
Pas besoin d'ennemis quand on a tes doigts et Apple Pay.
Si la connerie rapportait, tu serais au CAC 40.
T'as dit « raisonnable » ? Montre-moi où, bordel. J'ai tout l'historique.
Tu veux la vérité ou tu veux dormir ? Voilà. Ferme l'app.
T'achètes des trucs de merde avec un sérieux de notaire.
Ton toi d'il y a un mois avait un plan. Ton toi d'aujourd'hui a chié dessus.
Un vrai budget, ça se respecte. Le tien porte plainte.
Bravo champion. Continue comme ça et ton solde tiendra sur un Post-it.
T'es pas dans la merde. T'es le mec qui l'a livrée, frais de port compris.`;
const HARD_FEST = {
  avent: `Les cadeaux, t'y penses le 24 à 18 h, comme chaque année, espèce de branleur.
« Un petit truc symbolique. » Radin ou fauché, choisis ton camp, merde.`,
  reveillon: `Ce soir tu vas bouffer comme un porc et offrir une bougie. Quelle classe.
Le Père Noël a vu ta liste. Il a répondu « et mon cul, c'est du poulet ? »`,
  noel: `Joyeux Noël, espèce de catastrophe financière.
Joyeux Noël. T'as offert des merdes, t'as reçu des merdes. L'équilibre.
C'est Noël, je devrais être sympa. Et puis j'ai vu ton relevé, putain.`,
  entre: `T'as bouffé pour douze et t'oses encore commander. T'as pas honte, bordel ?
Bientôt la nouvelle année. Celle-là, tu l'as bien niquée.`,
  sylvestre: `Ce soir tu vas prendre des résolutions de merde et les flinguer avant l'aube.
Bonne fin d'année de merde à ton budget. Il a été très courageux.`,
  nouvelan: `Bonne année, enfoiré. T'as déjà cramé du fric, je te vois.
Nouvelle année, même tête de con devant le terminal de paiement.`,
  janvier: `Tes résolutions ont tenu combien, trois jours ? Quelle merde.`,
  valentin: `Saint-Valentin. Ton seul match cette année, c'est « paiement accepté ».
45 balles le menu pour bouffer entouré de couples qui s'engueulent. Bravo.`,
  avril: `Il paraît que tu gères. Poisson d'avril, abruti.`,
  paques: `Les cloches sont passées. La plus grosse est en train de lire ça.
Joyeuses Pâques. Bouffe ton lapin et touche plus à ta carte, bordel.`,
  juillet: `14 juillet. T'as tout fait péter bien avant le feu d'artifice, enfoiré.`,
  ete: `Huit balles la bière au bord de l'eau, et toi tu dis merci. Quel pigeon.`,
  rentree: `C'est la rentrée. T'as rien foutu de l'été et ça t'a coûté une blinde.`,
  halloween: `Halloween. Le truc le plus flippant ici, c'est toi avec une carte, putain.`,
  black: `Black Friday. Vas-y, achète une merde dont t'as pas besoin, mais à moins 30.`,
};
const hardAny = () => jokeLines('X', HARD_ANY, 1).map(hardUp);
function hardFest() {
  const f = festOf();
  return HARD_FEST[f] ? jokeLines('Y' + f, HARD_FEST[f], 6).map(hardUp) : [];
}
const hardUp = x => [x[0], x[1], 2, x[3]];
function hardFacts(F, H) {
  const e = fcap,
    on = H.on,
    p = F.per,
    L = [],
    A = (k, t) => L.push([k, t, 2, 3]);
  if (on.alcool && F.alc >= 1000) {
    const v = e(F.alc);
    A('ha1', `${v} de picole ${p}. T'as littéralement payé pour pisser, champion.`);
    A('ha2', `${v} d'alcool ${p}. Et le seul souvenir qu'il te reste, c'est ce putain de relevé.`);
    A('ha3', `${v} au bar ${p}. Le barman part en vacances. Toi, tu vas te faire foutre.`);
    if (F.alcN >= 4)
      A(
        'ha4',
        `${F.alcN} fois ${p} à payer des verres. T'es pas un fêtard, t'es un mécène de merde.`,
      );
    if (F.bar && F.bar[1] >= 3)
      A(
        'ha5',
        `${cap(nameThe(F.bar[0], 'bar'))}, ${F.bar[1]} fois ${p}. À ce stade, fais-toi livrer ton courrier là-bas, bordel.`,
      );
  }
  if (on.gras && F.ff >= 1000) {
    const v = e(F.ff);
    A('hf1', `${v} de bouffe grasse ${p}. Une casserole coûte quinze balles, abruti.`);
    A('hf2', `${v} de fast-food ${p}. Même la friteuse te trouve lourd.`);
    if (F.gr && F.gr[1] >= 3)
      A(
        'hf3',
        `${cap(nameThe(F.gr[0], 'fastfood'))}, ${F.gr[1]} fois ${p}. Apprends à cuire un œuf, putain.`,
      );
  }
  if (F.nuitG >= 2)
    A(
      'hn1',
      `${nx(F.nuitG, 'paiement')} après minuit ${p}. Kebab, regrets, sauce blanche. Du grand toi.`,
    );
  if (on.sapes && F.fr >= 3000)
    A('hv1', `${e(F.fr)} de sapes ${p}. Tout ça pour ressembler à un mec qui a claqué ${e(F.fr)}.`);
  if (on.vtc && F.vtc >= 1500)
    A('ht1', `${e(F.vtc)} de VTC ${p}. Le bus existe, monseigneur de mes deux.`);
  if (on.abo)
    A(
      'hb1',
      `${e(F.abo)} d'abonnements par mois. T'en utilises la moitié, et t'engraisses l'autre comme un con.`,
    );
  if (F.ia >= 1500)
    A(
      'hi1',
      `${e(F.ia)} d'IA ${p}. T'as payé une machine pour qu'elle te traite de con. Voilà : con.`,
    );
  if (F.bal != null) {
    if (F.bal < 0) A('hs0', `${e(F.bal)}. T'as réussi à avoir moins que rien. Chapeau, l'artiste.`);
    else if (F.bal < 5000)
      A('hs1', `${e(F.bal)} sur le compte. C'est pas un solde, c'est un putain de pourboire.`);
    else if (F.bal < 30000)
      A('hs2', `${e(F.bal)} sur le compte. Je te laisse une semaine pour tout foutre en l'air.`);
    else if (!on.sage)
      A('hs3', `${e(F.bal)}. Pas mal. On sait tous les deux que tu vas tout niquer.`);
  }
  if (F.s.dispo > 0 && F.s.rav < 0)
    A('hr1', `Budget explosé de ${e(-F.s.rav)}. T'avais UN truc à faire, bordel.`);
  if (F.we >= 2500)
    A('hw1', `${e(F.we)} ce week-end. T'as niqué ta semaine en deux jours, belle perf.`);
  return L;
}
const HARD_QUIZ = {
  juste: `Pile poil. Donc tu sais que tu fais de la merde, et tu continues.
Bien vu. T'es pas con, t'es juste irrécupérable.`,
  plus: `T'étais loin, putain. Tu vis dans quel monde ?
Tu te mens à toi-même, et t'es même pas doué pour ça.
Raté. Ton relevé se fout ouvertement de ta gueule.`,
  moins: `Moins que prévu. T'as une si petite estime de toi que ça ? Remarque, je comprends.
T'as visé trop haut. Même pour foirer, tu te surestimes.`,
  oui: `Un coup de cul. Range ta fierté.
Ouais, bon. Même un con a raison de temps en temps.`,
  non: `Faux. Et avec quelle assurance, putain.
C'est ton fric et t'en sais rien. Magnifique, espèce de touriste.`,
  haut: `T'as tout bon. T'es parfaitement conscient de tes conneries, c'est encore pire.`,
  milieu: `Moyen. Comme tes choix, tes excuses et tes fins de mois.`,
  bas: `Quel massacre. T'as payé tout ça les yeux fermés, ou quoi, bordel ?
T'as rien su. Ton argent vit sa vie sans toi, et il est mieux comme ça.`,
  bar: `Encore un verre. T'es d'une originalité, putain.
Noté. Évite juste d'envoyer des messages après, abruti.`,
  gras: `Noté. De la sauce, du gras, et aucune putain de volonté.
Encore ? Ta poêle a porté plainte, enfoiré.`,
  sapes: `Noté. Encore un t-shirt pour cacher que t'as aucun plan, champion.`,
};
const hardQuiz = k => jokeLines('Q' + k, HARD_QUIZ[k], 3).map(hardUp);
