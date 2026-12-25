import { networkInterfaces } from 'node:os'

// Um celular na mesma rede precisa do endereço do computador, não de localhost.
export function localAddress() {
  const local = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/
  return Object.values(networkInterfaces())
    .flat()
    .find((entry) => entry?.family === 'IPv4' && !entry.internal && local.test(entry.address))?.address
}
