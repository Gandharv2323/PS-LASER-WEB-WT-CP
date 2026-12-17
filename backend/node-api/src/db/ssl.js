// Optional TLS for the MySQL connection (managed MySQL / any DB reached over a network you do not control).
//   DB_SSL=true                       encrypt the connection, verify the server certificate
//   DB_SSL_CA=<PEM text or file path> CA certificate to verify against (managed providers publish one)
//   DB_SSL_REJECT_UNAUTHORIZED=false  encrypt but DO NOT verify (self-signed test servers only)
// Unset / DB_SSL=false: plain connection (local XAMPP, or a database on a private network).
import fs from 'node:fs';

export const isPem = (value) => /-----BEGIN [A-Z ]+-----/.test(value);

/** DB_SSL_CA may be inline PEM (env vars often store newlines as "\n") or a path to a .pem file. */
export function readCa(value) {
  if (!value) return undefined;
  return isPem(value) ? value.replace(/\\n/g, '\n') : fs.readFileSync(value, 'utf8');
}

/** Returns the mysql2 `ssl` option, or undefined when TLS is off. */
export function buildSslOptions(env) {
  if ((env.DB_SSL ?? 'false') !== 'true') return undefined;
  const ca = readCa((env.DB_SSL_CA ?? '').trim());
  return {
    rejectUnauthorized: (env.DB_SSL_REJECT_UNAUTHORIZED ?? 'true') !== 'false',
    ...(ca ? { ca } : {}),
  };
}
