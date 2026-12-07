// -----------------------------------------------------------------------------
// Every text the container sends to Gladys, in the four languages of its
// interface. German says "du", Spanish "usted" (test/i18n.test.js).
//
// Gladys shows what a handler resolves in green and what it throws in red:
// every failure throws an ActionFailure carrying the multi-language object.
// -----------------------------------------------------------------------------

export class ActionFailure extends Error {
  constructor(text) {
    super(text.en);
    this.message = text;
  }
}

/** Connection status of the configuration page (setConnectionStatus). */
export const CONNECTION_TEXT = {
  noKiosk: {
    en: 'Enter the address and the API token of an iPad running Kiosker.',
    fr: "Saisissez l'adresse et le jeton d'API d'un iPad équipé de Kiosker.",
    de: 'Gib die Adresse und das API-Token eines iPads mit Kiosker ein.',
    es: 'Introduzca la dirección y el token de API de un iPad con Kiosker.',
  },
  invalid: {
    en: 'Invalid address for kiosk {slots}: enter an IP address or a host name.',
    fr: "Adresse invalide pour le kiosque {slots} : saisissez une adresse IP ou un nom d'hôte.",
    de: 'Ungültige Adresse für Kiosk {slots}: Gib eine IP-Adresse oder einen Hostnamen ein.',
    es: 'Dirección no válida para el quiosco {slots}: introduzca una dirección IP o un nombre de host.',
  },
  missingToken: {
    en: 'Kiosk {slots} has no API token: generate one in Kiosker, Settings, API.',
    fr: "Le kiosque {slots} n'a pas de jeton d'API : générez-en un dans Kiosker, Réglages, API.",
    de: 'Kiosk {slots} hat kein API-Token: Erzeuge eines in Kiosker unter Einstellungen, API.',
    es: 'El quiosco {slots} no tiene token de API: genere uno en Kiosker, Ajustes, API.',
  },
  auth: {
    en: 'Kiosk {slots} refuses the API token: copy it again from the Kiosker app.',
    fr: "Le kiosque {slots} refuse le jeton d'API : recopiez-le depuis l'application Kiosker.",
    de: 'Kiosk {slots} lehnt das API-Token ab: Kopiere es erneut aus der Kiosker-App.',
    es: 'El quiosco {slots} rechaza el token de API: cópielo de nuevo desde la aplicación Kiosker.',
  },
  ipFilter: {
    en: "Kiosk {slots} refuses Gladys' address: add it to the IP whitelist in Kiosker.",
    fr: "Le kiosque {slots} refuse l'adresse de Gladys : ajoutez-la à la liste blanche IP de Kiosker.",
    de: 'Kiosk {slots} lehnt die Adresse von Gladys ab: Füge sie der IP-Whitelist in Kiosker hinzu.',
    es: 'El quiosco {slots} rechaza la dirección de Gladys: añádala a la lista blanca de IP de Kiosker.',
  },
};

/** Red messages of commands, scene actions and widget buttons. */
export const ERROR_TEXT = {
  unknownKiosk: {
    en: 'This kiosk is not configured in the integration any more.',
    fr: "Ce kiosque n'est plus configuré dans l'intégration.",
    de: 'Dieser Kiosk ist in der Integration nicht mehr eingerichtet.',
    es: 'Este quiosco ya no está configurado en la integración.',
  },
  unreachable: {
    en: 'The iPad does not answer: check that it is on and that Kiosker is open.',
    fr: "L'iPad ne répond pas : vérifiez qu'il est allumé et que Kiosker est ouvert.",
    de: 'Das iPad antwortet nicht: Prüfe, ob es eingeschaltet und Kiosker geöffnet ist.',
    es: 'El iPad no responde: compruebe que está encendido y que Kiosker está abierto.',
  },
  auth: {
    en: 'The iPad refuses the API token: copy it again from the Kiosker app.',
    fr: "L'iPad refuse le jeton d'API : recopiez-le depuis l'application Kiosker.",
    de: 'Das iPad lehnt das API-Token ab: Kopiere es erneut aus der Kiosker-App.',
    es: 'El iPad rechaza el token de API: cópielo de nuevo desde la aplicación Kiosker.',
  },
  ipFilter: {
    en: "The iPad refuses Gladys' address: add it to the IP whitelist in Kiosker.",
    fr: "L'iPad refuse l'adresse de Gladys : ajoutez-la à la liste blanche IP de Kiosker.",
    de: 'Das iPad lehnt die Adresse von Gladys ab: Füge sie der IP-Whitelist in Kiosker hinzu.',
    es: 'El iPad rechaza la dirección de Gladys: añádala a la lista blanca de IP de Kiosker.',
  },
  refused: {
    en: 'Kiosker refused the request: {reason}',
    fr: 'Kiosker a refusé la demande : {reason}',
    de: 'Kiosker hat die Anfrage abgelehnt: {reason}',
    es: 'Kiosker ha rechazado la solicitud: {reason}',
  },
  invalidAnswer: {
    en: 'Kiosker sent an unexpected answer: update the app.',
    fr: "Kiosker a envoyé une réponse inattendue : mettez l'application à jour.",
    de: 'Kiosker hat eine unerwartete Antwort gesendet: Aktualisiere die App.',
    es: 'Kiosker ha enviado una respuesta inesperada: actualice la aplicación.',
  },
  readOnly: {
    en: 'This feature cannot be controlled.',
    fr: 'Cette fonctionnalité ne se pilote pas.',
    de: 'Diese Funktion lässt sich nicht steuern.',
    es: 'Esta función no se puede controlar.',
  },
  noDevice: {
    en: 'Choose a kiosk.',
    fr: 'Choisissez un kiosque.',
    de: 'Wähle einen Kiosk.',
    es: 'Elija un quiosco.',
  },
  badUrl: {
    en: 'Enter a full web address, starting with http:// or https://.',
    fr: 'Saisissez une adresse web complète, commençant par http:// ou https://.',
    de: 'Gib eine vollständige Webadresse ein, die mit http:// oder https:// beginnt.',
    es: 'Introduzca una dirección web completa, que empiece por http:// o https://.',
  },
  noText: {
    en: 'Enter the message to show.',
    fr: 'Saisissez le message à afficher.',
    de: 'Gib die anzuzeigende Nachricht ein.',
    es: 'Introduzca el mensaje que desea mostrar.',
  },
  noKiosk: CONNECTION_TEXT.noKiosk,
};

/** Green messages of the scene actions and widget buttons. */
export const DONE_TEXT = {
  load_url: {
    en: 'Page opened.',
    fr: 'Page ouverte.',
    de: 'Seite geöffnet.',
    es: 'Página abierta.',
  },
  reload: {
    en: 'Page reloaded.',
    fr: 'Page rechargée.',
    de: 'Seite neu geladen.',
    es: 'Página recargada.',
  },
  go_home: {
    en: 'Back to the start page.',
    fr: "Retour à la page d'accueil.",
    de: 'Zurück zur Startseite.',
    es: 'De vuelta a la página de inicio.',
  },
  wake_up: {
    en: 'Screensaver hidden.',
    fr: 'Écran de veille masqué.',
    de: 'Bildschirmschoner ausgeblendet.',
    es: 'Salvapantallas ocultado.',
  },
  show_message: {
    en: 'Message shown.',
    fr: 'Message affiché.',
    de: 'Nachricht angezeigt.',
    es: 'Mensaje mostrado.',
  },
  hide_message: {
    en: 'Message hidden.',
    fr: 'Message masqué.',
    de: 'Nachricht ausgeblendet.',
    es: 'Mensaje ocultado.',
  },
};

/** Label of the button closing a message shown on the iPad. */
export const CLOSE_TEXT = { en: 'Close', fr: 'Fermer', de: 'Schließen', es: 'Cerrar' };

/** Report of the "Test the connection" action, one table per language. */
export const TEST_TEXT = {
  en: {
    ok: (name, app, battery) => `${name}: OK (${app}${battery})`,
    battery: (level) => `, battery ${level} %`,
    unreachable: (name) => `${name}: no answer`,
    auth: (name) => `${name}: token refused`,
    ipFilter: (name) => `${name}: Gladys' address not in the IP whitelist`,
    other: (name) => `${name}: unexpected answer`,
    invalid: (name) => `${name}: invalid address`,
    noToken: (name) => `${name}: no API token`,
  },
  fr: {
    ok: (name, app, battery) => `${name} : OK (${app}${battery})`,
    battery: (level) => `, batterie ${level} %`,
    unreachable: (name) => `${name} : pas de réponse`,
    auth: (name) => `${name} : jeton refusé`,
    ipFilter: (name) => `${name} : adresse de Gladys absente de la liste blanche IP`,
    other: (name) => `${name} : réponse inattendue`,
    invalid: (name) => `${name} : adresse invalide`,
    noToken: (name) => `${name} : pas de jeton d'API`,
  },
  de: {
    ok: (name, app, battery) => `${name}: OK (${app}${battery})`,
    battery: (level) => `, Akku ${level} %`,
    unreachable: (name) => `${name}: keine Antwort`,
    auth: (name) => `${name}: Token abgelehnt`,
    ipFilter: (name) => `${name}: Adresse von Gladys nicht in der IP-Whitelist`,
    other: (name) => `${name}: unerwartete Antwort`,
    invalid: (name) => `${name}: ungültige Adresse`,
    noToken: (name) => `${name}: kein API-Token`,
  },
  es: {
    ok: (name, app, battery) => `${name}: OK (${app}${battery})`,
    battery: (level) => `, batería ${level} %`,
    unreachable: (name) => `${name}: sin respuesta`,
    auth: (name) => `${name}: token rechazado`,
    ipFilter: (name) => `${name}: dirección de Gladys fuera de la lista blanca de IP`,
    other: (name) => `${name}: respuesta inesperada`,
    invalid: (name) => `${name}: dirección no válida`,
    noToken: (name) => `${name}: sin token de API`,
  },
};

/** Kiosk N in the four languages (messages of the test and of the connection status). */
export const KIOSK_WORD = { en: 'Kiosk', fr: 'Kiosque', de: 'Kiosk', es: 'Quiosco' };

/** Replaces `{name}` placeholders in every language of a text. */
export function fill(text, values) {
  return Object.fromEntries(
    Object.entries(text).map(([lang, value]) => [
      lang,
      value.replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? '')),
    ]),
  );
}
