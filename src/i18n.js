// en-US (default) and French, chosen from the operating system language.
export const MESSAGES = {
  en: { title: 'API drift report', severity: 'Severity', code: 'Finding', endpoint: 'Endpoint', detail: 'Detail', none: 'No drift found', failed: 'FAILED', passed: 'PASSED', listening: 'Recording proxy on', saved: 'Saved', endpoints: 'endpoints', error: 'Error' },
  fr: { title: 'Rapport de dérive d’API', severity: 'Gravité', code: 'Constat', endpoint: 'Point d’accès', detail: 'Détail', none: 'Aucune dérive', failed: 'ÉCHEC', passed: 'RÉUSSI', listening: 'Proxy d’enregistrement sur', saved: 'Enregistré', endpoints: 'points d’accès', error: 'Erreur' },
};

export function language(explicit, env = process.env) {
  const value = explicit || env.LC_ALL || env.LC_MESSAGES || env.LANG || Intl.DateTimeFormat().resolvedOptions().locale;
  return String(value).toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

export const translator = (explicit) => {
  const table = MESSAGES[language(explicit)];
  return (key) => table[key];
};
