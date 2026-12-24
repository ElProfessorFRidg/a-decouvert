// Ajoute une version à altstore.json en lisant l'IPA publié.
// Usage : node ios/altstore.mjs <ipa> <lien de téléchargement> <fichier de notes> <pseudo/repo> <branche>
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const [ipa, downloadURL, notesFile, repo, branch] = process.argv.slice(2);
const file = new URL('../altstore.json', import.meta.url);
const raw = `https://raw.githubusercontent.com/${repo}/${branch}`;

const unzip = path =>
  execFileSync('unzip', ['-p', ipa, path], { maxBuffer: 200 * 1024 * 1024, stdio: 'pipe' });
const plist = input =>
  JSON.parse(
    execFileSync(
      'python3',
      ['-c', 'import json,plistlib,sys;print(json.dumps(plistlib.loads(sys.stdin.buffer.read())))'],
      { input },
    ),
  );

// Les entitlements sont dans la signature du binaire ; un IPA non signé n'en a pas.
function entitlements(binary) {
  const at = binary.indexOf(Buffer.from('fade7171', 'hex'));
  if (at < 0) return [];
  const xml = binary.subarray(at + 8, at + binary.readUInt32BE(at + 4));
  return xml.includes('<plist') ? Object.keys(plist(xml)) : [];
}

const bytes = readFileSync(ipa);
const info = plist(unzip('Payload/*.app/Info.plist'));
const privacy = Object.fromEntries(
  Object.entries(info).filter(([key]) => /^NS.*UsageDescription$/.test(key)),
);

const version = {
  version: info.CFBundleShortVersionString,
  buildVersion: info.CFBundleVersion,
  date: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
  localizedDescription: readFileSync(notesFile, 'utf8').trim(),
  downloadURL,
  size: bytes.length,
  sha256: createHash('sha256').update(bytes).digest('hex'),
  minOSVersion: info.MinimumOSVersion,
};

const older = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).apps[0].versions : [];
const icon = `${raw}/ios/Assets.xcassets/AppIcon.appiconset/icon.png`;

const source = {
  name: 'Budget perso',
  subtitle: 'Ton budget, sur ton iPhone et nulle part ailleurs',
  iconURL: icon,
  website: `https://github.com/${repo}`,
  tintColor: '#2f5bff',
  apps: [
    {
      name: info.CFBundleDisplayName,
      bundleIdentifier: info.CFBundleIdentifier,
      developerName: repo.split('/')[0],
      subtitle: 'Importe tes relevés, vois où part ton argent',
      localizedDescription:
        "Tu importes ton relevé bancaire, elle trie tes dépenses et te chambre dessus.\n\nImport CSV ou ZIP sans doublon, abonnements détectés, budgets, espèces, voyages, un jeu sur tes propres chiffres et un bilan par année.\n\nTout reste sur ton iPhone, chiffré si tu crées un code. L'app marche sans réseau.",
      iconURL: icon,
      tintColor: '#2f5bff',
      category: 'utilities',
      screenshots: ['accueil', 'operations', 'devine'].map(n => `${raw}/docs/iphone/${n}.png`),
      versions: [version, ...older.filter(v => v.version !== version.version)],
      appPermissions: {
        entitlements: entitlements(unzip(`Payload/*.app/${info.CFBundleExecutable}`)),
        privacy,
      },
    },
  ],
};

writeFileSync(file, JSON.stringify(source, null, 2) + '\n');
console.log(`altstore.json : ${version.version} (${version.buildVersion}), ${version.size} octets`);
