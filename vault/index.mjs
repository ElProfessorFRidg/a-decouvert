import { join } from 'node:path';
import { createGate } from './auth.mjs';
import { createVault, openStore } from './vault.mjs';

const dir = process.env.DATA_DIR || '.tmp';
const store = openStore(dir);
const gate = createGate({
  audience: 'coffre',
  accessCode: process.env.ACCESS_CODE,
  file: join(dir, 'devices.json'),
});
const server = createVault({ store, gate });
server.listen(process.env.PORT || 3000, () => console.log('Coffre ouvert.'));

process.on('SIGTERM', () => {
  server.close(() => {
    store.close();
    process.exit(0);
  });
  server.closeIdleConnections();
});
