import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createOta } from './ota.mjs';

const {
  OTA_SIGNING_KEY,
  REPOSITORY = 'https://github.com/ElProfessorFRidg/a-decouvert',
  PORT = 3000,
} = process.env;

const ota = createOta({
  repository: REPOSITORY,
  folder: mkdtempSync(join(tmpdir(), 'ota-')),
  privateKey: OTA_SIGNING_KEY,
});
await ota.start();
ota.server.listen(PORT);
