// Loads ../.env for `npm run dev`, preloaded with `node --import`.
//
// Why not `--env-file-if-exists=../.env` like the other scripts: in watch mode Node also
// watches the env file, and on Windows it does that by watching the file's whole folder,
// which is the repository root. Every write anywhere (.git, node_modules, a log file) then
// restarted the API. Loading the file here keeps the watcher on --watch-path only.
//
// Like --env-file, this never overrides a variable that is already set. Editing .env needs
// a manual restart of `npm run dev`.
try {
  process.loadEnvFile('../.env');
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}
