import { createVault, openStore } from './vault.mjs';

const store = openStore(process.env.DATA_DIR || '.tmp');
const server = createVault({ store, accessCode: process.env.ACCESS_CODE });
server.listen(process.env.PORT || 3000, () => console.log('Coffre ouvert.'));

process.on('SIGTERM', () => {
  server.close(() => {
    store.close();
    process.exit(0);
  });
  server.closeIdleConnections();
});
