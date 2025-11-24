function formatMeta(meta) {
  try {
    return meta ? ` ${JSON.stringify(meta)}` : '';
  } catch {
    return '';
  }
}

function info(message, meta) {
  const ts = new Date().toISOString();
  console.log(`[${ts}] [INFO] ${message}${formatMeta(meta)}`);
}

function warn(message, meta) {
  const ts = new Date().toISOString();
  console.warn(`[${ts}] [WARN] ${message}${formatMeta(meta)}`);
}

function error(message, meta) {
  const ts = new Date().toISOString();
  console.error(`[${ts}] [ERROR] ${message}${formatMeta(meta)}`);
}

module.exports = {
  info,
  warn,
  error,
};
