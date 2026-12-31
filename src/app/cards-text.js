// Textes des cartes à partager. « ! » : trash, « # » : sans pitié. Les valeurs entre accolades
// viennent de `tuFacts` : une carte ne dit rien qui ne soit pas dans les opérations.
const CD_TICKET = {
  shop: `Au pigeon content
Chez Bip
La bonne poire
Au bout du rouleau
Sans contact ni regret
Craquage et fils`,
  extra: `Dont réflexion|0 %
Dont utile|non
Remise dignité|épuisée
Points fidélité|trop
Regrets|à venir
Sac|de nœuds
Volonté|en rupture
Bon sens|sur commande
!Honte|offerte
!Rendu cerveau|rien
#Bordel|compris
#Conseil gratuit|arrête, putain`,
  foot: `Ni repris, ni échangé, ni assumé.
Merci de votre faiblesse.
Conservez ce ticket. Pour le procès.
À très vite. On sait que c'est vrai.
!Ouvert tous les jours, à cause de vous.
!Une enquête de satisfaction est ouverte. Une enquête tout court, aussi.
#Merci abruti, et à très vite.
#On vous aime. Enfin, on aime votre carte, putain.`,
};
// Matière : ce qu'on lui reproche quand elle marche trop bien
const CD_NOTES = {
  alcool: `Élève moteur. Entraîne les autres.
Très assidu, surtout le soir.
!Connaît la carte par cœur. Rien d'autre.
#Major de promo. Quelle fierté, putain.`,
  gras: `Participation excellente.
Toujours le premier servi.
!Vit sur place.
#Redouble le menu maxi, l'abruti.`,
  livraison: `N'a pas quitté sa chaise du trimestre.
!Fait venir ses devoirs tout prêts.
#Trop flemmard pour rater une casserole, bordel.`,
  sapes: `Présentation soignée. Fond inexistant.
!Change de tenue, pas de résultats.
#Bien sapé pour un fauché, putain.`,
  vtc: `Refuse de marcher en sortie scolaire.
!Arrive en retard, mais en berline.
#Le bus existe, putain. Personne lui a dit.`,
  resto: `Un avis sur tout, surtout sur la carte.
!Note les plats. Pas les prix.
#Mange comme un ministre, paye comme un con.`,
  cafe: `Agité en fin de matinée.
!Carbure. N'avance pas.`,
  boul: `Laisse des miettes partout.
!Vient pour une baguette. Repart en brioche.`,
  grignote: `Mange en classe.
!Connaît le distributeur mieux que le cours.`,
  jeux: `Concentré. Pas sur le cours.
!Niveau 80 en jeu. Niveau 3 en budget.`,
  tech: `Change de calculatrice trop souvent.
!Matériel de pointe. Usage : aucun.`,
  activites: `Toujours volontaire pour sortir.
!Présent partout, sauf ici.`,
};
const CD_LOW = {
  sport: `Dispensé. Personne sait pourquoi.
Jamais vu en cours.
!Le prof pense que c'est une légende.
#A séché tout le mois, ce feignant.`,
  epargne: `Copie blanche.
Absent aux deux contrôles.
!A mangé sa copie.
#A rendu un menu à la place, putain.`,
  courses: `Confond frigo et décoration.
!Pense que le riz pousse en barquette.`,
  calcul: `Ne sait pas soustraire.
Confond budget et suggestion.
!A demandé si ça repoussait.
#Compte sur ses doigts, et se trompe, bordel.`,
};
const CD_BULL = {
  gen: `Des capacités. Aucune envie de s'en servir.
Excellent dans toutes les matières qui coûtent.
Bavarde trop avec les terminaux de paiement.
!Le conseil de classe a ri. Puis il a eu peur.
!Beaucoup d'efforts pour un résultat aussi vide.
#Félicitations du jury : aucune. Putain, aucune.
#On cherche encore une filière où ça passe. Bordel, y'en a pas.`,
  sage: `Élève sérieux. C'est presque inquiétant.
Rien à signaler. On a pourtant cherché.
Du travail propre. Continue.
!Chiant, mais solvable.
!On l'aime bien. On s'ennuie, mais on l'aime bien.
#Putain, un premier de la classe.`,
  stamp: `Redouble
Avertissement
!Conseil de discipline
#Foutu`,
};
const CD_AVIS = {
  shop: `Un client en or. On a refait la vitrine grâce à lui.
{n} fois en 30 jours. On l'attend plus, on l'espère.
Vient si souvent qu'on l'a compté dans l'inventaire.
!On lui a proposé un casier. Il a demandé s'il y avait plus grand.
!Le jour où il arrête, on dépose le bilan.
#Un pigeon. Un vrai. On l'adore, putain.
#Il dit « comme d'habitude ». On rigole pas devant lui, on attend.`,
  vtc: `S'assoit derrière, dit rien, paye. Parfait.
!Quatre cents mètres. Il a dit « c'est loin ».
#J'ai même pas eu le temps de passer la seconde, putain.`,
  livret: `Jamais vu. Paraît qu'il existe.
!Il m'a ouvert, il m'a regardé, il est parti.
#Dix euros et une promesse. Quel escroc.`,
  frigo: `Une sauce, un citron, zéro projet.
!Il m'ouvre, il soupire, il me referme.
#Il cherche quoi, putain ? Il a rien acheté.`,
  livreur: `Il ouvre avant que je sonne. J'ai peur.
!Toujours le même jogging. Je juge pas. Si, un peu.`,
  carte: `Fatiguée. Je demande une mutation.
!Je chauffe plus que ses plaques de cuisson.
#Lâche-moi, putain. Deux jours. Juste deux jours.`,
  baskets: `Comme neuves. Malheureusement.
!Sorties une fois. C'était pour la photo.`,
  placard: `Je ferme plus. Il a dit « j'ai rien à me mettre ».
!Y'a des étiquettes là-dedans qui ont vu trois saisons.`,
  reveil: `On se parle plus avant midi.
!À l'heure où je sonne, lui, il rentre.`,
  solde: `Des hauts, des bas. Surtout des bas.
!Il me regarde d'un œil. L'autre a trop peur.`,
};
// Conversations avec mon compte. « > » : ce que je réponds
const CD_SMS = {
  tard: [
    `T'étais où, {d} à {h} ?
> chez moi, je dormais
{m}, {v}.
> c'est pas moi
C'est ta carte.
> on me l'a volée ??
Avec ton visage ?`,
    `Réunion. Maintenant.
> quoi encore
{D}, {h}. {m}.
> ça me dit rien
{v}.
> ah
Voilà.`,
    `!{h}. {m}. {v}.
> je dormais
Ta carte est somnambule, alors.
> voilà`,
  ],
  fid: [
    `On y retourne ?
> où ça
Fais pas semblant.
> non je fais gaffe ce mois-ci
{m} : {n} fois en 30 jours.
> juste un petit truc vite fait
C'est ce que t'as dit les {n} fois.`,
    `> pourquoi t'es vide
Assieds-toi.
> dis
{m}. {n} fois. {v}.
> t'es sûr que c'est moi ?
Eux, ils t'ont pas oublié.`,
    `#{m}.
> quoi {m}
{n} fois en 30 jours, putain.
> j'aime bien
Moi aussi, j'aimais bien avoir de l'argent.`,
  ],
  rythme: [
    `> j'ai pas les moyens de partir en vacances
{m} : {x} par an, à ce rythme.
> c'est quoi le rapport
Relis.
> ah
Voilà.`,
    `!{x} par an chez {m}.
> c'est pas tant que ça
Ça dépend. T'es riche ?
> non
Alors c'est tant que ça.`,
  ],
  paie: [
    `Ta paie est arrivée !
> enfin. là je mets de côté
{n} jours plus tard :
Il en reste la moitié.
> elle est passée où ??
J'ai une liste. T'es assis ?`,
    `> c'est quand la prochaine paie
Pourquoi ?
> pour savoir
La moitié de la dernière a tenu {n} jours.
> ok. c'est quand`,
  ],
  prel: [
    `> c'est quoi ce prélèvement {m} ?
{v}. Tous les mois.
> depuis quand ??
Depuis « je résilie demain ».
> je résilie demain
Je sais.`,
    `#{m}, {v} par mois. Tu l'utilises ?
> oui
Quand ?
> bientôt
Résilie, abruti.`,
  ],
  serre: [
    `> il reste combien
{v} pour {n} jours.
> par jour ??
Non.
> en tout ??
En tout.
> je vais faire des pâtes
Elles t'attendaient.`,
  ],
  double: [
    `{m}. Encore ?
> j'y suis allé qu'une fois
{n} fois. Le même jour.
> j'avais oublié un truc
Ta dignité ?`,
  ],
  der: [
    `{m}, {v}, {q}.
> c'était une urgence
Quel genre d'urgence ?
> ...
> une envie
C'est pas une urgence, une envie.`,
  ],
  heures: [
    `> je peux m'offrir un petit truc ?
Tu l'as déjà fait.
> combien
{v} {x}.
> ça va
{h} de boulot.
> ça va pas`,
  ],
  record: [
    `{D}. On en parle ?
> non
{n} paiements. {v}. Une seule journée.
> j'étais fatigué
Pas ta carte.`,
  ],
  rafale: [
    `Dis.
> oui
{D}, entre {h} et {x}.
> j'ai rien fait
{n} paiements.
> j'ai presque rien fait`,
  ],
  zero: [
    `{n} jours à zéro sur les 30 derniers.
> t'as remarqué ?
Je remarque tout.
> alors ?
Alors merci.`,
  ],
  baisse: [
    `{X} : {n} % de moins qu'avant.
> et ?
Et rien. C'est bien.
> t'es malade ?
Je profite. Laisse-moi.`,
  ],
  hausse: [
    `{X} : {n} % de plus qu'avant.
> c'est l'inflation
Non.
> un peu quand même
C'est toi, l'inflation.`,
  ],
  annee: [
    `> raconte-moi une histoire qui fait peur
{v} {x} depuis janvier.
> non
Fin.`,
  ],
  duel: [
    `{v} {a}.
> et ?
{w} {b}.
> c'est juste deux chiffres
C'est surtout un aveu.`,
  ],
  suite: [
    `On fait une pause demain ?
> évidemment
{n} jours d'affilée que tu paies un truc.
> demain, promis
Je t'ai mis un rappel. Tu l'as payé.`,
  ],
  mini: [
    `{v} chez {m}. Par carte.
> et alors
Alors t'avais même pas ça en pièces.`,
  ],
  gros: [
    `{m}. {v}.
> c'est un investissement
Ça rapporte combien ?
> ...
> de la joie
Je note zéro.`,
  ],
  large: [
    `> il reste combien
{v} pour {n} jours.
> c'est bien, ça ?
C'est bien.
> je peux fêter ça ?
NON.`,
  ],
  part: [
    `> je dépense dans quoi, en vrai
{n} % en {x}.
> et le reste ?
Le reste essaie de survivre.`,
  ],
  jour: [
    `On est quel jour ?
> {d}
Aïe.
> quoi
{v} en moyenne, le {d}.`,
  ],
  apres: [
    `Paie reçue !
> enfin. cette fois je gère
{m}, {v}.
> c'était prévu
C'était le même jour.`,
  ],
};
// Avant une chute qui n'a pas de constat
const CD_OPEN = `Faut qu'on parle.
T'as deux minutes ?
Assieds-toi.
C'est pas une question.
J'ai refait les calculs.
Tu vas pas aimer.
!Pose ton téléphone. Enfin non, lis d'abord.
!J'ai montré tes comptes à personne. Par pitié.`;
const CD_SMSEND = `Bonne nuit.
Je dis ça, je dis rien.
!Je t'aime bien. Mais je témoignerai.
!Je garde les captures.
#T'es fatigant, putain.
#Rends-moi à la banque, abruti.
#Je mérite mieux que toi, bordel.`;
// Une de journal : titre, puis chapeaux
const CD_UNE = {
  fid: `{n} fois au même endroit en 30 jours
=
{m} parle d'un « miracle économique ». Lui parle d'un « petit passage vite fait ».
!Chez {m}, on a ouvert une deuxième caisse. Rien que pour lui.
#{m} remercie son pigeon. Le pigeon remercie {m}. Tout va bien, putain.`,
  tard: `À {h}, sa carte marchait encore
=
{D}, {m}, {v}. Le suspect affirme qu'il « dormait ».
!{D}, {m}, {v}. Un témoin décrit un individu très sûr de lui.
#{D}, {m}, {v}. « J'étais frais », jure cet abruti.`,
  paie: `La moitié d'une paie disparaît en {n} jours
=
Un seul suspect. Ils vivaient ensemble.
!Les recherches continuent. Surtout sur son relevé.
#« Je comprends pas », répète le coupable. Putain, nous si.`,
  heures: `{h} de travail pour {v} {x}
=
« Je referais tout pareil », assure-t-il. Personne n'avait posé la question.
#« Ça valait le coup », dit l'abruti, qui embauche demain à 8 h.`,
  rythme: `{x} par an : le prix de « juste cette fois »
=
À ce rythme, {m} pourra bientôt lui verser un dividende.
#À ce rythme, {m} lui doit une statue. Une petite. Avec une gueule de pigeon.`,
  duel: `{v} {a}, {w} {b}
=
Deux chiffres, un adulte, aucune explication.
!Les spécialistes ont relu trois fois. C'est bien dans cet ordre.`,
  record: `{n} paiements en une seule journée
=
{D} restera dans les mémoires. Pas dans la sienne.
!{D} : {v}. Le terminal a demandé une pause.`,
  large: `Il reste encore de l'argent
=
{v} pour {n} jours. Les autorités restent prudentes.
!{v} pour {n} jours. On attend la suite avec inquiétude.`,
};
const CD_PRESSE = {
  nom: `Le Découvert
Le Petit Dépensier
La Dépêche du Bip`,
  bref: `Météo|Averses de prélèvements. Éclaircies nulle part.
Horoscope|Évite les terminaux. Et les vitrines. Et ton lit après minuit.
Recette|De l'eau, des pâtes, un peu de dignité (facultatif).
Annonces|Cherche volonté, même usée. Faire offre.
Économie|Elle a rappelé. Personne a décroché.
Culture|Son relevé, en poche. Une tragédie.`,
};
const CD_WANTED = {
  pour: {
    fid: '{n} passages chez {m} en 30 jours',
    double: '{n} fois chez {m} dans la même journée',
    tard: '{m} à {h}, sans témoin',
    record: '{n} paiements en une seule journée',
    paie: 'Moitié d’une paie envolée en {n} jours',
    prel: '{x} par an chez {m}, sans y penser',
    rafale: '{n} paiements entre {h} et {x}',
  },
  signe: `Paye sans contact. Regrette sans délai.
Dit « c'est la dernière ». C'est jamais la dernière.
Se cache derrière des sacs.
Dernière position connue : devant un terminal.
Connu pour ses « petits plaisirs ».
!Dangereux, mais seulement pour son compte.
#Récidiviste. Aucun remords, putain.
!Armé d'une carte. S'en sert mal.
#Extrêmement con. Ne pas approcher avec un terminal.`,
};
const CD_DECES = {
  suite: `La cérémonie aura lieu à la caisse.
On lui avait dit de faire attention.
Il était si jeune. Et si mal géré.
!L'assassin sera présent. Il paiera sans contact.
#Son assassin va bien, putain. Il a même repris un dessert.`,
  fin: `Ni fleurs, ni virements.
Une minute de silence. Pas de bip.
!Merci de ne pas envoyer d'argent. Il le dépenserait.
#Repose en paix. Avec lui, t'avais aucune chance, bordel.`,
};
// Le chiffre, ce qu'il compte, puis une ligne. Sans préfixe, elle reste sérieuse
const CD_NUM = {
  fid: `{n}|passages chez {m} en 30 jours.
=
C'est plus une habitude, c'est un abonnement.
Je les ai comptés deux fois. Même résultat.
Et chaque fois, c'était « vite fait ».
!Y'a des mariages avec moins de rendez-vous.
!J'y vais plus souvent que chez mes potes.
!Aucune carte de fidélité est assez grande.
#Qu'ils me versent un salaire, putain.
#Un aimant et un con. Devine lequel je suis.`,
  rythme: `{x}|par an chez {m}, si je continue comme ça.
=
Par petits bouts, ça faisait moins peur.
Dit comme ça, hein.
J'aurais préféré pas savoir.
!C'est des vacances. Que je prendrai pas.
!C'est presque un actionnaire, à ce stade.
#Je me suis fait dépouiller, et j'ai dit merci.
#Voilà ce que coûte un con à l'année. Moi, en l'occurrence.`,
  heures: `{h}|de boulot pour payer {v} {x}.
=
Une vraie semaine passe plus vite que ça.
Le temps, lui, il se rembourse pas.
Je referais peut-être pas l'échange.
!J'ai pointé pour ça.
!Mon patron et moi, on bosse pour les mêmes gens.
#J'ai vendu ma vie au kilo, putain.
#Esclave, mais bien servi.`,
  record: `{v}|en une seule journée. {D}, {n} paiements.
=
Une date à retenir. Ou pas.
Je m'en souviens à peine. Mon compte, très bien.
!Le terminal a demandé une pause.
!On devrait en faire un jour férié.
#Quelqu'un aurait dû me plaquer au sol.
#C'était pas une journée, c'était un braquage.`,
  tard: `{h}|et je payais {v} chez {m}.
=
Rien de bien ne se paie à cette heure-là.
Demain, ça faisait moins cher.
!L'heure où on a plus d'amis, juste un sans contact.
!Mon cerveau dormait. Ma carte, non.
#À cette heure-là, même les voleurs dorment, putain.
#Personne m'a arrêté. Bande de lâches.`,
  zero: `{n}|jours sans rien dépenser, sur 30.
=
Ça se voit pas de l'extérieur. Moi, je sais.
Un jour à la fois. Ça marche.
C'est plus que la plupart des gens.
!On m'a demandé si j'étais malade.
!Ma carte a cru que j'étais mort.
#Et sans pleurer. Enfin, presque, putain.`,
  paie: `{n} jours|pour voir partir la moitié d'une paie.
=
Le mois en compte trente.
Le reste, c'est de l'apnée.
!Un yaourt tient plus longtemps.
!Elle avait même pas posé ses valises.
#Je l'ai pas dépensée, je l'ai abattue.
#Même un poisson rouge me survit, putain.`,
  suite: `{n}|jours d'affilée avec au moins une dépense.
=
Aucun jour de repos. Pour personne.
Demain, j'essaie zéro.
!Le seul truc que j'arrive à tenir.
!Duolingo est jaloux.
#Même les cons font des pauses. Moi, non.`,
  baisse: `{n} %|de moins en {X}, en un mois.
=
Personne applaudit. Alors je le fais.
C'est moi qui l'ai fait.
Le plus dur, c'est le mois d'après.
!Je me reconnais plus.
#Pas mal, pour quelqu'un d'aussi con.`,
  annee: `{v}|{x} depuis janvier.
=
Je garde ce chiffre pour moi. Enfin, je gardais.
Un café par-ci, un petit truc par-là.
!J'aurais pu avoir un vrai truc. J'ai eu ça.
!Mon banquier a encadré le relevé.
#Et je m'en souviens même pas, putain.`,
};
const CD_TOP5 = {
  t: `Mon top 5
Ils me doivent tout
Où part mon argent
Le classement officiel
Merci qui ?
!Le podium de la honte
!Mes meilleurs ennemis
#Ceux qui me saignent
#Le top 5 de ma connerie`,
  // Sous le premier
  un: `Champion en titre.
Sans surprise. Sans pitié.
Titre conservé.
Loin devant, et à l'aise.
!Il a gagné. Moi, non.
!Je devrais avoir une plaque à mon nom là-bas.
#Il m'a eu, ce bâtard.
#Avec ça, il change de voiture.`,
  foot: `30 derniers jours. {v} à eux cinq.
30 jours, {v}, zéro regret officiel.
{v} en 30 jours. Je fais confiance au cinquième pour remonter.
!{v} en 30 jours. Ils se partagent mon corps.
!{v} en 30 jours. Et personne m'a envoyé de fleurs.
#{v} en 30 jours. Joli troupeau, et je suis le mouton.`,
};
