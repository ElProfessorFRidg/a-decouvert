// Textes des cartes à partager. « ! » : trash, « # » : sans pitié. Les valeurs entre accolades
// viennent de `tuFacts` : une carte ne dit rien qui ne soit pas dans les opérations.
const CD_TICKET = {
  // Sous chaque achat, ce qu'on se raconte en payant. Avec {n}, il faut y être retourné
  dit: {
    alcool: `« Juste un verre. »
« Je reste pas longtemps. »
« La dernière », {n} fois
!« Vas-y, c'est la mienne. » Encore.
!Je voulais juste aux toilettes
#J'ai payé pour des inconnus, putain`,
    gras: `« Demain, je cuisine. »
« Demain, je cuisine », {n} fois
!« Une petite faim. » Menu maxi.
!J'avais mangé. Ça change rien.
#Mangé debout, dans le noir, comme un rat`,
    livraison: `Le frigo était plein
« Trop loin pour marcher. »
!Le livreur m'a dit « à demain »
!Commandé pour deux. J'étais seul.
#Il pleuvait. Sur lui.`,
    sapes: `L'étiquette est encore dessus
« Je le mettrai souvent. »
!Une taille en dessous, par optimisme
#Le miroir du magasin ment, l'enfoiré`,
    vtc: `Le bus arrivait dans 4 minutes
« Je suis crevé », {n} fois
!« C'est plus rapide. » Bouchons.
#J'ai fait semblant de dormir`,
    resto: `« On partage ? » J'avais pris une salade.
« Je regarde juste le menu. »
!J'ai dit « pas de dessert ». Deux cuillères.
#J'ai ri à la blague du serveur, putain`,
    cafe: `« Pour tenir. » Jusqu'au prochain.
{n} cafés, toujours fatigué
!J'ai payé la chaise et le wifi`,
    boul: `« Juste une baguette. »
!Partie entière, arrivée en miettes
!« Et avec ça ? » J'ai craqué.`,
    grignote: `J'avais pas faim
!Fini avant la sortie du magasin`,
    jeux: `Installé. Pas lancé.
!Je perds aussi dans la version payante`,
    tech: `L'ancien marchait
!Il me fallait le câble qui va avec`,
    activites: `« Ça va me changer les idées. »
!J'ai filmé. J'ai jamais regardé.`,
  },
  rien: `Aucun souvenir
« C'est pour offrir. » C'est chez moi.
!Je sais plus ce que c'est`,
  foot: `On m'a demandé si je voulais le ticket. J'ai dit non.
Rien de tout ça était sur la liste.
J'étais venu pour des piles.
!La caissière a dit « bon courage ».
!« Accepté », à chaque fois. J'espérais presque un refus.
!J'ai gardé le ticket pour me faire rembourser. Par qui ?
#« Accepté », {n} fois. Personne m'a retenu, bande de lâches.
#J'ai tout relu. J'ai honte. J'y retourne vendredi, putain.`,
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
// « ~ » : seulement là où on entre vraiment, pas chez un chauffeur ni sur un site
// Ici repose | ce qui s'est passé, puis l'épitaphe
const CD_DECES = {
  paie: `la moitié de ma paie|{a} – {b}
=
Partie comme elle est venue : par virement. Puis par carte.
Elle avait dit qu'elle tiendrait jusqu'au 30.
!L'autre moitié dort habillée.
!On la savait fragile. Pas à ce point.
#Je lui avais promis un livret, à cette conne.`,
  fid: `« C'est la dernière fois »|{n} passages chez {m} en 30 jours
=
Il y croyait vraiment. À chaque fois.
!Revu le lendemain, en pleine forme.
!Ses proches demandent qu'on arrête de le croire.
#Même moi, je m'écoute plus, putain.`,
  double: `« Une fois, ça suffit »|{n} fois chez {m}, le même jour
=
Parti trop tôt. Revenu aussitôt.
!~Ils ont dit « déjà ? ». J'ai dit « encore ».
#J'ai tenu quelques heures. Un héros, putain.`,
  tard: `« Ce soir, je rentre tôt »|{D}, {h}, {m}
=
Vu pour la dernière fois avec son manteau.
!Ses derniers mots : « allez, un petit truc ».
!Il avait déjà dit au revoir à tout le monde.
#Le lendemain, c'est moi qu'on aurait dû enterrer.`,
  record: `{v}|Nés et morts le même jour. {D}.
=
{n} paiements. Ils ont rien senti.
!Je suis rentré en disant « j'ai rien fait ».
#Aucun survivant. J'ai dormi comme un bébé, putain.`,
  heures: `{h} de ma vie|Échangées contre {v} {x}
=
Le réveil, le trajet, le chef. Tout ça pour ça.
!Je recommence lundi.
#J'ai dit « bonjour » à des cons pour ça.`,
  prel: `« Je résilie demain »|{m}, {x} par an
=
Demain est jamais arrivé.
!Le mot de passe est enterré avec.
#J'ai cherché le bouton deux minutes. J'ai abandonné, putain.`,
  serre: `mon budget|Il lui restait {v} pour {n} jours
=
On a tout essayé. Sauf arrêter.
!Il bouge encore. Ne regardez pas.
#On l'a réanimé. Il a commandé, ce con.`,
  rythme: `« C'est pas grand-chose »|{x} par an chez {m}, à ce rythme
=
Tué par une multiplication.
!Par douze, il faisait moins le malin.
#Je savais pas compter. J'aurais préféré pas apprendre, putain.`,
};
// Le chiffre, ce qu'il compte, puis une ligne. Sans préfixe, elle reste sérieuse
const CD_NUM = {
  fid: `{n}|passages chez {m} en 30 jours.
=
On me demande plus ce que je veux. On me demande si ça va.
~Ils m'ont prévenu de leurs jours de fermeture. Personnellement.
Chaque fois, c'était « vite fait ».
!J'avais dit « une fois par semaine ». J'ai dû mal compter.
!J'y pense le matin. Je tiens jusqu'au soir.
!~Un client m'a demandé où étaient les toilettes. Je savais.
!~Un nouveau m'a demandé si je bossais là.
!~J'ai dit « à demain » en partant. Ça a fait rire personne.
#~Ils ont refait la déco. De rien, bande de rats.
#J'ai boudé deux jours. Personne l'a remarqué, putain.`,
  rythme: `{x}|par an chez {m}, si je continue comme ça.
=
J'ai fait le calcul dans le bus. J'ai raté mon arrêt.
J'ai vérifié deux fois. J'aurais dû m'arrêter à zéro.
!J'ai demandé si je touchais une part. Ils ont rigolé. Pas moi.
!~À ce prix-là, je veux un double des clés.
#Et ils me demandent encore si j'ai la carte de fidélité, putain.
#Je finance les vacances d'un mec qui m'appelle « chef ».`,
  heures: `{h}|de boulot pour payer {v} {x}.
=
J'ai souri à des clients pour ça.
Si je démissionne, ça revient au même.
!J'ai fait des réunions pour ça. Des réunions.
!Mon réveil sonne pour eux.
#Je bosse gratuitement, avec une étape en plus.
#J'ai dit « pas de souci » à mon chef pour ça, putain.`,
  record: `{v}|en une seule journée. {D}, {n} paiements.
=
Je suis rentré en disant « j'ai rien fait aujourd'hui ».
Le lendemain, j'ai ouvert l'appli d'un seul œil.
!Le matin, j'avais encore une bonne image de moi.
!J'ai cru à un piratage. C'était moi.
#Me faire braquer, ça m'aurait coûté moins cher.
#Et j'étais même pas en forme, putain.`,
  tard: `{h}|et je payais {v} chez {m}.
=
J'avais dit « je rentre tôt ». Techniquement, il était tôt.
Le lendemain, j'ai cru à une erreur de la banque.
!~J'ai eu mon code du premier coup. J'étais fier.
!~On m'a dit « bon courage ». On parlait pas du trajet.
#Plus de batterie, plus de voix, et encore ma carte.
#~J'ai dit merci trois fois. Dont une à la porte.`,
  zero: `{n}|jours sans rien dépenser, sur 30.
=
J'en parle à tout le monde. On m'invite moins.
Je suis passé devant une vitrine. J'ai pas ralenti.
!Ma banque a failli appeler pour prendre des nouvelles.
!Je suis resté chez moi, sans bouger. Ça compte.
#Sans être con, {n} jours. Pas d'affilée, faut pas déconner.
#Personne m'a félicité, bande d'ingrats.`,
  paie: `{n} jours|pour voir partir la moitié d'une paie.
=
Le virement était encore tiède.
J'avais prévenu personne. Les terminaux étaient au courant.
!« Ce mois-ci, je fais gaffe. » Puis y'a eu vendredi.
!L'autre moitié dort habillée.
#J'ai rien acheté de bien. J'ai cherché, putain.
#Je l'attends un mois, elle reste une semaine. Une ex, quoi.`,
  suite: `{n}|jours d'affilée avec au moins une dépense.
=
Même le dimanche. Même quand tout est fermé.
Le jour où j'arrête, ma banque lance une alerte.
!Le sport, j'ai tenu trois jours. Ça, sans forcer.
!Aucune blessure. Un vrai professionnel.
#Si c'était du sport, je serais insupportable.
#Pas un jour de repos, putain. Même Dieu en a pris un.`,
  baisse: `−{n} %|en {X}, en un mois.
=
J'ai rien changé. J'ai dû oublier un truc.
Je l'ai raconté à quelqu'un. Il regardait son téléphone.
!J'ai failli m'offrir un truc pour fêter ça.
!J'attends que quelqu'un le remarque.
#Ils ont dû croire que j'étais mort.
#Ça va pas durer, mais putain, c'est beau.`,
  hausse: `+{n} %|en {X}, en un mois.
=
J'ai rien senti. C'est bien fait, leur truc.
J'ai cherché un coupable. J'étais seul dans la pièce.
!J'avais dit « je lève le pied ». J'ai pas dit lequel.
!Y'a une courbe. Elle sort de l'écran.
#Personne m'a retenu. Vous étiez où, putain ?`,
  annee: `{v}|{x} depuis janvier.
=
J'ai rien à montrer. Même pas une photo nette.
Et quand on me demande, je dis « ça va, je gère ».
!J'aurais pu avoir un scooter. J'ai des souvenirs flous.
!J'ai dit « une fois de temps en temps ». Y'a eu du temps.
#Et je demande encore « on fait quoi ce soir ? ».`,
  double: `{n} fois|chez {m}, le même jour.
=
J'avais oublié un truc. Moi, apparemment.
~La deuxième fois, j'ai évité les regards.
!~Ils ont dit « déjà ? ». J'ai dit « c'est pour un ami ».
!~J'ai changé de veste entre les deux.
#~Ils m'ont reconnu tout de suite, ces enfoirés.`,
  prel: `{x}|par an pour {m}.
=
Je résilie demain. Ça fait un moment que c'est demain.
J'y pense une fois par mois, le jour où ça part.
!Je l'ouvre de temps en temps, pour qu'il se sente utile.
#J'ai plus le mot de passe, putain.
#On n'a jamais rompu. On se parle plus, et je paye.`,
  we: `{n} %|de mes dépenses tombent le week-end.
=
Du lundi au vendredi, je suis quelqu'un de bien.
!Le lundi, je change de vie. Ça tient quatre jours.
!Enlevez-moi le samedi et je suis riche.
#Deux jours sur sept, y'a plus personne là-haut, putain.`,
  jour: `{v}|en moyenne, le {d}.
=
Les autres jours, je récupère.
!Si on supprime le {d}, je suis riche.
!J'ai rien contre le {d}. C'est lui qui a un problème avec moi.
#Enfermez-moi le {d}, putain.`,
  heure: `{n}|paiements entre {h} et {x}, en 30 jours.
=
Faut juste m'occuper une heure par jour.
!À cette heure-là, cachez ma carte.
#Une heure par jour, je suis con. Au moins, c'est régulier.`,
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
