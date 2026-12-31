// These expect lowercase. They are strict so that a name reads the same here and
// in the URL parser that later picks the host to contact.

const MAX_HOST_NAME_LENGTH = 253
/** The last label starts with a letter, as every top-level domain does. If it
 *  could be a number, `127.1` and `0x7f.0x1` would be names, but a URL parser
 *  reads both as 127.0.0.1. */
const HOST_NAME = /^(?:[a-z0-9_-]{1,63}\.)*[a-z][a-z0-9-]{0,62}$/

/** 0 to 255. Without leading zeros, as `010` is 8 to a URL parser. */
const IPV4_PART = '(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)'
const IPV4_ADDRESS = new RegExp(`^${IPV4_PART}(?:\\.${IPV4_PART}){3}$`)

/** Includes names of one label, such as `localhost`. */
function isHostName(host: string): boolean {
  return host.length <= MAX_HOST_NAME_LENGTH && HOST_NAME.test(host)
}

function isIpv4Address(host: string): boolean {
  return IPV4_ADDRESS.test(host)
}

function isDomainName(host: string): boolean {
  return host.includes('.') && isHostName(host)
}

export { isDomainName, isHostName, isIpv4Address }
