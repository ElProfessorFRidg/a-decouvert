// Un relevé de chaque banque, inventé sur le modèle du vrai : mêmes colonnes, mêmes manies.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const zlib = require('node:zlib');
const fs = require('node:fs');
const path = require('node:path');
const E = require('../src/engine.js');
require('../src/formats.js');

const buf = (s, enc = 'utf8') => {
  const b = Buffer.isBuffer(s) ? s : Buffer.from(s, enc);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
};
const read = (name, s, enc) => E.readFile(name, buf(s, enc)).then(r => r.files);
const one = async (name, s, enc) => {
  const F = await read(name, s, enc);
  assert.equal(F.length, 1);
  return F[0];
};
const ok = f => f.lines.filter(l => l.status === 'ok');
/** Les opérations gardées : date, montant en centimes, libellé. */
const ops = f => ok(f).map(l => [l.bd, l.amt, l.lbl]);
const bad = f => f.lines.filter(l => l.status === 'invalid').map(l => l.reason);

function crc32(data) {
  let c = -1;
  for (const b of data) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}
function zip(files) {
  const parts = [],
    heads = [];
  let at = 0;
  for (const [n, data] of Object.entries(files)) {
    const name = Buffer.from(n),
      raw = Buffer.from(data),
      body = zlib.deflateRawSync(raw),
      h = Buffer.alloc(46);
    h.writeUInt32LE(0x02014b50, 0);
    h.writeUInt16LE(8, 10);
    h.writeUInt32LE(crc32(raw), 16);
    h.writeUInt32LE(body.length, 20);
    h.writeUInt32LE(raw.length, 24);
    h.writeUInt16LE(name.length, 28);
    h.writeUInt32LE(at, 42);
    const l = Buffer.alloc(30);
    l.writeUInt32LE(0x04034b50, 0);
    l.writeUInt16LE(8, 8);
    l.writeUInt16LE(name.length, 26);
    parts.push(l, name, body);
    heads.push(h, name);
    at += 30 + name.length + body.length;
  }
  const dir = Buffer.concat(heads),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, dir, end]);
}

test('BNP Paribas : une ligne de compte au-dessus du tableau', async () => {
  const f = await one(
    'E1234.csv',
    `Compte de chèques;Compte de chèques;****0042;24/03/2026;;1 245,30
Date operation;Libelle court;Type operation;Libelle operation;Montant operation en euro
23/03/2026;PAIEMENT CB;PAIEMENT PAR CARTE;FACTURE CARTE DU 21/03/26 BOULANGERIE DU PORT CARTE 4974XXXXXXXX0042;-4,20
20/03/2026;VIR SEPA;VIREMENT SEPA RECU;VIR SEPA RECU /DE EMPLOYEUR EXEMPLE /MOTIF SALAIRE MARS /REF XX;1 450,00
`,
    'latin1',
  );
  assert.deepEqual(
    ops(f).map(x => x.slice(0, 2)),
    [
      ['2026-03-23', -420],
      ['2026-03-20', 145000],
    ],
  );
  assert.match(ops(f)[0][2], /BOULANGERIE DU PORT/);
  assert.equal(E.party(ops(f)[1][2]), 'EMPLOYEUR EXEMPLE');
});

test('Société Générale : la suite du libellé est sur les lignes d’après', async () => {
  const f = await one(
    '00012345.csv',
    `="0001234500098765";12/03/2026;3;14/03/2026;2 310,55 EUR
Date de l'opération;Libellé;Détail de l'écriture;Montant de l'opération;Devise
12/03/2026;CARTE X1234 11/03;CARTE X1234 11/03 LE PETIT MARCHE;-23,40;EUR
10/03/2026;PRELEVEMENT EUROPE;PRELEVEMENT EUROPEEN 123456 DE: ENERGIE EXEMPLE ID: FR00ZZZ1 MOTIF: FACTURE;-61,00;EUR
`,
    'latin1',
  );
  assert.deepEqual(
    ops(f).map(x => x.slice(0, 2)),
    [
      ['2026-03-12', -2340],
      ['2026-03-10', -6100],
    ],
  );
  assert.equal(ok(f)[0].pdate, '2026-03-11');
  assert.equal(E.debank(ops(f)[0][2]), 'LE PETIT MARCHE');
  assert.equal(E.party(ops(f)[1][2]), 'ENERGIE EXEMPLE');
  const pro = await one(
    'pro.csv',
    `Date;Nature de l'opération;Débit;Crédit;Devise;Date de valeur;Libellé interbancaire
05/02/2026;VIR RECU 987654;;300,00;EUR;05/02/2026;VIREMENT RECU
"";"DE: CLIENT EXEMPLE";"";"";"";"";""
"";"MOTIF: FACTURE 12";"";"";"";"";""
04/02/2026;FRAIS DE TENUE DE COMPTE;12,00;;EUR;04/02/2026;COMMISSIONS
`,
    'latin1',
  );
  assert.deepEqual(ops(pro), [
    ['2026-02-05', 30000, 'VIR RECU 987654 DE: CLIENT EXEMPLE MOTIF: FACTURE 12'],
    ['2026-02-04', -1200, 'FRAIS DE TENUE DE COMPTE'],
  ]);
});

test('Crédit Agricole : dix lignes au-dessus, libellés sur plusieurs lignes, débits positifs', async () => {
  const f = await one(
    'CA20260320.csv',
    `Téléchargement du 20/03/2026;

MONSIEUR EXEMPLE;
Compte de Dépôt carte n° 00012345678;
Solde au 20/03/2026 1 966,06 €

Liste des opérations du compte entre le 01/03/2026 et le 20/03/2026;

Date;Libellé;Débit euros;Crédit euros;
19/03/2026;"PAIEMENT PAR CARTE
X1234 CAFE DE LA GARE 18/03
";3,10;;
18/03/2026;"VIREMENT EN VOTRE FAVEUR
EMPLOYEUR EXEMPLE
";;900,00;
`,
    'latin1',
  );
  assert.deepEqual(ops(f), [
    ['2026-03-19', -310, 'PAIEMENT PAR CARTE X1234 CAFE DE LA GARE 18/03'],
    ['2026-03-18', 90000, 'VIREMENT EN VOTRE FAVEUR EMPLOYEUR EXEMPLE'],
  ]);
  assert.equal(E.debank(ops(f)[0][2]), 'CAFE DE LA GARE');
  assert.deepEqual([f.balance.amt, f.balance.at], [196606, '2026-03-20']);
  assert.equal(f.acct, 'n:00012345678');
});

test('LCL : pas d’en-tête, le solde en première ou en dernière ligne', async () => {
  const f = await one(
    'CPT_00001234567.csv',
    `\ufeff02/04/2026;-12,50;Carte;;CB  LIBRAIRIE EXEMPLE 01/04/26;;0;Divers
01/04/2026;-45,00;Prélèvement;;PRLV SEPA TELECOM EXEMPLE ECH/010426;;0;Divers
31/03/2026;1200,00;Virement;;VIREMENT EMPLOYEUR EXEMPLE;;0;Divers
02/04/2026;1534,20;;;;;;
`,
  );
  assert.deepEqual(
    ops(f).map(x => x.slice(0, 2)),
    [
      ['2026-04-02', -1250],
      ['2026-04-01', -4500],
      ['2026-03-31', 120000],
    ],
  );
  assert.equal(E.party(ops(f)[1][2]), 'TELECOM EXEMPLE');
  assert.deepEqual([f.balance.amt, f.balance.at], [153420, '2026-04-02']);
});

test('Banque Populaire et Caisse d’Épargne : le libellé complet, pas le court', async () => {
  const f = await one(
    'export.csv',
    `Date de comptabilisation;Libelle simplifie;Libelle operation;Reference;Informations complementaires;Type operation;Categorie;Sous categorie;Debit;Credit;Date operation;Date de valeur;Pointage operation
05/05/2026;GARAGE EXEMPLE;040526 CB****1234 GARAGE EXEMPLE 59LILLE;ABC0001;;Carte bancaire;Auto;Entretien;-89,90;;04/05/2026;05/05/2026;0
04/05/2026;REMBOURSEMENT;VIR INST REMBOURSEMENT AMI;ABC0002;;Virement;Revenus;Autre;;+20,00;04/05/2026;04/05/2026;0
`,
  );
  assert.deepEqual(
    ops(f).map(x => [x[1], x[2]]),
    [
      [-8990, '040526 CB****1234 GARAGE EXEMPLE 59LILLE'],
      [2000, 'VIR INST REMBOURSEMENT AMI'],
    ],
  );
});

test('Crédit Mutuel et CIC : le solde après chaque opération', async () => {
  const f = await one(
    'comptes.csv',
    `Date;Date de valeur;Débit;Crédit;Libellé;Solde
01/06/2026;01/06/2026;-10,00;;PAIEMENT CB 3105 LILLE FLEURISTE EXEMPLE CARTE 12345678;990,00
02/06/2026;02/06/2026;-15,50;;PAIEMENT CB 0106 LILLE CINEMA EXEMPLE CARTE 12345678;974,50
02/06/2026;02/06/2026;;200,00;VIR EMPLOYEUR EXEMPLE;1174,50
03/06/2026;03/06/2026;-4,50;;PRLV SEPA PRESSE EXEMPLE;1170,00
`,
    'latin1',
  );
  assert.deepEqual(
    ops(f).map(x => x[1]),
    [-1000, -1550, 20000, -450],
  );
  assert.deepEqual([f.balance.amt, f.balance.at], [117000, '2026-06-03']);
});

test('La Banque Postale : deux soldes au-dessus, celui en francs ignoré', async () => {
  const f = await one(
    '1234567X038.csv',
    `Numéro Compte   ;1234567X038
Type         ;CCP
Compte tenu en  ;euros
Date            ;14/06/2026
Solde (EUROS)   ;456,78
Solde (FRANCS)  ;2996,28

Date;Libellé;Montant(EUROS);Montant(FRANCS)
13/06/2026;"ACHAT CB TRAITEUR EXEMPLE 12.06.26 CARTE NUMERO 456";-9,40;-61,66
11/06/2026;"PRELEVEMENT DE ASSURANCE EXEMPLE REF : 00123";-18,00;-118,07
`,
    'latin1',
  );
  assert.deepEqual(
    ops(f).map(x => x.slice(0, 2)),
    [
      ['2026-06-13', -940],
      ['2026-06-11', -1800],
    ],
  );
  assert.equal(E.debank(ops(f)[0][2]), 'TRAITEUR EXEMPLE');
  assert.equal(ok(f)[0].pdate, '2026-06-12');
  assert.equal(E.party(ops(f)[1][2]), 'ASSURANCE EXEMPLE');
  assert.deepEqual([f.balance.amt, f.balance.at], [45678, '2026-06-14']);
  assert.equal(f.acct, 'n:1234567X038');
});

test('Revolut : date d’achat, frais en plus, opérations en attente écartées', async () => {
  const f = await one(
    'account-statement.csv',
    `Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance
CARD_PAYMENT,Current,2026-07-01 20:14:11,2026-07-02 09:00:00,Pizzeria Exemple,-18.50,0.00,EUR,COMPLETED,181.50
EXCHANGE,Current,2026-07-03 10:00:00,2026-07-03 10:00:00,Exchanged to USD,-50.00,0.50,EUR,COMPLETED,131.00
CARD_PAYMENT,Current,2026-07-04 11:00:00,,Hotel Exemple,-90.00,0.00,EUR,PENDING,
`,
  );
  assert.deepEqual(ops(f), [
    ['2026-07-02', -1850, 'Pizzeria Exemple'],
    ['2026-07-03', -5050, 'Exchanged to USD'],
  ]);
  assert.equal(ok(f)[0].pdate, '2026-07-01');
  assert.equal(ok(f)[0].time, '20:14');
  assert.deepEqual(bad(f), []);
  const fr = await one(
    'releve.csv',
    `Type,Produit,Date de début,Date de fin,Description,Montant,Frais,Devise,État,Solde
Paiement par carte,Actuel,2026-07-01 08:14:11,2026-07-02 09:00:00,Café Exemple,"-2,50","0,00",EUR,TERMINÉ,"97,50"
Paiement par carte,Actuel,2026-07-02 08:14:11,2026-07-03 09:00:00,Café Exemple,"-2,50","0,00",EUR,ANNULÉ,"97,50"
`,
  );
  assert.deepEqual(ops(fr), [['2026-07-02', -250, 'Café Exemple']]);
});

test('N26, Wise, PayPal, Trade Republic', async () => {
  const n26 = await one(
    'n26.csv',
    `"Booking Date","Value Date","Partner Name","Partner Iban",Type,"Payment Reference","Account Name","Amount (EUR)","Original Amount","Original Currency","Exchange Rate"
2026-08-03,2026-08-02,"Musee Exemple",,"Presentment","","Compte principal",-14.00,-14.00,EUR,1.0
2026-08-01,2026-08-01,"Ami Exemple","DE00","Credit Transfer","LOYER","Compte principal",120.00,,,
`,
  );
  assert.deepEqual(ops(n26), [
    ['2026-08-03', -1400, 'Musee Exemple'],
    ['2026-08-01', 12000, 'Ami Exemple'],
  ]);
  const wise = await one(
    'wise.csv',
    `TransferWise ID,Date,Amount,Currency,Description,Payment Reference,Running Balance
CARD-100001,13-08-2026,-7.20,EUR,Card transaction of 7.20 EUR issued by Glacier Exemple,,92.80
TRANSFER-100000,12-08-2026,100.00,EUR,Received money from Ami Exemple,CADEAU,100.00
`,
  );
  assert.deepEqual(
    ops(wise).map(x => x.slice(0, 2)),
    [
      ['2026-08-13', -720],
      ['2026-08-12', 10000],
    ],
  );
  const pp = await one(
    'paypal.csv',
    `"Date","Time","TimeZone","Name","Type","Status","Currency","Gross","Fee","Net"
"15/08/2026","10:00:00","CEST","Boutique Exemple","Paiement","Completed","EUR","-25,00","0,00","-25,00"
"16/08/2026","11:00:00","CEST","Client Exemple","Paiement reçu","Completed","EUR","30,00","-1,22","28,78"
`,
  );
  assert.deepEqual(ops(pp), [
    ['2026-08-15', -2500, 'Boutique Exemple'],
    ['2026-08-16', 2878, 'Client Exemple'],
  ]);
  const tr = await one(
    'tr.csv',
    `datetime,date,account_type,category,type,asset_class,name,symbol,shares,price,amount,fee,tax,currency,description,transaction_id,counterparty_name
2026-08-20T10:00:00Z,2026-08-20,DEFAULT,CASH,CARD_TRANSACTION,,,,,,-6.40,,,EUR,Sandwicherie Exemple,aaaa-1,
2026-08-21T10:00:00Z,2026-08-21,DEFAULT,CASH,INTEREST_PAYMENT,,,,,,1.05,,,EUR,Interest payment,aaaa-2,
`,
  );
  assert.deepEqual(ops(tr), [
    ['2026-08-20', -640, 'Sandwicherie Exemple'],
    ['2026-08-21', 105, 'Interest payment'],
  ]);
});

// Colonnes relevées dans de vrais exports, opérations inventées. Fortuneo : beancount-importers,
// finance-toolkit et otherworld-dev/Budget. bunq : csvparser. Le reste : documentation OpenFlyers.
const crlf = s => s.replace(/\n/g, '\r\n');

test('Fortuneo : un débit a une colonne de moins, le tout dans un ZIP', async () => {
  const csv = crlf(`Date opération;Date valeur;libellé;Débit;Crédit;
23/03/2026;23/03/2026;CARTE 21/03 BOULANGERIE DU PORT;-4,2;
20/03/2026;20/03/2026;VIR EMPLOYEUR EXEMPLE;;1450,48;
18/03/2026;18/03/2026;PRLV FOURNISSEUR EXEMPLE;-500;
`);
  const f = await one(
    'HistoriqueOperations_1.zip',
    zip({ 'HistoriqueOperations_1.csv': Buffer.from(csv, 'latin1') }),
  );
  assert.deepEqual(ops(f), [
    ['2026-03-23', -420, 'CARTE 21/03 BOULANGERIE DU PORT'],
    ['2026-03-20', 145048, 'VIR EMPLOYEUR EXEMPLE'],
    ['2026-03-18', -50000, 'PRLV FOURNISSEUR EXEMPLE'],
  ]);
  assert.deepEqual(bad(f), []);
});

test('BNP Paribas sans ligne de titres, même avec une seule opération', async () => {
  const top = 'Compte à Vue;Personne Exemple;****0042;24/03/2026;;1 025.61\n',
    un = '23/03/2026;SDD;PRLV SEPA;FOURNISSEUR EXEMPLE ECH/210326;-40.71\n';
  const f = await one(
    'E42.csv',
    top + un + '20/03/2026;ECH;ECHEANCE PRET;02519 6044;-260.15\n',
    'latin1',
  );
  assert.deepEqual(ops(f), [
    ['2026-03-23', -4071, 'PRLV SEPA FOURNISSEUR EXEMPLE ECH/210326'],
    ['2026-03-20', -26015, 'ECHEANCE PRET 02519 6044'],
  ]);
  assert.deepEqual(f.balance, { acct: null, amt: 102561, at: '2026-03-24' });
  assert.equal(ops(await one('E42.csv', top + un, 'latin1')).length, 1);
  const pro = await one('E42.csv', top + un.replace(';-40', ';22/03/2026;-40'), 'latin1');
  assert.deepEqual(ops(pro)[0].slice(0, 2), ['2026-03-23', -4071]);
});

test('BNP Paribas : sans libellé, le type d’opération le remplace, et rien n’entre deux fois', async () => {
  const f = await one(
    'E42.csv',
    `Compte de chèques;Compte de chèques;****0042;24/03/2026;;1 245,30
Date operation;Libelle court;Type operation;Libelle operation;Montant operation en euro
23/03/2026;PRLV;PRELEVEMENT SEPA;;-40,71
`,
    'latin1',
  );
  assert.deepEqual(ops(f), [['2026-03-23', -4071, 'PRELEVEMENT SEPA']]);
  const avant = [{ id: 'a', src: 'import', bd: '2026-03-23', amt: -4071, lbl: '(sans libellé)' }];
  const s = E.summarize(E.plan(avant, [f]));
  assert.equal(s.new.n, 0);
  assert.equal(s.present.n + s.enrich.n, 1);
});

test('Caisse d’Épargne, ancien fichier : le numéro d’opération n’est pas le libellé', async () => {
  const f = await one(
    'ce.csv',
    `Code de la banque : 10000;Code de l'agence : 00000;Date de début de téléchargement : 01/03/2026;Date de fin de téléchargement : 24/03/2026;
Numéro de compte : 00000000042;Nom du compte : CPT DEPOT;Devise : EUR;

Solde en fin de période;;;;1250,30
Date;Numéro d'opération;Libellé;Débit;Crédit;Détail;
20/03/26;001OP42;VIR SEPA EMPLOYEUR EXEMPLE;;+150,00;;
19/03/26;001OP41;CB BOULANGERIE FACT 180326;-5,49;;;
Solde en début de période;;;;1105,79
`,
    'latin1',
  );
  assert.deepEqual(ops(f), [
    ['2026-03-20', 15000, 'VIR SEPA EMPLOYEUR EXEMPLE'],
    ['2026-03-19', -549, 'CB BOULANGERIE FACT 180326'],
  ]);
  assert.deepEqual(bad(f), []);
  const avant = [{ id: 'a', src: 'import', bd: '2026-03-20', amt: 15000, lbl: '001OP42' }];
  assert.equal(E.summarize(E.plan(avant, [f])).new.n, 1);
});

test('bunq : le nom et le message, deux façons d’écrire les montants', async () => {
  for (const [sep, m] of [
    [';', '-1.234,56'],
    [',', '-1,234.56'],
  ]) {
    const q = L => L.map(x => `"${x}"`).join(sep);
    const f = await one(
      'bunq.csv',
      [
        q(['Date', 'Interest Date', 'Amount', 'Account', 'Counterparty', 'Name', 'Description']),
        q([
          '2026-03-23',
          '2026-03-23',
          '-4,20'.replace(',', sep === ';' ? ',' : '.'),
          'NL00BUNQ0000000000',
          '',
          'Boulangerie du Port',
          'Boulangerie du Port Ville, FR',
        ]),
        q([
          '2026-03-20',
          '2026-03-20',
          '1450,00'.replace(',', sep === ';' ? ',' : '.'),
          'NL00BUNQ0000000000',
          'FR7600000000000000000000000',
          'Employeur Exemple',
          'Salaire mars',
        ]),
        q([
          '2026-03-18',
          '2026-03-18',
          m,
          'NL00BUNQ0000000000',
          'FR7600000000000000000000001',
          'Bailleur Exemple',
          '',
        ]),
      ].join('\n'),
    );
    assert.deepEqual(ops(f), [
      ['2026-03-23', -420, 'Boulangerie du Port Ville, FR'],
      ['2026-03-20', 145000, 'Employeur Exemple Salaire mars'],
      ['2026-03-18', -123456, 'Bailleur Exemple'],
    ]);
    const avant = ['Boulangerie du Port Ville, FR', 'Salaire mars', '(sans libellé)'];
    const s = E.summarize(
      E.plan(
        ok(f).map((l, i) => ({ id: 'x' + i, src: 'import', bd: l.bd, amt: l.amt, lbl: avant[i] })),
        [f],
      ),
    );
    assert.equal(s.new.n, 0);
  }
});

test('N26, ancien fichier français : le compte du bénéficiaire n’est pas le tien', async () => {
  const f = await one(
    'n26.csv',
    `"Date","Bénéficiaire","Numéro de compte","Type de transaction","Référence de paiement","Catégorie","Montant (EUR)","Montant (Devise étrangère)","Sélectionnez la devise étrangère","Taux de conversion"
"2026-03-20","Employeur Exemple","FR7600000000000000000000000","Revenu","Salaire mars","Revenus","1450.0","","",""
"2026-03-19","Boulangerie du Port","","Paiement MasterCard","","Alimentation","-4.2","-4.2","EUR","1.0"
`,
  );
  assert.deepEqual(
    ok(f).map(l => [l.amt, l.acct]),
    [
      [145000, null],
      [-420, null],
    ],
  );
});

test('BNP Paribas, fichier avec catégories : solde au-dessus, dates à tirets, virgule ou point-virgule', async () => {
  const csv = `Compte de chèques 0000000000000042,Solde au 24/03/2026,1245.30,,,
,,,,,
Date operation,Categorie operation,Sous Categorie operation,Libelle operation,Montant operation,Pointage operation
23-03-2026,Alimentation,Supermarché,FACTURE CARTE DU 210326 BOULANGERIE DU PORT,-4.2,
20-03-2026,Revenus,Salaires,VIR SEPA RECU /DE EMPLOYEUR EXEMPLE,1450,
`;
  for (const s of [csv, csv.replace(/,/g, ';').replace(/(\d)\.(\d)/g, '$1,$2')]) {
    const f = await one('export.csv', s, 'latin1');
    assert.deepEqual(ops(f), [
      ['2026-03-23', -420, 'FACTURE CARTE DU 210326 BOULANGERIE DU PORT'],
      ['2026-03-20', 145000, 'VIR SEPA RECU /DE EMPLOYEUR EXEMPLE'],
    ]);
    assert.deepEqual(f.balance, { acct: null, amt: 124530, at: '2026-03-24' });
  }
});

test('comptes pro : le montant payé, pas le hors taxe', async () => {
  const shine = await one(
    'shine.csv',
    `Transaction ID;Date de la valeur;Date d'opération;IBAN;Type de transaction;Transaction personnelle;Category;Débit;Crédit;Solde mouvement;Solde bancaire;Libellé;Nom de la contrepartie;Montant HT;Montant de TVA total;Pièces;Date d'ajout pièces;Commentaire
a-1;23/03/2026;22/03/2026;FR7600000000000000000000000;Carte;Non;Repas;12,00;;-12,00;1000,00;BOULANGERIE DU PORT;Boulangerie du Port;10,00;2,00;;;
a-2;20/03/2026;20/03/2026;FR7600000000000000000000000;Virement;Non;Ventes;;1450,00;1450,00;1012,00;FACTURE 12;Client Exemple;1208,33;241,67;;;
`,
  );
  assert.deepEqual(
    ops(shine).map(x => x[1]),
    [-1200, 145000],
  );
  assert.equal(shine.balance.amt, 100000);
  // L'IBAN de Qonto est celui du client, vide pour une carte
  const qonto = await one(
    'qonto.csv',
    `Status,Settlement date (UTC),Operation date (UTC),Total amount (incl. VAT),Currency,Counterparty name,Payment method,Transaction ID,IBAN,Reference,Category
settled,2026-03-23 09:30:00,2026-03-22 18:12:00,-49.90,EUR,Fournisseur Exemple,card,t-1,,Abonnement,software
settled,2026-03-20 10:00:00,2026-03-20 10:00:00,1200.00,EUR,Client Exemple,transfer,t-2,FR7600000000000000000000000,Facture 1,sales
declined,2026-03-19 10:00:00,2026-03-19 10:00:00,-15.00,EUR,Taxi,card,t-3,,,transport
`,
  );
  assert.deepEqual(
    ok(qonto).map(l => [l.amt, l.lbl, l.acct]),
    [
      [-4990, 'Fournisseur Exemple', null],
      [120000, 'Client Exemple', null],
    ],
  );
});

test('les mois d’abord, seulement quand le fichier le prouve', async () => {
  const us = await one(
    'us.csv',
    'Date,Description,Amount\n03/04/2026,Shop A,-1.00\n03/25/2026,Shop B,-2.00\n',
  );
  assert.deepEqual(
    ops(us).map(x => x[0]),
    ['2026-03-04', '2026-03-25'],
  );
  const fr = await one(
    'fr.csv',
    'Date,Description,Amount\n03/04/2026,Shop A,-1.00\n05/04/2026,Shop B,-2.00\n',
  );
  assert.deepEqual(
    ops(fr).map(x => x[0]),
    ['2026-04-03', '2026-04-05'],
  );
});

const OFX1 = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
SECURITY:NONE
ENCODING:USASCII
CHARSET:1252
COMPRESSION:NONE
OLDFILEUID:NONE
NEWFILEUID:NONE

<OFX>
<SIGNONMSGSRSV1><SONRS><STATUS><CODE>0<SEVERITY>INFO</STATUS><DTSERVER>20260914120000<LANGUAGE>FRA</SONRS></SIGNONMSGSRSV1>
<BANKMSGSRSV1><STMTTRNRS><TRNUID>1
<STMTRS><CURDEF>EUR
<BANKACCTFROM><BANKID>30002<BRANCHID>00550<ACCTID>0000157845Z<ACCTTYPE>CHECKING</BANKACCTFROM>
<BANKTRANLIST><DTSTART>20260901<DTEND>20260914
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260912<DTUSER>20260911<TRNAMT>-32,40<FITID>A1001<NAME>CB  RESTO D'\u00c9T\u00c9 &amp; CIE</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20260910120000[+1:CET]<TRNAMT>+1500.00<FITID>A1000<NAME>VIREMENT EMPLOYEUR EXE<MEMO>VIREMENT EMPLOYEUR EXEMPLE SALAIRE</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20260910120000[+1:CET]<TRNAMT>+1500.00<FITID>A1000<NAME>VIREMENT EMPLOYEUR EXE<MEMO>VIREMENT EMPLOYEUR EXEMPLE SALAIRE</STMTTRN>
</BANKTRANLIST>
<LEDGERBAL><BALAMT>2045.17<DTASOF>20260914</LEDGERBAL>
<AVAILBAL><BALAMT>1999.00<DTASOF>20260914</AVAILBAL>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>
`;
test('OFX 1 : balises jamais fermées, accents Windows, répétitions', async () => {
  const f = await one('releve.ofx', OFX1, 'latin1');
  assert.deepEqual(ops(f), [
    ['2026-09-12', -3240, "CB RESTO D'ÉTÉ & CIE"],
    ['2026-09-10', 150000, 'VIREMENT EMPLOYEUR EXEMPLE SALAIRE'],
  ]);
  assert.equal(ok(f)[0].pdate, '2026-09-11');
  assert.deepEqual(
    ok(f).map(l => [l.ref, l.acct, l.cur]),
    [
      ['A1001', 'n:0000157845Z', 'EUR'],
      ['A1000', 'n:0000157845Z', 'EUR'],
    ],
  );
  assert.deepEqual([f.balance.amt, f.balance.at], [204517, '2026-09-14']);
});

test('OFX 2 : XML, deux comptes, CDATA', async () => {
  const compte = (n, t) =>
    `<STMTTRNRS><STMTRS><CURDEF>EUR</CURDEF><BANKACCTFROM><ACCTID>${n}</ACCTID></BANKACCTFROM><BANKTRANLIST>${t}</BANKTRANLIST><LEDGERBAL><BALAMT>1.00</BALAMT><DTASOF>20260930</DTASOF></LEDGERBAL></STMTRS></STMTTRNRS>`;
  const f = await one(
    'comptes.ofx',
    `<?xml version="1.0" encoding="UTF-8"?>\n<?OFX OFXHEADER="200" VERSION="211"?>\n<OFX>${compte('12345678901', '<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20260901</DTPOSTED><TRNAMT>-5.00</TRNAMT><FITID>1</FITID><NAME><![CDATA[Thé & Café]]></NAME><MEMO/></STMTTRN>')}${compte('12345678902', '<STMTTRN><DTPOSTED>20260902</DTPOSTED><TRNAMT>7.00</TRNAMT><FITID>2</FITID><PAYEE><NAME>Ami Exemple</NAME><CITY>Lille</CITY></PAYEE></STMTTRN>')}</OFX>`,
  );
  assert.deepEqual(
    ok(f).map(l => [l.acct, l.amt, l.lbl]),
    [
      ['n:12345678901', -500, 'Thé & Café'],
      ['n:12345678902', 700, 'Ami Exemple'],
    ],
  );
  assert.equal(f.balance, null);
});

test('le même mois en CSV puis en OFX n’entre qu’une fois', async () => {
  const csv = await one(
    'a.csv',
    "Date;Libellé;Montant\n12/09/2026;CB RESTO D'ÉTÉ & CIE;-32,40\n10/09/2026;VIREMENT EMPLOYEUR EXEMPLE SALAIRE;1500,00\n",
  );
  const ofx = await one('releve.ofx', OFX1, 'latin1'),
    p1 = E.plan([], [csv]);
  assert.equal(E.summarize(p1).new.n, 2);
  const p2 = E.plan([], [csv, ofx]);
  assert.equal(E.summarize(p2).new.n, 2);
});

test('QIF : dates à la française ou de Quicken, ventilation, solde de départ', async () => {
  const f = await one(
    'releve.qif',
    `!Type:Bank
D01/10/2026
T100.00
POpening Balance
^
D05/10'26
T-1,234.56
PAGENCE EXEMPLE
MLOYER OCTOBRE
LLogement
SLogement
$-1,200.00
SCharges
$-34.56
^
D06/10'26
T-8.00
PCANTINE
^
!Type:Cat
NLogement
^
`,
  );
  assert.deepEqual(ops(f), [
    ['2026-10-05', -123456, 'AGENCE EXEMPLE LOYER OCTOBRE'],
    ['2026-10-06', -800, 'CANTINE'],
  ]);
  const us = await one(
    'us.qif',
    "!Type:CCard\nD10/25' 6\nT-5.00\nPSHOP\n^\nD10/3' 6\nT-6.00\nPSHOP 2\n^\n",
  );
  assert.deepEqual(
    ops(us).map(x => x[0]),
    ['2006-10-25', '2006-10-03'],
  );
});

const XL = (sheets, { str = [], fmt = '', date1904 = false } = {}) => {
  const o = {
    '[Content_Types].xml': '<Types/>',
    '_rels/.rels': '<Relationships/>',
    'xl/workbook.xml': `<workbook xmlns:r="r"><workbookPr date1904="${date1904 ? 1 : 0}"/><sheets>${sheets.map((s, i) => `<sheet name="${s.name}" sheetId="${i + 1}" ${s.hidden ? 'state="hidden" ' : ''}r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships>${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="w" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`,
    'xl/styles.xml': `<styleSheet><numFmts count="1"><numFmt numFmtId="164" formatCode="${fmt || '#,##0.00&quot; €&quot;'}"/></numFmts><cellStyleXfs><xf numFmtId="14"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/></cellXfs></styleSheet>`,
    'xl/sharedStrings.xml': `<sst>${str.map(s => `<si>${s}</si>`).join('')}</sst>`,
  };
  sheets.forEach(
    (s, i) =>
      (o[`xl/worksheets/sheet${i + 1}.xml`] =
        `<worksheet><sheetData>${s.xml}</sheetData></worksheet>`),
  );
  return zip(o);
};
const HEADX =
    '<row r="3"><c r="A3" t="s"><v>0</v></c><c r="B3" t="s"><v>1</v></c><c r="D3" t="s"><v>2</v></c></row>',
  STRX = [
    '<t>Date</t>',
    '<t>Libellé</t>',
    '<t>Montant</t>',
    '<r><t>CAFÉ </t></r><r><t>EXEMPLE</t></r><rPh><t>x</t></rPh>',
  ];
test('Excel : dates, cases vides, textes partagés, feuille cachée ignorée', async () => {
  const x = XL(
    [
      {
        name: 'Secret',
        hidden: true,
        xml:
          HEADX +
          '<row r="4"><c r="A4" s="1"><v>46000</v></c><c r="B4" t="str"><v>X</v></c><c r="D4"><v>1</v></c></row>',
      },
      {
        name: 'Compte',
        xml:
          '<row r="1"><c r="A1" t="inlineStr"><is><t>Export du compte</t></is></c></row>' +
          HEADX +
          '<row r="4"><c r="A4" s="1"><v>46310</v></c><c r="B4" t="s"><v>3</v></c><c r="C4"/><c r="D4" s="2"><v>-2.2999999999999998</v></c></row>' +
          '<row r="5"><c r="A5" s="1"><v>46311</v></c><c r="B5" t="inlineStr"><is><t>VIREMENT &amp; CIE</t></is></c><c r="D5" s="2"><v>1500</v></c></row>',
      },
    ],
    { str: STRX },
  );
  const f = await one('releve.xlsx', x);
  assert.deepEqual(ops(f), [
    ['2026-10-15', -230, 'CAFÉ EXEMPLE'],
    ['2026-10-16', 150000, 'VIREMENT & CIE'],
  ]);
  // Le même classeur dans le ZIP de la banque, à côté d'un CSV
  const r = await E.readFile(
    'banque.zip',
    buf(
      zip({
        'a/releve.xlsx': x,
        'b.csv': 'Date;Libellé;Montant\n01/10/2026;KIOSQUE;-2,00\n',
        'lisezmoi.pdf': '%PDF',
      }),
    ),
  );
  assert.equal(r.files.length, 2);
  assert.equal(r.errs.length, 1);
});

test('Excel : une feuille par compte, dates de Mac, format de date maison', async () => {
  const row = (d, t, v) =>
      `<row><c s="2"><v>${d}</v></c><c t="str"><v>${t}</v></c><c t="n"><v>${v}</v></c></row>`,
    head = '<row><c t="s"><v>0</v></c><c t="s"><v>1</v></c><c t="s"><v>2</v></c></row>';
  const F = await read(
    'comptes.xlsx',
    XL(
      [
        { name: 'Courant', xml: head + row(44848, 'EPICERIE EXEMPLE', -3) },
        { name: 'Livret', xml: head + row(44849, 'INTERETS', 4) },
      ],
      { str: STRX, fmt: '[$-40C]d mmmm yyyy', date1904: true },
    ),
  );
  assert.deepEqual(
    F.map(f => [f.name, ...ops(f)[0]]),
    [
      ['comptes.xlsx (Courant)', '2026-10-15', -300, 'EPICERIE EXEMPLE'],
      ['comptes.xlsx (Livret)', '2026-10-16', 400, 'INTERETS'],
    ],
  );
});

test('un faux .xls : tableau HTML, feuille XML 2003, texte Unicode', async () => {
  const html = await one(
    'releve.xls',
    `<html><head><style>td{color:red}</style></head><body><table><tr><td>Compte</td></tr></table><table border=1><tr><th>Date</th><th>Libell&eacute;</th><th>D&eacute;bit</th><th>Cr&eacute;dit</th></tr>
<tr><td>12/10/2026</td><td><b>CB</b> FROMAGERIE<br>EXEMPLE</td><td>7,80</td><td>&nbsp;</td></tr></table></body></html>`,
  );
  assert.deepEqual(ops(html), [['2026-10-12', -780, 'CB FROMAGERIE EXEMPLE']]);
  const xml = await one(
    'releve.xls',
    `<?xml version="1.0"?><Workbook xmlns:ss="s"><Worksheet ss:Name="A"><Table><Row><Cell><Data ss:Type="String">Date</Data></Cell><Cell><Data ss:Type="String">Libellé</Data></Cell><Cell ss:Index="4"><Data ss:Type="String">Montant</Data></Cell></Row><Row><Cell><Data ss:Type="DateTime">2026-10-12T00:00:00.000</Data></Cell><Cell><Data ss:Type="String">PRESSING EXEMPLE</Data></Cell><Cell ss:Index="4"><Data ss:Type="Number">-11.5</Data></Cell></Row></Table></Worksheet></Workbook>`,
  );
  assert.deepEqual(ops(xml), [['2026-10-12', -1150, 'PRESSING EXEMPLE']]);
  const wide = await one(
    'releve.xls',
    '\ufeffDate\tLibellé\tMontant\r\n12/10/2026\tDROGUERIE É\t-1,00\r\n',
    'utf16le',
  );
  assert.deepEqual(ops(wide), [['2026-10-12', -100, 'DROGUERIE É']]);
});

test('ce qui n’est pas un relevé est refusé avec une phrase utile', async () => {
  const no = (n, s, r) => assert.rejects(E.readFile(n, buf(s)), r);
  await no('a.pdf', '%PDF-1.7 …', /PDF.*CSV/);
  await no(
    'a.xls',
    Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
    /ancien format Excel illisible/,
  );
  await no('a.csv', Buffer.from([0xff, 0xd8, 0xff, 0xe0]), /image/);
  await no('a.csv', '', /vide/);
  await no('a.csv', '  \n ', /vide/);
  await no('a.json', '{"v":2}', /sauvegarde/);
  await no('a.html', '<html><p>Session expirée</p></html>', /pas un relevé/);
  await no('a.ofx', 'OFXHEADER:100\n<OFX></OFX>', /aucune opération/);
  await no('a.qif', '!Type:Bank\n', /aucune opération/);
  await no('a.ods', zip({ mimetype: 'x', 'content.xml': '<a/>' }), /LibreOffice/);
  await no('a.docx', zip({ 'word/document.xml': '<a/>' }), /Word/);
  await no('a.zip', zip({}), /vide/);
  const r = await E.readFile('a.zip', buf(zip({ 'b.csv': zip({ 'c.csv': 'x' }) })));
  assert.match(r.errs[0], /ZIP dans un ZIP/);
});

test('un fichier piégé échoue vite', async () => {
  const lent = [
    ['ofx', 'OFXHEADER:100\n<OFX>' + '<'.repeat(3e6)],
    ['ofx', 'OFXHEADER:100\n<OFX>' + '<STMTTRN '.repeat(3e5)],
    ['ofx', 'OFXHEADER:100\n<OFX>' + '<![CDATA['.repeat(3e5)],
    ['html', '<table>' + '<!--'.repeat(5e5)],
    ['html', '<table>' + '<td ' + ' '.repeat(3e6)],
    ['html', '<table><tr>' + '<td>&#x'.repeat(5e3)],
    ['qif', '!Type:Bank\n' + 'S\n'.repeat(1e6)],
  ];
  for (const [ext, s] of lent) {
    const t = performance.now();
    await assert.rejects(E.readFile('x.' + ext, buf(s)));
    assert.ok(performance.now() - t < 3000, `${ext} : ${Math.round(performance.now() - t)} ms`);
  }
  await assert.rejects(
    read('x.ofx', 'OFXHEADER:100\n<OFX>' + '<STMTTRN><TRNAMT>1'.repeat(40000)),
    /30000 lignes/,
  );
});

test('un classeur menteur ne fait rien exploser', async () => {
  const far = XL([{ name: 'A', xml: '<row><c r="ZZZ1"><v>1</v></c></row>' }]);
  await assert.rejects(read('x.xlsx', far), /trop de colonnes/);
  const noStr = XL(
    [
      {
        name: 'A',
        xml: HEADX + '<row><c r="A4" t="s"><v>99999</v></c><c r="B4" t="s"><v>-1</v></c></row>',
      },
    ],
    { str: STRX },
  );
  await assert.rejects(read('x.xlsx', noStr), /aucun tableau/);
  await assert.rejects(read('x.xlsx', XL([{ name: '../../x', xml: '' }])), /aucun tableau/);
});

// Écrits par LibreOffice, opérations inventées. « long » a des textes coupés entre deux blocs
const xls = n => fs.readFileSync(path.join(__dirname, 'fixtures', n + '.xls'));

test('le vrai .xls de BNP Paribas : dates, formule, feuille cachée ignorée', async () => {
  const f = await one('E42.xls', xls('bnp'));
  assert.deepEqual(ops(f), [
    ['2026-03-23', -420, 'FACTURE CARTE DU 210326 BOULANGERIE DU PORT CARTE 4974XXXXXXXX0042'],
    ['2026-03-20', 145000, 'VIR SEPA RECU /DE EMPLOYEUR EXEMPLE /MOTIF SALAIRE MARS'],
    ['2026-03-18', -123456, 'PRLV SEPA FOURNISSEUR ÉTÉ & CŒUR ECH/180326'],
    ['2026-03-17', -1900, 'PRELEVEMENT SEPA'],
  ]);
  assert.deepEqual(f.balance, { acct: null, amt: 124530, at: '2026-03-24' });
  assert.equal(ops(await one('a.zip', zip({ 'E42.xls': xls('bnp') }))).length, 4);
});

test('un .xls dont les textes débordent d’un bloc à l’autre', async () => {
  const f = await one('long.xls', xls('long'));
  assert.deepEqual(
    ops(f),
    Array.from({ length: 120 }, (_, i) => [
      '2026-09-12',
      -(i + 1) * 25,
      (
        `${i} ` +
        (i % 5 ? 'BOULANGERIE DU PORT ' : 'CAFÉ ЖЖ ŒUVRE ').repeat(1 + ((i * 7) % 11)) +
        'FIN'
      ).slice(0, 300),
    ]),
  );
});

test('un .xls abîmé, piégé ou protégé s’arrête net', async () => {
  const src = xls('bnp'),
    no = (b, r) => assert.rejects(E.readFile('a.xls', buf(b)), r);
  await no(src.subarray(0, 1000), /illisible/);
  // Une table qui renvoie chaque secteur sur lui-même
  const loop = Buffer.from(src),
    fat = (loop.readUInt32LE(76) + 1) * 512;
  for (let i = 0; i < 128; i++) loop.writeUInt32LE(i, fat + i * 4);
  await no(loop, /illisible/);
  const at = src.indexOf(Buffer.from([0x09, 0x08, 0x10, 0x00, 0x00, 0x06])),
    lock = Buffer.from(src),
    page = lock.indexOf(Buffer.from([0x42, 0x00, 0x02, 0x00]), at);
  assert.ok(at > 0 && page > 0);
  lock[page] = 0x2f;
  await no(lock, /mot de passe/);
  let g = 7;
  const rnd = n => (g = (Math.imul(g, 1103515245) + 12345) & 0x7fffffff) % n;
  for (let i = 0; i < 1500; i++) {
    const b = Buffer.from(src);
    for (let k = 1 + rnd(12); k; k--) {
      const p = 8 + rnd(rnd(2) ? 600 : b.length - 12);
      b.writeUInt32LE([0xffffffff, 0, 0x7fffffff, rnd(64), 0xfffffffe][rnd(5)], p);
    }
    const t = performance.now();
    await E.readFile('a.xls', buf(b)).catch(e => assert.equal(e.constructor, Error, e.stack));
    assert.ok(performance.now() - t < 1000);
  }
});
