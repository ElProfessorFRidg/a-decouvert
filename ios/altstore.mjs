// Tient altstore.json à jour : la version publique, puis une app d'essai par PR ouverte.
// Usage : node ios/altstore.mjs <altstore.json> add <ipa> <lien> <fichier de notes> <pseudo/repo> <branche ou tag>
//         node ios/altstore.mjs <altstore.json> remove <PR>
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const [file, action, ...args] = process.argv.slice(2);
const isPreview = app => /\.pr\d+$/.test(app.bundleIdentifier);

const unzip = (ipa, path) =>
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

function add(source, [ipa, downloadURL, notesFile, repo, ref]) {
  const raw = `https://raw.githubusercontent.com/${repo}/${ref}`;
  const bytes = readFileSync(ipa);
  const info = plist(unzip(ipa, 'Payload/*.app/Info.plist'));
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
  const icon = `${raw}/ios/Assets.xcassets/AppIcon.appiconset/icon.png`;
  const app = {
    name: info.CFBundleDisplayName,
    bundleIdentifier: info.CFBundleIdentifier,
    developerName: repo.split('/')[0],
    subtitle: 'Importe tes relevés, vois où part ton argent',
    localizedDescription:
      "Tu importes ton relevé bancaire, elle trie tes dépenses et te chambre dessus.\n\nImport CSV ou ZIP sans doublon, abonnements détectés, budgets, espèces, voyages, un jeu sur tes propres chiffres et un bilan par année.\n\nTout reste sur ton iPhone, chiffré si tu crées un code. L'app marche sans réseau.",
    iconURL: icon,
    tintColor: '#2f5bff',
    category: 'utilities',
    screenshots: ['accueil', 'operations', 'devine'].map(n => `${raw}/docs/iphone/${n}.jpg`),
    versions: [version],
    appPermissions: {
      entitlements: entitlements(unzip(ipa, `Payload/*.app/${info.CFBundleExecutable}`)),
      privacy,
    },
  };
  const old = source.apps.find(a => a.bundleIdentifier === app.bundleIdentifier);
  // Une PR ne garde que sa dernière compilation, la version publique garde son historique.
  if (old && !isPreview(app))
    app.versions.push(...old.versions.filter(v => v.version !== version.version));
  const others = source.apps.filter(a => a !== old);
  return {
    name: 'Budget perso',
    subtitle: 'Ton budget, sur ton iPhone et nulle part ailleurs',
    iconURL: icon,
    website: `https://github.com/${repo}`,
    tintColor: '#2f5bff',
    apps: [...others, app].sort((a, b) => isPreview(a) - isPreview(b)),
  };
}

const remove = (source, [pr]) => ({
  ...source,
  apps: source.apps.filter(a => !a.bundleIdentifier.endsWith(`.pr${pr}`)),
});

const before = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { apps: [] };
const after = { add, remove }[action](before, args);
if (after.apps[0]) after.iconURL = after.apps[0].iconURL;
writeFileSync(file, JSON.stringify(after, null, 2) + '\n');
for (const app of after.apps) console.log(app.name, app.versions[0].version, app.versions[0].size);
