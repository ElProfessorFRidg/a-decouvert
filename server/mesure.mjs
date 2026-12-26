// Ce que coûte chaque niveau et ce qu'il trouve, sur des libellés inventés ou d'enseignes connues :
// `node mesure.mjs decoder:default decoder:complex` dans le conteneur. Dépense quelques centimes.
import { createDevice } from './auth.mjs';
import { costOf } from './prices.mjs';

const FAMILIES = {
  bouffe:
    'Alimentation : courses=Courses alimentaires ; fastfood=Fast-food ; resto=Restaurant ; livraison=Livraison ; boulangerie=Boulangerie, snack ; cantine=Cantine, self ; cafe=Café, boissons',
  soiree:
    'Sorties et alcool : bar=Bar ; tabac=Tabac, presse, jeux ; boite=Boîte ; alcool_mag=Alcool en magasin ; chicha=Chicha',
  transport:
    'Transport : tc=Transports en commun ; carburant=Carburant ; vtc=VTC, taxi ; train=Train, car ; parking=Parking, péage ; trott=Trottinette, vélo ; avion=Avion ; auto=Voiture (garage, entretien) ; location=Location de véhicule ; tc_abo=Abonnement transports ; moto=Scooter, moto ; assu_auto=Assurance auto, moto ; credit_auto=Crédit, leasing auto',
  abo: 'Abonnements : abo_video=Streaming vidéo ; abo_musique=Musique ; abo_jeux=Jeux en ligne ; forfait=Forfait téléphone ; abo_cloud=Cloud, logiciels, IA ; abo_store=App Store, Google Play ; abo_presse=Presse, magazines ; abo_autre=Autre abonnement ; abo_tv=TV, box TV',
  shopping:
    'Shopping : vetements=Vêtements, chaussures ; tech=Tech ; cadeaux=Cadeaux ; en_ligne=Achats en ligne ; livres=Livres, BD, mangas ; accessoires=Accessoires, bijoux ; shop_autre=Autres achats',
  sport:
    'Sport : sport_mat=Matériel de sport ; sport_abo=Salle de sport ; sport_club=Club, licence, cours ; sport_event=Compétition, match',
  loisirs:
    "Loisirs : cine=Cinéma ; sorties=Sorties, activités ; jeux_achat=Jeux vidéo (achats) ; voyage=Voyages ; concert=Concerts, spectacles ; activites=Bowling, escape, karting… ; hotel=Hôtel, Airbnb ; musee=Musées, expos ; hobby=Loisirs créatifs, instruments ; paris=Paris, jeux d'argent ; camps=Colo, stage, séjour",
  sante:
    'Santé et soin : sante=Pharmacie, médecin ; coiffeur=Coiffeur ; hygiene=Hygiène, beauté ; optique=Optique, dentiste ; mutuelle=Mutuelle ; medecin=Médecin, kiné, spécialiste ; psy=Psy, bien-être',
  logement:
    'Logement et factures : loyer=Loyer ; energie=Électricité, gaz, eau ; box=Box internet ; assurance=Assurances ; credit_immo=Crédit immobilier ; charges=Charges, copropriété',
  ecole:
    "École : ecole=École, fournitures ; permis=Permis ; etudes=Frais d'études ; cours=Cours, soutien ; bde=BDE, assos étudiantes",
  business:
    'Business : business=Stock, marchandise ; biz_port=Port, agent, douane ; biz_outils=Outils, pub',
  banque: 'Frais bancaires : frais_banque=Frais bancaires ; agios=Agios, découvert',
  admin:
    'Impôts et papiers : impots=Impôts ; amendes=Amendes ; admin_autre=Papiers, administratif ; taxe=Taxes (foncière, habitation) ; justice=Avocat, notaire',
  maison:
    'Maison : maison=Déco, bricolage ; meubles=Meubles ; electromenager=Électroménager ; jardin=Jardin ; menage=Ménage, entretien ; aide_dom=Aide à domicile',
  divers:
    "Divers : vir_pote=Virement à quelqu'un ; animaux=Animaux ; dons=Dons, cagnottes ; divers=Autre dépense",
  revenus:
    'Revenus : rev_job=Salaire, job ; rev_poche=Argent de poche ; rev_ventes=Ventes ; rev_aides=Aides, bourse ; rev_cadeau=Cadeau reçu ; rev_remb=Remboursement ; rev_autre=Autre entrée ; rev_prime=Primes, heures sup ; rev_freelance=Freelance, missions ; rev_famille=Allocations familiales ; rev_sante=Remboursement santé ; rev_interets=Intérêts, dividendes ; rev_pension=Pension reçue',
  transferts:
    "Transferts : transfert=Virement entre mes comptes ; retrait=Retrait ou dépôt d'espèces ; epargne=Épargne, placements ; crypto=Crypto, bourse",
  famille:
    'Enfants et famille : creche=Crèche, nounou ; scolarite=Cantine, scolarité des enfants ; activ_enf=Activités des enfants ; vet_enf=Vêtements enfants ; jouets=Jouets ; poche_donne=Argent de poche donné ; pension=Pension alimentaire',
  travail:
    'Travail : repas_pro=Repas pro ; frais_pro=Frais pro ; urssaf=URSSAF, cotisations ; formation=Formation',
};
const famOf = {};
const categories = Object.entries(FAMILIES).flatMap(([key, line]) => {
  const [famille, list] = line.split(' : ');
  return list.split(' ; ').map(entry => {
    const [id, nom] = entry.split('=');
    famOf[id] = key;
    return { id, nom, famille };
  });
});
// Libellé, montant, familles justes. Aucun ne doit figurer en exemple dans les consignes.
const CASES = [
  ['EFFIA STATIONNEMENT 59', -6.4, 'transport'],
  ['ILEVIA LILLE', -1.8, 'transport'],
  ['CSF FRANCE 0421', -23.7, 'bouffe'],
  ['KINEPOLIS LOMME', -11.5, 'loisirs soiree'],
  ['DOTT FRANCE', -3.1, 'transport'],
  ['BIOGROUP HDF', -18.2, 'sante'],
  ['SC YOGURT FACTORY', -5.9, 'bouffe'],
  ['ESCOTA MANDELIEU', -4.2, 'transport'],
  ['SAS BF FITNESS BASICFIT', -22.99, 'sport abo'],
  ['MC ARTHUR GLEN RBX', -59, 'shopping'],
  ['AREAS A1 ASSEVILLERS', -9.8, 'bouffe transport'],
  ['SNCB BRUXELLES', -9.4, 'transport'],
  ['TRUFFAUT VDA', -24, 'maison divers'],
  ['PAYPAL *STEAM GAMES', -19.99, 'abo loisirs shopping'],
  ['CB VINTED VILNIUS', -11, 'shopping'],
  ['OPTIC 2000 VDA', -45, 'sante'],
];
const data = {
  operations: CASES.map(([libelle, montant]) => ({
    libelle,
    montant,
    contexte: 'samedi 03/01 · soir 20:30',
  })),
  categories,
  connus: ['cafe des tilleuls -> cafe'],
  habitudes: '',
};

const { ACCESS_CODE, PORT = 3000 } = process.env;
const { post, pair } = createDevice('relais', `http://127.0.0.1:${PORT}`);
await pair(ACCESS_CODE);
await Promise.all(
  process.argv.slice(2).map(async run => {
    const [task, modelTier] = run.split(':');
    const started = Date.now();
    const r = await post('/task', { task, modelTier, data });
    if (!r.text) return console.log(run, r.status, r.code);
    const answers = JSON.parse(r.text);
    const wrong = CASES.flatMap(([libelle, , right], i) => {
      const cat = answers.find(o => o.i === i)?.cat;
      return right.split(' ').includes(famOf[cat]) ? [] : [`${libelle.slice(0, 16)} = ${cat}`];
    });
    console.log(
      run,
      `${CASES.length - wrong.length}/${CASES.length}`,
      `${(costOf(r.modelApplied, r.usage) * 100).toFixed(3)} centimes`,
      JSON.stringify(r.usage),
      `${r.queries.length} recherches`,
      `${Date.now() - started} ms`,
      wrong.join(', '),
    );
  }),
);
await post('/unpair');
