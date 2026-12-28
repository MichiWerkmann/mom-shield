(() => {
  const state = {
    map: {},
    reverse: {},
    history: {},
    historyOrder: [],
    config: {
      historyLimit: 6000
    },
    counter: {
      PERSON: 0,
      ORG: 0,
      EMAIL: 0,
      PHONE: 0,
      IBAN: 0,
      ADDRESS: 0,
      ACCOUNT: 0,
      ID: 0,
      CREDIT_CARD: 0,
      DATE: 0,
      SECRET: 0,
      PASSWORD: 0,
      IP: 0,
      GPS: 0,
      HEALTH: 0
    }
  };

  const TOKEN_TYPES =
    "(PERSON|ORG|EMAIL|PHONE|IBAN|ADDRESS|ACCOUNT|ID|CREDIT_CARD|DATE|SECRET|PASSWORD|IP|GPS|HEALTH)";
  const TOKEN_REGEX = new RegExp(`\\[\\[${TOKEN_TYPES}_\\d{3,}\\]\\]`, "g");

  const patterns = {
    email: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,

    // Whitespace runs of up to 3 chars (incl. \n) so IBANs that wrap across
    // PDF footer/table lines still get caught.
    ibanDE: /\bDE\d{2}(?:\s{0,3}\d{4}){4}\s{0,3}\d{2}\b/gi,
    iban: /\b[A-Z]{2}\d{2}(?:[ \t\r\n]{0,3}[A-Z0-9]){10,30}\b/gi,
    ibanLoose: /\b[A-Z]{2}\d{2}(?:\s{0,3}[A-Z0-9]{4}){3,7}\b/gi,
    ibanContext: /\b(?:iban)\b\s*[:#\-]?\s*(DE\d{2}(?:\s{0,3}\d{4}){4}\s{0,3}\d{2}|[A-Z]{2}\d{2}(?:[ \t\r\n]{0,3}[A-Z0-9]){10,30})\b/gi,
    bicContext: /\b(?:bic|swift(?:[-\s]?code)?)\b\s*[:#\-]?\s*([A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?)\b/gi,

    accountContext:
      /\b(?:konto(?:nummer|nr\.?)?|kundennummer|customer\s*(?:id|number)|account\s*(?:id|number)|vertragsnummer|referenznummer|mitgliedsnummer)\b(?:\s+(?:ist|lautet))?\s*[:=]?\s*([A-Z0-9][A-Z0-9\-]{5,31})\b/gi,

    // German tax-id: "Steuer-ID", "Steueridentifikationsnummer",
    // "Steuer-Identifikationsnummer" (with hyphen), tolerating noun-phrase
    // filler like "der Klägerin lautet" between label and value.
    taxIdContext:
      /\b(?:steuer[-\s]?id|steuer[-\s]?identifikations[-\s]?(?:nummer|nr\.?)?|tax\s*id)\b(?:\s+(?:der|die|des|den|von|im|in)\s+\p{L}+){0,3}(?:\s+(?:ist|lautet|is))?\s*[:=]?\s*(\d{2}\s?\d{3}\s?\d{3}\s?\d{3})\b/giu,

    phoneContext:
      /\b(?:tel(?:efon)?|phone|mobil(?:nummer)?|handy|fax|durchwahl|hotline|notfallnummer)\b\s*[:\-]?\s*(\+?[0-9][0-9\s\-./()]{6,}[0-9])\b/gi,
    phoneContextSuffix:
      /\b(\+?[0-9][0-9\s\-./()]{6,}[0-9])\s*(?:tel(?:efon)?|phone|mobil(?:nummer)?|handy|fax)\b/gi,
    phoneIntl:
      /(?<!\d)(\+\d{1,3}(?:[\s\-./()]?\d){7,14})(?!\d)/g,
    // phone_loose: matches plain DE numbers (no context). Guarded with
    // lookbehind against letters/dashes so we don't slice into alphanumeric
    // IDs like "PI-22-04/2024-1187".
    phoneLoose:
      /(?<![\dA-Za-z\-])(?:\+49|0049|0)(?:[\s\-./()]?\d){7,14}(?!\d)/g,

    addressStreet:
      /\b(?:[\p{Lu}][\p{L}\p{M}\-]{2,}(?:[ \t]+[\p{Lu}][\p{L}\p{M}\-]{2,}){0,3})[ \t]+(?:straße|strasse|str\.|weg|platz|allee|gasse|ring|ufer|damm|chaussee|steig|pfad|zeile|hof|promenade)[ \t]+\d{1,4}[a-zA-Z]?\b/giu,
    addressStreetCompound:
      /\b[\p{Lu}][\p{L}\p{M}\-]{2,}(?:str\.|straße|strasse|weg|platz|allee|gasse|ring|ufer|damm|chaussee|steig|pfad|zeile|hof|promenade)[ \t]+\d{1,4}[a-zA-Z]?\b/giu,
    addressPostalCity:
      /(?<![\d\p{L}])\d{5}[ \t]+[\p{Lu}][\p{L}\p{M}\-]+(?:[ \t-]+[\p{Lu}][\p{L}\p{M}\-]+){0,3}\b/gu,

    personContextStrong:
      /\b(?:mein(?:e|er)?\s+name|ansprechpartner|kontaktperson|bearbeiter|bearbeiterin|geschäftsführer|geschaeftsfuehrer|rechnungsempfänger|rechnungsempfaenger|kunde|kundin)\b(?!-)\s*(?:ist|hei(?:ss|ß|s)t?)?\s*[:\-]?\s*([\p{Lu}][\p{L}\p{M}'\-]{1,30}(?:\s+[\p{Lu}][\p{L}\p{M}'\-]{1,30}){0,2})\b/giu,
    personLabelOnly:
      /(?:^|\n)\s*name\s*[:\-]\s*([\p{Lu}][\p{L}\p{M}'\-]{1,30}(?:\s+[\p{Lu}][\p{L}\p{M}'\-]{1,30}){0,2})\b/giu,
    // Salutation: /i flag makes \p{Lu} match lowercase too (ECMAScript quirk),
    // so spell the salutation cases explicitly and drop /i. That keeps the
    // captured-name part case-sensitive (uppercase-led) and prevents the
    // greedy alternative from slurping trailing lowercase prose.
    // German salutations: Herr/Herrn/Frau + abbreviations + formal "Sehr
    // geehrter/geehrte Frau/Herr". Case spelled explicitly because /i makes
    // \p{Lu} match lowercase letters in V8 (which would slurp trailing prose).
    personSalutation:
      /\b(?:[Hh]err(?:n)?|[Ff]rau|[Hh]r\.?|[Ff]r\.?|[Ss]ehr\s+geehrter?\s+(?:[Hh]err(?:n)?|[Ff]rau))\s+(?:(?:Dr|Prof|Dipl\.-[A-Za-z]+|Ing|Mag|med|jur|rer\.\s?nat)\.?\s+)*([\p{Lu}][\p{L}\p{M}'\-]{1,30}(?:\s+[\p{Lu}][\p{L}\p{M}'\-]{1,30}){0,2})\b/gu,
    mailGreetingName:
      /\b(?:guten tag|hallo|liebe|lieber|guten morgen|guten abend)\s+([\p{Lu}][\p{L}\p{M}'\-]{1,30}(?:\s+[\p{Lu}][\p{L}\p{M}'\-]{1,30}){0,2})\b/giu,

    organizationWithLegalForm:
      /\b((?:[\p{Lu}][\p{L}\p{M}0-9'&\-]*\.?)(?:[ \t]+(?:[\p{Lu}][\p{L}\p{M}0-9'&\-]*\.?|&)){0,8}[ \t]+(?:GmbH(?:[ \t]*&[ \t]*Co\.[ \t]*KG)?|AG|KG|UG|OHG|GbR|SE|e\.?\s*K\.?|eG|Inc\.?|Ltd\.?|LLC))\b/gu,

    birthdateContext:
      /\b(?:geb(?:urts)?datum|date\s*of\s*birth|dob)\b\s*[:\-]?\s*([0-3]?\d[.\-/][01]?\d[.\-/](?:19|20)\d{2})\b/gi,
    dateContext:
      /\b(?:datum|date|vom|am|stand)\b\s*[:\-]?\s*([0-3]?\d[.\-/][01]?\d[.\-/](?:19|20)\d{2})\b/gi,

    idContext:
      /\b(?:ausweis(?:nummer)?|personalausweis(?:nummer)?|reisepass(?:nummer)?|passport|id(?:\s*nr\.?)?)\b(?:\s+(?:ist|lautet))?\s*[:=]?\s*([A-Z0-9][A-Z0-9\- ]{5,31})\b/gi,
    passportContext:
      /\b(?:reisepass(?:nummer)?|passport(?:\s*number)?)\b(?:\s+(?:ist|lautet))?\s*[:=]?\s*([A-Z0-9][A-Z0-9\-]{5,31})\b/gi,
    insuranceContext:
      /\b(?:krankenversicherungsnummer|versicherungsnummer)\b(?:\s+(?:ist|lautet))?\s*[:=]?\s*([A-Z0-9][A-Z0-9\-]{5,31})\b/gi,

    creditCardContext:
      /\b(?:kreditkarte|credit\s*card|kartennummer|visa|mastercard)\b(?:\s*(?:ist|lautet|:|=|hat\s+die\s+nummer|für\s+die\s+zahlung\s+ist|erfolgte\s+mit))?\s+([0-9][0-9 \-]{11,25}[0-9])\b/gi,
    creditCardLoose:
      /\b(?:\d[ -]*?){13,19}\b/g,

    passwordContextQuoted:
      /((?:^|[{\s,;])["']?(?:password|passwort|pwd|kennwort|passphrase)(?:["']?\s*(?:ist|lautet|:|=)\s*|(?:\s+für\s+den\s+account\s+lautet\s+)))(["'])([^"'`\r\n]{4,256})\2/giu,
    passwordContextBare:
      /((?:^|[{\s,;])["']?(?:password|passwort|pwd|kennwort|passphrase)(?:["']?\s*(?:ist|lautet|:|=)\s*|(?:\s+für\s+den\s+account\s+lautet\s+)))([^\s,;}{]{4,256})/giu,

    secretContextQuoted:
      /((?:^|[{\s,;])["']?(?:api(?:[_\-\s]?key)|apikey|secret|token|access(?:[_\-\s]?token)|refresh(?:[_\-\s]?token)|bearer(?:[_\-\s]?token)|auth(?:[_\-\s]?token)|session(?:[_\-\s]?token)|client(?:[_\-\s]?secret)|private(?:[_\-\s]?key)|aws_secret_access_key|openai_api_key|github_token)["']?\s*(?:ist|lautet|:|=)\s*)(["'])([^"'`\r\n]{6,512})\2/giu,
    secretContextBare:
      /((?:^|[{\s,;])["']?(?:api(?:[_\-\s]?key)|apikey|secret|token|access(?:[_\-\s]?token)|refresh(?:[_\-\s]?token)|bearer(?:[_\-\s]?token)|auth(?:[_\-\s]?token)|session(?:[_\-\s]?token)|client(?:[_\-\s]?secret)|private(?:[_\-\s]?key)|aws_secret_access_key|openai_api_key|github_token)["']?\s*(?:ist|lautet|:|=)\s*)([A-Za-z0-9_./~+=:@\-]{8,512})(?=$|[\s,;}{])/giu,
    authorizationBearer:
      /(\bauthorization\b\s*:\s*bearer\s+)([A-Za-z0-9._~+\/=-]{8,2048})/giu,

    openAiProjectKey:
      /\bsk-proj-[A-Za-z0-9_-]{16,}\b/g,
    openAiApiKey:
      /\bsk-(?!proj-)[A-Za-z0-9_-]{20,}\b/g,
    openAiLegacyLiveKey:
      /\bsk_(?:live|test)_[A-Za-z0-9]{10,}\b/g,
    githubToken:
      /\b(?:github_pat_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9]{20,})\b/g,
    slackToken:
      /\bxox(?:a|b|p|r|s)-[A-Za-z0-9-]{10,}\b/g,
    awsAccessKeyId:
      /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g,
    jwt:
      /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{3,}(?:\.[A-Za-z0-9_-]{3,})?\b/g,

    ipContext:
      /\b(?:ip(?:-adresse)?|externe\s+ip|interne\s+ip|server\s+meldete\s+sich\s+von|zugriff\s+kam\s+von|system\s+loggte\s+die\s+ip|zugriff\s+von)\b[^0-9]{0,20}((?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))\b/gi,
    gps:
      /(?<![\d.,])-?(?:[1-8]?\d\.\d{3,}|90\.0{3,})\s*,\s*-?(?:1[0-7]\d\.\d{3,}|[1-9]?\d\.\d{3,}|180\.0{3,})(?![\d.])/g,

    healthContext:
      /\b(?:diagnose|diagnostiziert\s+mit|patient\s+wurde\s+mit)\s+([A-Za-zÄÖÜäöüß0-9 \-]{3,80}?)(?=\s+diagnostiziert\b|[.,;!?]|$)/giu,
    healthDiagnosisLine:
      /\bdiagnose\b\s*[:=]\s*([A-Za-zÄÖÜäöüß0-9 \-]{3,80})(?=[.,;!?]|$)/giu,
    healthDoctorFound:
      /\b(?:der\s+arzt\s+stellte|ärztlich\s+festgestellt)\s+([A-Za-zÄÖÜäöüß0-9 \-]{3,80}?)(?=\s+fest\b|[.,;!?]|$)/giu,
    healthSuffersFrom:
      /\b(?:patient\s+leidet\s+an|leidet\s+an)\s+([A-Za-zÄÖÜäöüß0-9 \-]{3,80})(?=[.,;!?]|$)/giu,

    privateKeyBlock:
      /-----BEGIN(?: RSA| OPENSSH)? PRIVATE KEY-----[\s\S]*?-----END(?: RSA| OPENSSH)? PRIVATE KEY-----/g,

    ibanContextExtra:
      /\b(?:iban|bankverbindung|konto-?iban)\b\s*[:#\-]?\s*(DE\d{2}(?:\s?\d{4}){4}\s?\d{2}|[A-Z]{2}\d{2}(?:[ \t]?[A-Z0-9]){10,30})\b/gi,
    accountContextExtra:
      /\b(?:kto\.?|konto(?:nummer|nr\.?)?|kundennummer|kunden(?:[-\s]?id)?|customer\s*(?:id|number|no\.?)|account\s*(?:id|number|no\.?|nr\.?)|acct\.?|vertragsnummer|referenznummer|mitgliedsnummer|mandatsreferenz|policy\s*number)(?:\b|(?<=\.))(?:\s+(?:ist|lautet|is))?\s*[:=]?\s*([A-Z0-9][A-Z0-9\-\/]{5,31})\b/gi,
    taxIdContextExtra:
      /\b(?:steuer(?:[-\s]?id|identifikationsnummer|nr\.?)|ust(?:[-\s]?id(?:nr\.?)?)|tax\s*(?:id|number)|vat(?:\s*id)?)(?:\b|(?<=\.))(?:\s+(?:ist|lautet|is))?\s*[:=]?\s*([A-Z0-9][A-Z0-9\- ]{6,24})\b/gi,

    phoneContextExtra:
      /\b(?:tel(?:efon)?(?:nummer|nr\.?)?|phone(?:\s*number)?|mobil(?:telefon|nummer)?|mobile(?:\s*number)?|cell(?:phone)?|handy|fax|durchwahl|extension|hotline|notfallnummer|rufnummer|whatsapp)\b\s*[:\-]?\s*(\+?[0-9][0-9\s\-./()]{6,}[0-9])\b/gi,
    phoneContextSuffixExtra:
      /\b(\+?[0-9][0-9\s\-./()]{6,}[0-9])\s*(?:tel(?:efon)?(?:nummer|nr\.?)?|phone(?:\s*number)?|mobil(?:telefon|nummer)?|mobile(?:\s*number)?|cell(?:phone)?|handy|fax|rufnummer)\b/gi,
    phoneIntlExtra:
      /(?<!\d)((?:\+\d{1,3}|00\d{2,3})(?:[\s\-./()]?\d){7,14})(?!\d)/g,

    addressStreetExtra:
      /\b(?:[\p{Lu}][\p{L}\p{M}\-]{2,}(?:\s+[\p{Lu}][\p{L}\p{M}\-]{2,}){0,4})\s+(?:street|st\.?|road|rd\.?|avenue|ave\.?|lane|ln\.?|drive|dr\.?|boulevard|blvd\.?)\s+\d{1,5}[a-zA-Z]?(?:[-\/]\d{1,4}[a-zA-Z]?)?\b/giu,
    addressStreetNumberFirstExtra:
      /\b\d{1,5}[a-zA-Z]?(?:[-\/]\d{1,4}[a-zA-Z]?)?[ \t]+[\p{Lu}][\p{L}\p{M}\-]{2,}(?:[ \t]+[\p{Lu}][\p{L}\p{M}\-]{2,}){0,4}[ \t]+(?:street|st\.?|road|rd\.?|avenue|ave\.?|lane|ln\.?|drive|dr\.?|boulevard|blvd\.?)\b(?:,[ \t]*[\p{Lu}][\p{L}\p{M}\-]+(?:[ \t]+[\p{Lu}][\p{L}\p{M}\-]+){0,3})?/giu,
    addressLineLabelExtra:
      /(?:^|\n)[ \t]*(?:address|street[ \t]*address|location)[ \t]*[:\-][ \t]*(\d{1,5}[a-zA-Z]?(?:[-\/]\d{1,4}[a-zA-Z]?)?[ \t]+[\p{Lu}][\p{L}\p{M}\-]{2,}(?:[ \t]+[\p{Lu}][\p{L}\p{M}\-]{2,}){0,4}[ \t]+(?:street|st\.?|road|rd\.?|avenue|ave\.?|lane|ln\.?|drive|dr\.?|boulevard|blvd\.?)(?:,[ \t]*[\p{Lu}][\p{L}\p{M}\-]+(?:[ \t]+[\p{Lu}][\p{L}\p{M}\-]+){0,3})?)(?=$|\r?\n)/giu,
    addressPostalCityExtra:
      /(?<![\d\p{L}])[A-Z]{1,3}-\d{4,5}[ \t]+[\p{Lu}][\p{L}\p{M}\-]+(?:[ \t-]+[\p{Lu}][\p{L}\p{M}\-]+){0,3}\b/gu,

    personContextStrongExtra:
      /\b(?:name(?:\s+ist)?|customer|client|user|person|full\s*name|contact\s*name|ansprechpartner(?:in)?|kontakt(?:person)?|bearbeiter(?:in)?|auftraggeber|auftragnehmer|empfaenger|absender|attn\.?|attention|contact\s*person)\b(?!-)\s*(?:is|ist|hei(?:ss|s)t?|lautet)?\s*[:\-]?\s*([\p{Lu}][\p{L}\p{M}'\-]{1,30}(?:\s+[\p{Lu}][\p{L}\p{M}'\-]{1,30}){0,2})\b/giu,
    personLabelOnlyExtra:
      /(?:^|\n)\s*(?:name|customer|client|user|person|full\s*name|contact\s*name|kontakt|ansprechpartner(?:in)?|contact(?:\s*person)?|attn\.?)\s*[:\-]\s*([\p{Lu}][\p{L}\p{M}'\-]{1,30}(?:\s+[\p{Lu}][\p{L}\p{M}'\-]{1,30}){0,2})\b/giu,
    personLineLabelExtra:
      /(?:^|\n)[ \t]*(?:name|customer|client|user|person|full[ \t]*name|contact[ \t]*name)[ \t]*[:\-][ \t]*([\p{Lu}][\p{L}\p{M}'\-]{1,30}(?:[ \t]+[\p{Lu}][\p{L}\p{M}'\-]{1,30}){0,2})\b/giu,
    // English & general salutations: Mr./Mrs./Ms./Miss/Dr./Prof./Sir/Madam.
    personSalutationExtra:
      /(?<!\d[ \t]?)\b(?:[Mm]r\.?|[Mm]rs\.?|[Mm]s\.?|[Mm]iss|[Dd]r\.?|[Pp]rof(?:essor)?\.?|[Ss]ir|[Mm]adam|[Mm]a'am)\s+(?:(?:Dr|Prof|Dipl\.-[A-Za-z]+|Ing|Mag|med|jur|rer\.\s?nat)\.?\s+)*([\p{Lu}][\p{L}\p{M}'\-]{1,30}(?:\s+[\p{Lu}][\p{L}\p{M}'\-]{1,30}){0,2})\b/gu,
    mailGreetingNameExtra:
      /\b(?:dear|hi|hello)\s+(?:(?:mr|mrs|ms|miss|dr|prof)\.?\s+)?([\p{Lu}][\p{L}\p{M}'\-]{1,30}(?:\s+[\p{Lu}][\p{L}\p{M}'\-]{1,30}){0,2})\b/giu,

    organizationWithLegalFormExtra:
      /\b((?:[\p{Lu}][\p{L}\p{M}0-9'&\-]*\.?)(?:[ \t]+(?:[\p{Lu}][\p{L}\p{M}0-9'&\-]*\.?|&|and|und)){0,10}[ \t]+(?:Corp\.?|Corporation|S\.?A\.?|S\.?R\.?L\.?|B\.?V\.?|N\.?V\.?|Pty\.?[ \t]*Ltd\.?|e\.?\s*V\.?))\b/gu,

    birthdateContextExtra:
      /\b(?:geb(?:urts)?datum|date\s*of\s*birth|dob)\b\s*[:\-]?\s*((?:[0-3]?\d[.\-/][01]?\d[.\-/](?:19|20)\d{2})|(?:(?:19|20)\d{2}[.\-/][01]?\d[.\-/][0-3]?\d))\b/gi,
    dateContextExtra:
      /\b(?:datum|date|vom|am|stand|issued\s*on|gueltig\s*ab|valid\s*from)\b\s*[:\-]?\s*((?:[0-3]?\d[.\-/][01]?\d[.\-/](?:19|20)\d{2})|(?:(?:19|20)\d{2}[.\-/][01]?\d[.\-/][0-3]?\d))\b/gi,

    idContextExtra:
      /\b(?:identity\s*card|national\s*id|personal\s*id|id(?:\s*(?:nr\.?|number|no\.?))?)(?:\b|(?<=\.))(?:\s+(?:ist|lautet|is))?\s*[:=]?\s*([A-Z0-9][A-Z0-9\-\/ ]{5,31})\b/gi,
    passportContextExtra:
      /\b(?:passport(?:\s*(?:number|no\.?))?|pass(?:\s*(?:number|no\.?))?|document\s*(?:number|no\.?))(?:\b|(?<=\.))(?:\s+(?:ist|lautet|is))?\s*[:=]?\s*([A-Z0-9][A-Z0-9\-\/]{5,31})\b/gi,
    insuranceContextExtra:
      /\b(?:versicherungsschein(?:nummer)?|policy\s*(?:number|no\.?)|member\s*(?:id|number)|health\s*insurance\s*(?:number|no\.?))(?:\b|(?<=\.))(?:\s+(?:ist|lautet|is))?\s*[:=]?\s*([A-Z0-9][A-Z0-9\-\/]{5,31})\b/gi,

    creditCardContextExtra:
      /\b(?:debit\s*card|card\s*(?:number|no\.?)|amex|american\s*express)\b(?:\s*(?:ist|lautet|:|=|is))?\s+([0-9][0-9 \-]{11,25}[0-9])\b/gi,

    passwordContextQuotedExtra:
      /((?:^|[{\s,;])["']?(?:passcode|pin|login(?:[_\-\s]?password)?|db(?:[_\-\s]?password)?)(?:["']?\s*(?:ist|lautet|is|:|=)\s*|(?:\s+f(?:\u00fcr|uer)\s+den\s+account\s+lautet\s+)))(["'])([^"'`\r\n]{4,256})\2/giu,
    passwordContextBareExtra:
      /((?:^|[{\s,;])["']?(?:passcode|pin|login(?:[_\-\s]?password)?|db(?:[_\-\s]?password)?)(?:["']?\s*(?:ist|lautet|is|:|=)\s*|(?:\s+f(?:\u00fcr|uer)\s+den\s+account\s+lautet\s+)))([^\s,;}{]{4,256})/giu,
    passwordPhraseContextExtra:
      /(\b(?:temporary[ \t]+support[ \t]+password|support[ \t]+password|temporary[ \t]+password|account[ \t]+password|password)[ \t]+(?:is|was|equals|lautet|ist)[ \t]+)([^\s,;}{]{4,256}?)(?:\.)?(?=\s|$)/giu,

    secretContextQuotedExtra:
      /((?:^|[{\s,;])["']?(?:client(?:[_\-\s]?(?:secret|id))|signing(?:[_\-\s]?key)|consumer(?:[_\-\s]?(?:key|secret))|webhook(?:[_\-\s]?secret)|slack_token|jwt)["']?\s*(?:ist|lautet|is|:|=)\s*)(["'])([^"'`\r\n]{6,512})\2/giu,
    secretContextBareExtra:
      /((?:^|[{\s,;])["']?(?:client(?:[_\-\s]?(?:secret|id))|signing(?:[_\-\s]?key)|consumer(?:[_\-\s]?(?:key|secret))|webhook(?:[_\-\s]?secret)|slack_token|jwt)["']?\s*(?:ist|lautet|is|:|=)\s*)([A-Za-z0-9_./~+=:@\-]{8,512})(?=$|[\s,;}{])/giu,
    authorizationBearerExtra:
      /(\b(?:authorization|auth)\b\s*(?::|=)\s*bearer\s+)([A-Za-z0-9._~+\/=-]{8,2048})/giu,

    slackTokenExtra:
      /\bxox(?:c|e)-[A-Za-z0-9-]{10,}\b/g,

    ipContextExtra:
      /\b(?:ip(?:-adresse|v4|v6)?|remote[_\s]?addr|client[_\s]?ip|source[_\s]?ip)\b[^A-Fa-f0-9]{0,25}(((?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))|(?:(?:[A-F0-9]{1,4}:){2,7}[A-F0-9]{1,4}|::1))\b/gi,

    healthContextExtra:
      /\b(?:diagnosis|diagnosed\s+with|condition)\s+([\p{L}\p{M}0-9 \-/,()]{3,100}?)(?=\s+(?:diagnostiziert|diagnosed)\b|[.,;!?]|$)/giu,
    healthDiagnosisLineExtra:
      /\b(?:diagnosis|befund|finding)\b\s*[:=]\s*([\p{L}\p{M}0-9 \-/,()]{3,100})(?=[.,;!?]|$)/giu,
    healthDoctorFoundExtra:
      /\b(?:arztbrief|physician\s+noted|doctor\s+reported)\s+([\p{L}\p{M}0-9 \-/,()]{3,100}?)(?=\s+fest\b|[.,;!?]|$)/giu,
    healthSuffersFromExtra:
      /\b(?:patient\s+suffers\s+from|suffers\s+from)\s+([\p{L}\p{M}0-9 \-/,()]{3,100})(?=[.,;!?]|$)/giu,

    privateKeyBlockExtra:
      /-----BEGIN(?: RSA| EC| OPENSSH| PGP| ENCRYPTED)? PRIVATE KEY(?: BLOCK)?-----[\s\S]*?-----END(?: RSA| EC| OPENSSH| PGP| ENCRYPTED)? PRIVATE KEY(?: BLOCK)?-----/g,

    // Env-var-style secrets: `FOO_BAR_API_KEY=value`, `LLM_AZURE_API_KEY=…`,
    // `MY_TOKEN: …`. The existing `secretContext*` patterns assume the label
    // word starts at a whitespace/punct boundary, so they miss compound names
    // like `LLM_AZURE_API_KEY` (the leading `LLM_AZURE_` blocks the anchor).
    // This pattern allows arbitrary `[A-Z][A-Z0-9_]*_` prefix.
    // Value char class is broadened to include common password specials so
    // `PASSWORD: Secret123!` captures the trailing `!`. Anchored on whitespace
    // or EOL afterwards.
    envVarSecret:
      /\b[A-Z][A-Z0-9_]{0,80}_(?:KEY|TOKEN|SECRET|PASSWORD|PWD|PASSWD|CREDENTIAL|CREDENTIALS|SALT|AUTH|API_?KEY|ACCESS_?KEY|PRIVATE_?KEY)\b\s*[:=]\s*["']?([^\s'"`]{8,512})["']?(?=$|[\s,;])/gm,
    envVarSecretLower:
      /\b[a-z][a-z0-9_]{0,80}_(?:key|token|secret|password|pwd|passwd|credential|credentials|salt|auth|api_?key|access_?key|private_?key)\b\s*[:=]\s*["']?([^\s'"`]{8,512})["']?(?=$|[\s,;])/gm,

    // Unconditional EU VAT-ID: 2-letter country code + 8-12 digits. Validates
    // length per country in a follow-up step.
    vatIdUnconditional:
      /(?<![A-Z0-9])(AT[U]?\d{8,9}|BE\d{10}|BG\d{9,10}|CY\d{8}[A-Z]|CZ\d{8,10}|DE\d{9}|DK\d{2}\s?\d{2}\s?\d{2}\s?\d{2}|EE\d{9}|EL\d{9}|ES[A-Z0-9]\d{7}[A-Z0-9]|FI\d{8}|FR[A-Z0-9]{2}\d{9}|GB\d{9,12}|HR\d{11}|HU\d{8}|IE\d[A-Z0-9]\d{5}[A-Z]{1,2}|IT\d{11}|LT\d{9,12}|LU\d{8}|LV\d{11}|MT\d{8}|NL\d{9}B\d{2}|PL\d{10}|PT\d{9}|RO\d{2,10}|SE\d{12}|SI\d{8}|SK\d{10}|XI\d{9,12}|EU\d{9})(?![A-Z0-9])/g,

    // Unconditional BIC (SWIFT) code: 8 or 11 alphanumeric. Validated by
    // isLikelyBic to avoid runaway captures.
    bicUnconditional:
      /(?<![A-Z0-9])[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}(?:[A-Z0-9]{3})?(?![A-Z0-9])/g,

    // German Steuernummer (10–13 digits with optional `/`): e.g. "12/345/67890".
    // Tolerates filler like "der Kanzlei lautet" between label and value.
    steuerNummerContext:
      /\b(?:steuer[-\s]?nr\.?|steuernummer|tax\s*number)\b(?:\s+(?:der|die|des|den|von|im|in)\s+\p{L}+){0,3}(?:\s+(?:ist|lautet|is))?\s*[:\-]?\s*((?:\d{2,5}\/){1,2}\d{3,5})\b/giu,

    // Label on its own line, value on next non-empty line: matches "USt.\nDE…"
    multilineVatLabel:
      /(?:^|\n)[ \t]*(?:ust(?:[-\s.]*id(?:[-\s.]*nr\.?|entifikationsnummer|nr\.?)?)?|umsatzsteuer[-\s]?id(?:entifikationsnummer)?|vat[-\s]?(?:id|nr\.?|number)|tax[-\s]?(?:id|number))[^\n]*\n[ \t]*([A-Z]{2}[A-Z0-9]{6,14})\b/gi,
    multilineTaxNumberLabel:
      /(?:^|\n)[ \t]*(?:steuer[-\s]?nr\.?|steuernummer|tax\s*number)[^\n]*\n[ \t]*((?:\d{2,3}\/?){2}\d{3,5})\b/gi,
    multilineBicLabel:
      /(?:^|\n)[ \t]*(?:bic|swift(?:[-\s]?code)?)\s*[:\-]?[^\n]*\n[ \t]*([A-Z]{4}[A-Z]{2}[A-Z0-9]{2}(?:[A-Z0-9]{3})?)\b/gi,
    multilineIbanLabel:
      /(?:^|\n)[ \t]*(?:iban)[^\n]*\n[ \t]*([A-Z]{2}\d{2}(?:[ \t]?[A-Z0-9]){10,30})\b/gi,
    multilinePhoneLabel:
      /(?:^|\n)[ \t]*(?:tel(?:efon)?(?:nummer|nr\.?)?|phone(?:\s*number)?|mobil(?:telefon|nummer)?|mobile(?:\s*number)?|handy|fax|durchwahl|rufnummer)\s*[:\-]?[^\n]*\n[ \t]*(\+?[0-9][0-9\s\-./()]{6,}[0-9])\b/gi,
    multilineEmailLabel:
      /(?:^|\n)[ \t]*(?:e[-]?mail|mail|email[-]?adresse)\s*[:\-]?[^\n]*\n[ \t]*([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})\b/gi,
    multilineCustomerLabel:
      /(?:^|\n)[ \t]*(?:kunden[-\s]?(?:nr\.?|nummer|id)|kunde|customer\s*(?:id|number|nr\.?)|account\s*(?:id|number|nr\.?))\s*[:\-]?[^\n]*\n[ \t]*([A-Z0-9][A-Z0-9\-\/]{3,31})\b/gi,
    multilineDateLabel:
      /(?:^|\n)[ \t]*(?:datum|date|leistungsdatum|rechnungsdatum|invoice\s*date|valuta|stand)\s*[:\-]?[^\n]*\n[ \t]*((?:[0-3]?\d[.\-/][01]?\d[.\-/](?:19|20)\d{2})|(?:(?:19|20)\d{2}[.\-/][01]?\d[.\-/][0-3]?\d))\b/gi,

    // Inline label+value where the label is a compound German word ending in
    // "datum"/"date" (e.g. "Leistungsdatum: 10.04.2026", "Rechnungsdatum: …").
    compoundDateLabelInline:
      /\b[a-zäöüß]*(?:datum|date)\s*[:\-]\s*((?:[0-3]?\d[.\-/][01]?\d[.\-/](?:19|20)\d{2})|(?:(?:19|20)\d{2}[.\-/][01]?\d[.\-/][0-3]?\d))\b/gi,

    // ─── Branchen-spezifische IDs: Kanzleien & Versicherungen ─────────────
    // German court case numbers (Aktenzeichen). Anchored on the
    // ``digits/year`` suffix — that's the most reliable signal.
    //   civil:        "5 C 123/20", "23 Ls 401 Js 12345/20"
    //   constitutional: "1 BvR 234/19", "2 BvL 1/22"
    //   federal:      "XII ZB 123/20", "VI ZR 1/23"
    aktenzeichenDE:
      /\b(?:[IVX]+|\d{1,3})\s+[A-Z][A-Za-z]{0,4}(?:\s+\d{1,5}\s+[A-Z][A-Za-z]{0,4})?\s+\d{1,5}\/\d{2,4}\b/g,
    aktenzeichenLabeled:
      /\b(?:Az(?:\.|\s*:)|Aktenzeichen|Gesch(?:äfts|aefts)\.?\s*[-]?Nr\.?|case\s*(?:no\.?|number))\s*[:=]?\s*([A-Z0-9][A-Za-z0-9 ./\-]{4,40}?)(?=$|[.,;\s]|\n)/gi,

    // German vehicle registration plates (Kfz-Kennzeichen).
    //   "M-AB 1234", "B AB 1234", "STA-XY 12E", "BÜR-AB 100H"
    kfzDE:
      /\b([A-ZÄÖÜ]{1,3}[-\s][A-ZÄÖÜ]{1,2}\s*\d{1,4}[EH]?)\b/g,

    // ISO 3779 Vehicle Identification Number (Fahrgestellnummer).
    // 17 alphanumeric chars, no I / O / Q. Tight enough to run without
    // context.
    vin:
      /\b([A-HJ-NPR-Z0-9]{17})\b/g,

    // ICD-10 / ICD-10-GM diagnosis codes.
    icd10Labeled:
      /\b(?:ICD(?:-10(?:-GM)?)?|Diagnose(?:\s*[-]?\s*Code)?|DX|Diagnosis)\s*[:=]?\s*([A-Z]\d{2}(?:\.\d{1,2})?[A-Z]?)\b/gi,
    // Standalone: requires the dotted subcategory so we don't trip on
    // "F1" (Formula 1) or "M5" (BMW M5).
    icd10Standalone:
      /\b([A-T]\d{2}\.\d{1,2}[A-Z]?)\b/g,

    // German commercial / civic registers.
    handelsregister:
      /\b((?:HR[ABG]|VR)\s*\d{1,7}(?:\s*[A-Z]{1,3})?)\b/gi,

    // German Rentenversicherungs-Nummer (12 chars, BB DDMMYY A NNN).
    rvnrDE:
      /\b(\d{2}\s?\d{2}\s?\d{2}\s?\d{2}\s?[A-Z]\s?\d{3})\b/g,
    rvnrLabeled:
      /\b(?:RVNR|RV[-\s]?Nr\.?|Renten(?:versicherungs)?[-\s]?nummer|Sozial(?:versicherungs)?[-\s]?nummer)\s*[:=]?\s*([A-Z0-9 ]{10,20})\b/gi,

    // Insurance claim numbers ("Schadennummer: 2024/SCH/847291").
    schadennummer:
      /\b(?:schaden(?:s)?[-\s]?(?:nr\.?|nummer)|claim\s*(?:no\.?|number))\s*[:#\-]?\s*([A-Z0-9][A-Z0-9\/\-]{4,30})\b/gi,

    // Hospital admission numbers ("Aufnahme-Nr. KSW-22-019-4471").
    aufnahmeNr:
      /\b(?:aufnahme[-\s]?(?:nr\.?|nummer)|fall[-\s]?(?:nr\.?|nummer)|patienten[-\s]?(?:nr\.?|nummer|id)|admission\s*(?:no\.?|number)|case\s*(?:no\.?|number|id))\s*[:#\-]?\s*([A-Z0-9][A-Z0-9\/\-\.]{4,30})\b/gi,

    // Police record numbers ("Tagebuch-Nr. PI-22-04/2024-1187").
    tagebuchNr:
      /\b(?:tagebuch[-\s]?(?:nr\.?|nummer)|tb[-\s]?nr\.?|vorgangs[-\s]?(?:nr\.?|nummer)|police\s*(?:report|record)\s*(?:no\.?|number))\s*[:#\-]?\s*([A-Z0-9][A-Z0-9\/\-\.]{4,30})\b/gi
  };

  // Gazetteer of common given names (DE + US, both historical and modern,
  // both genders). Lowercased for O(1) lookup. Keep small (~600 entries) so the
  // bundle stays compact. Source: aggregated common-name lists; not exhaustive
  // — the surname-suffix rule and existing context patterns catch the rest.
  const givenNamesGazetteer = new Set(
    (
      // German given names
      "michael andreas thomas christian peter klaus wolfgang werner hans heinz " +
      "dieter manfred gerhard horst walter hermann helmut heinrich karl josef " +
      "joseph friedrich franz wilhelm martin matthias mathias stefan stephan " +
      "markus marcus jürgen juergen ralf frank holger olaf uwe sebastian bernd " +
      "robert reinhard reinhold norbert bernhard ulrich rolf rudolf günter " +
      "günther guenter guenther kurt erich willy otto bruno wilfried siegfried " +
      "gunnar lars jens lutz achim joachim alfred ernst albrecht alexander " +
      "maximilian paul leon lukas louis luis felix jonas noah elias ben finn " +
      "henry liam anton theo tim tom moritz julian niklas simon jakob erik " +
      "emil oskar mats mika hannes linus levi mateo matteo mio vincent fabian " +
      "florian philipp tobias marvin yannick dominik dominic steffen christoph " +
      "leonard leonhard malte sven nico niko clemens valentin maurice till " +
      "justus arne quentin nils per anna maria sophie sofia hannah lina mila " +
      "emilia marie lea lena lisa laura julia lara katharina klara clara " +
      "charlotte greta frieda ida pia nora lilly lilli mira leonie hanna " +
      "mathilda matilda johanna helena luisa luise antonia alina amelie elisa " +
      "elena lia emma sandra petra susanne barbara birgit andrea daniela " +
      "nicole tanja tina marion manuela anke silke kerstin stefanie steffi " +
      "christine monika beate bettina claudia cornelia edith elke erika eva " +
      "heidi inge iris jutta katja katrin marlies martina rita sigrid silvia " +
      "sylvia sonja ulrike waltraud ute gertrud hildegard helga ursula " +
      "brigitte ingrid christa renate karin gisela heike doris gabriele " +
      "larissa larisa annett annette annika janine janin jasmin jenny mandy " +
      "melanie miriam nadja nadine nina rebecca rebekka simone sina svenja " +
      "vanessa verena yvonne " +
      // US/English given names
      "james john william richard charles matthew anthony donald mark steven " +
      "kenneth joshua kevin brian george edward ronald timothy jason jeffrey " +
      "ryan jacob gary nicholas eric jonathan larry justin scott brandon " +
      "benjamin gregory samuel raymond patrick jack dennis jerry tyler aaron " +
      "douglas adam nathan zachary kyle harold harry jeremy keith roger gerald " +
      "ethan arthur sean lawrence austin jesse bryan billy bruce willie jordan " +
      "dylan ralph gabriel roy juan wayne eugene logan randy russell vincent " +
      "philip bobby johnny bradley curtis mary patricia jennifer linda " +
      "elizabeth jessica sarah karen nancy betty margaret ashley kimberly " +
      "emily donna michelle carol amanda melissa deborah stephanie rebecca " +
      "sharon cynthia kathleen amy shirley angela brenda pamela samantha " +
      "katherine debra virginia rachel carolyn janet heather diane ruth " +
      "olivia joyce victoria kelly christina lauren joan evelyn judith megan " +
      "cheryl mildred jacqueline martha teresa gloria kathryn ann isabella " +
      "madison grace amber alice jean denise danielle marilyn beverly " +
      "brittany theresa rose lori tiffany kayla ella lillian"
    ).split(" ")
  );

  // German noble particles / particles in compound surnames. Allowed between
  // given name and surname.
  const surnameParticles = new Set([
    "von", "vom", "van", "de", "der", "den", "du", "la", "le", "zu", "zur",
    "am", "im", "auf", "ten", "ter", "y", "do", "da"
  ]);

  // High-precision surname suffixes (German + Scandinavian/English -son). A
  // word ending with one of these is treated as a likely surname even when the
  // given name is not in the gazetteer.
  const surnameSuffixRegex =
    /(?:mann|m[uü]ller|mueller|me[yi]er|ma[yi]er|bauer|hofer|huber|sohn|kowski|kowsky|son|sen|sson)$/i;

  function normalizeNameKey(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[ä]/g, "a")  // ä → a so users typing "juergen" or "jürgen" both hit
      .replace(/[ö]/g, "o")
      .replace(/[ü]/g, "u")
      .replace(/[ß]/g, "ss");
  }

  const givenNamesNormalized = new Set();
  for (const n of givenNamesGazetteer) givenNamesNormalized.add(normalizeNameKey(n));

  function isKnownGivenName(word) {
    if (!word) return false;
    if (givenNamesGazetteer.has(String(word).toLowerCase())) return true;
    return givenNamesNormalized.has(normalizeNameKey(word));
  }

  function hasSurnameSuffix(word) {
    return surnameSuffixRegex.test(String(word || ""));
  }

  const personStopwords = new Set([
    // countries and regions (DE/EN): "United States", "Vereinigte Staaten"
    "United", "States", "Kingdom", "America", "Amerika", "Vereinigte", "Staaten", "Königreich",
    "Germany", "Deutschland", "Austria", "Österreich", "Switzerland", "Schweiz", "France", "Frankreich",
    "Italy", "Italien", "Spain", "Spanien", "Netherlands", "Niederlande", "Belgium", "Belgien",
    "Luxembourg", "Luxemburg", "Poland", "Polen", "Ireland", "Irland", "Denmark", "Dänemark",
    "Sweden", "Schweden", "Norway", "Norwegen", "Finland", "Finnland", "Czech", "Czechia", "Tschechien",
    "Hungary", "Ungarn", "Greece", "Griechenland", "Turkey", "Türkei", "Canada", "Kanada",
    "Australia", "Australien", "Mexico", "Mexiko", "Brazil", "Brasilien", "India", "Indien",
    "Japan", "China", "Singapore", "Singapur", "Emirates", "Emirate", "Republic", "Republik",
    "Europe", "Europa", "European", "Union", "Slovakia", "Slowakei", "Slovenia", "Slowenien",
    "Croatia", "Kroatien", "Romania", "Rumänien", "Bulgaria", "Bulgarien", "Liechtenstein",
    // products and plans on invoices: "ChatGPT Plus Subscription"
    "Subscription", "Abonnement", "Abo", "Plus", "Premium", "Pro", "Lizenz", "License", "Licence",
    "Service", "Services", "Paket", "Package", "Plan", "Enterprise", "Business", "Edition", "Tarif",
    "Mitgliedschaft", "Membership", "Renewal", "Verlängerung", "Upgrade",
    "Mein", "Meine", "Name", "Kunde", "Kundin", "Kontaktperson",
    "Anschrift", "Adresse", "Telefon", "Kontonummer", "IBAN",
    "GmbH", "AG", "KG", "UG", "OHG", "SE", "Inc", "Ltd", "LLC",
    "Bank", "Rechnung", "Geschaeftsfuehrer", "Geschäftsführer",
    "Guten", "Tag", "Hallo", "Liebe", "Lieber", "Morgen", "Abend",
    "Kontakt", "Ansprechpartner", "Empfaenger", "Absender",
    "Contact", "Attention", "Attn", "Person",
    "Corp", "Corporation", "Geschaeftsfuehrerin",
    "Dear", "Hello", "Hi"
  ]);

  const corporateSuffixRegex = /\b(?:gmbh|ag|kg|ug|ohg|se|inc|ltd|llc|gbr|eg|e\.?\s*v\.?|corp(?:oration)?|s\.?a\.?|s\.?r\.?l\.?|b\.?v\.?|n\.?v\.?|pty(?:\s*ltd)?)\b/i;
  const legalFormRegex = /\b(?:gmbh(?:\s*&\s*co\.\s*kg)?|ag|kg|ug(?:\s*\(haftungsbeschraenkt\))?|ohg|gbr|se|e\.?\s*k(?:fm|fr)?\.?|eg|e\.?\s*v\.?|inc\.?|ltd\.?|llc|corp(?:oration)?|s\.?a\.?|s\.?r\.?l\.?|b\.?v\.?|n\.?v\.?|pty\.?\s*ltd\.?)\b/i;

  function token(type) {
    state.counter[type] += 1;
    return `[[${type}_${String(state.counter[type]).padStart(3, "0")}]]`;
  }

  function resetMap() {
    state.map = {};
    state.reverse = {};
  }

  function trimHistory() {
    const limit = state.config.historyLimit;
    if (limit <= 0) {
      state.history = {};
      state.historyOrder = [];
      return;
    }

    while (state.historyOrder.length > limit) {
      const oldest = state.historyOrder.shift();
      delete state.history[oldest];
    }
  }

  function configure(options = {}) {
    if (typeof options.historyLimit === "number" && Number.isFinite(options.historyLimit)) {
      state.config.historyLimit = Math.max(0, Math.floor(options.historyLimit));
      trimHistory();
    }
  }

  function store(type, value) {
    const normalizedValue = String(value ?? "");
    const reverseKey = `${type}::${normalizedValue}`;
    if (state.reverse[reverseKey]) return state.reverse[reverseKey];

    const t = token(type);
    state.map[t] = normalizedValue;
    state.reverse[reverseKey] = t;

    if (state.config.historyLimit > 0) {
      state.history[t] = normalizedValue;
      state.historyOrder.push(t);
      trimHistory();
    }

    return t;
  }

  // Words that may appear inside a stored PERSON token but are not name parts
  // and must not be spread as aliases. Lowercased for membership checks.
  const aliasSkipWords = new Set([
    "und", "and", "or", "oder", "&", "the", "von", "vom", "van", "de", "der",
    "den", "du", "la", "le", "zu", "zur", "am", "im", "auf", "ten", "ter",
    "do", "da", "y"
  ]);

  function getStoredPersonAliases() {
    const aliases = [];

    for (const [tokenValue, original] of Object.entries(state.map)) {
      if (!/^\[\[PERSON_\d{3,}\]\]$/.test(tokenValue)) continue;

      const parts = normalizeName(original).split(/\s+/).filter(Boolean);
      if (parts.length < 2) continue;

      for (const part of parts) {
        if (part.length < 3) continue;
        if (personStopwords.has(part)) continue;
        if (aliasSkipWords.has(part.toLowerCase())) continue;
        // Skip purely lowercase tokens (conjunctions, articles).
        if (!/[\p{Lu}]/u.test(part)) continue;
        aliases.push({ alias: part, tokenValue });
      }
    }

    aliases.sort((a, b) => b.alias.length - a.alias.length);
    return aliases;
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function maskStoredPersonAliases(text) {
    let out = String(text ?? "");

    for (const { alias, tokenValue } of getStoredPersonAliases()) {
      const rx = new RegExp(`(?<![\\p{L}\\p{M}'-])${escapeRegExp(alias)}(?![\\p{L}\\p{M}'-])`, "gu");
      out = out.replace(rx, tokenValue);
    }

    return out;
  }

  function hasTokens(text) {
    const input = String(text ?? "");
    TOKEN_REGEX.lastIndex = 0;
    return TOKEN_REGEX.test(input);
  }

  function digitsOnly(s) {
    return String(s || "").replace(/\D+/g, "");
  }

  function normalizeIban(value) {
    return String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  function isLikelyIban(value) {
    const iban = normalizeIban(value);
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return false;

    const rearranged = `${iban.slice(4)}${iban.slice(0, 4)}`;
    let remainder = 0;

    for (const ch of rearranged) {
      const expanded = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
      for (const digit of expanded) {
        remainder = (remainder * 10 + Number(digit)) % 97;
      }
    }

    return remainder === 1;
  }

  // ISO 3166-1 alpha-2 codes accepted as BIC country positions.
  const ISO_COUNTRY_CODES = new Set(
    ("AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH " +
     "BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL " +
     "CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET " +
     "FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU " +
     "GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE " +
     "KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC " +
     "MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC " +
     "NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT " +
     "PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR " +
     "SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA " +
     "UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW").split(" ")
  );

  // Common English/German dictionary words that match the BIC pattern but
  // are clearly not BICs in unlabeled prose.
  const bicWordBlacklist = new Set([
    "DATABASE", "PASSWORD", "RESOURCE", "INSTANCE", "INTERNAL", "EXTERNAL",
    "STANDARD", "CONTRACT", "CONTINUE", "CONSTANT", "MATERIAL", "PERSONAL",
    "PERSONNEL", "ABSOLUTE", "ANALYZER", "ARGUMENT", "AUDITING", "CALENDAR",
    "CAMPAIGN", "CATEGORY", "CHILDREN", "COMPILED", "COMPLETE", "COMPOSED",
    "COMPUTED", "COMPUTER", "COMPILER", "DELIVERY", "DIRECTOR", "DOCUMENT",
    "ETERNITY", "EUROPEAN", "EXERCISE", "FAVORITE", "FINANCIAL", "FREQUENT",
    "GUIDANCE", "HARDWARE", "INDUSTRY", "LANGUAGE", "LITERATE", "MAGAZINE",
    "MARKETING", "MOUNTAIN", "ORIGINAL", "PHYSICAL", "PLATFORM", "POSITION",
    "PRINCIPAL", "PROPERTY", "PROVIDER", "REGISTRY", "REGULATOR", "REMINDER",
    "REMOVING", "REPORTER", "REQUESTS", "RESEARCH", "RESPONSE", "REVERSED",
    "SCHEDULE", "SECURITY", "SOLUTION", "SOMEBODY", "SOMETHING", "SOMEWHERE",
    "STRENGTH", "STRUCTURE", "TERMINAL", "TRAINING", "VARIANCE",
    "DATEINAME", "EINSTELLUNG", "FUNKTION", "INTERNET", "PROJEKT", "RECHNUNG",
    "SICHTBAR", "STANDARD", "TASTATUR", "VERWALTEN", "WIRTSCHAFT"
  ]);

  function isLikelyBic(value) {
    // Lenient: used when a label like "BIC:" or a labeled block has already
    // told us the value is a BIC. We only check shape + country + blacklist.
    const bic = String(value || "").trim().toUpperCase();
    if (!/^[A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?$/.test(bic)) return false;
    const country = bic.slice(4, 6);
    if (!ISO_COUNTRY_CODES.has(country)) return false;
    if (bicWordBlacklist.has(bic)) return false;
    return true;
  }

  function isLikelyUnlabeledBic(value) {
    // Strict: for the unconditional BIC pattern in free prose. We additionally
    // require a digit OR an XX/XXX default-branch suffix, otherwise English/
    // German words like DATABASE, PASSWORD, RESOURCE pass the basic shape.
    if (!isLikelyBic(value)) return false;
    const bic = String(value).trim().toUpperCase();
    if (/\d/.test(bic)) return true;
    if (/XX(?:X)?$/.test(bic)) return true;
    return false;
  }

  function luhnValid(number) {
    const digits = digitsOnly(number);
    if (digits.length < 13 || digits.length > 19) return false;

    let sum = 0;
    let alt = false;
    for (let i = digits.length - 1; i >= 0; i -= 1) {
      let n = Number(digits[i]);
      if (alt) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
      alt = !alt;
    }

    return sum % 10 === 0;
  }

  function isLikelyPhone(value) {
    const raw = String(value || "").trim();
    const digits = digitsOnly(raw);
    const compact = raw.replace(/\s+/g, "");

    if (digits.length < 7 || digits.length > 15) return false;
    if (/^(\d)\1+$/.test(digits)) return false;
    // Datumsangaben (01.09.2019), SSN-Form (000-12-3456), 000-Präfix sind keine Telefonnummern.
    if (/^[0-3]?\d[.\/][01]?\d[.\/](?:19|20)?\d{2}$/.test(raw)) return false;
    if (/^\d{3}-\d{2}-\d{4}$/.test(raw)) return false;
    if (/^000/.test(digits)) return false;

    if (digits.length >= 13 && luhnValid(raw)) return false;
    if (/^\+/.test(compact)) return true;
    if (/^00\d{2,}/.test(compact)) return true;
    if (!/^0/.test(compact)) return false;

    return true;
  }

  function isLikelyAccountValue(value) {
    const v = String(value || "").trim();
    if (v.length < 4 || v.length > 32) return false;
    // Reject obvious label words that often follow a stacked "Label:\nLabel:\n…" layout.
    if (/^(?:datum|date|email|telefon|phone|fax|name|kunde|vom|am|stand|seite|page|ust|bic|iban|sicherheits|bezahlcode|beleg|projekt|menge|position|bezeichnung)$/i.test(v)) return false;
    // Account/customer IDs in invoices contain digits.
    if (!/\d/.test(v)) return false;
    return true;
  }

  function isLikelyId(value) {
    const v = String(value || "").trim();
    if (v.length < 6 || v.length > 32) return false;
    const digits = digitsOnly(v).length;
    return digits >= 4 || /^[A-Z][A-Z0-9\- ]{5,}$/i.test(v);
  }

  // ─── Branchen-spezifische Validators ──────────────────────────────────────

  function isLikelyVin(value) {
    const v = String(value || "").trim().toUpperCase();
    if (v.length !== 17) return false;
    if (/[IOQ]/.test(v)) return false;
    return /^[A-HJ-NPR-Z0-9]{17}$/.test(v);
  }

  // Common Kfz area codes (~700 nationally). We accept any 1-3 letter prefix
  // that follows the structural shape; the gazetteer just gives confidence.
  const kfzKnownAreas = new Set((
    "B F K L M N S Z " +
    "AC AN AÖ AB AS AW BA BC BI BL BN BO BS BT BZ CB CE CO CW DA DD DE DH DN " +
    "DO DU DW DZ EA EB ED EE EF EH EI EL EM EN ER ES EU FB FD FF FG FN FO FR " +
    "FS FT FÜ GA GE GG GI GL GM GP GR GS GT GZ HA HB HD HE HF HG HH HI HK HL " +
    "HM HN HO HP HR HS HU HX HY IK IL IN IZ JL KA KB KC KE KF KG KH KI KL KM " +
    "KN KO KR KS KT KU KW KY LA LB LD LG LI LM LP LR LU MA MB MD ME MG MH MI " +
    "MK ML MM MN MO MR MS MÜ MW MY MZ NB ND NE NF NH NI NK NM NR NU OA OB OD " +
    "OE OF OG OH OL OS OZ PA PB PE PF PI PL PM PR PS RA RD RE RG RH RO RS RT " +
    "RV RW SB SC SE SG SH SI SK SL SM SN SO SP SR ST SU SW SZ TF TO TR TS TÜ " +
    "UE UH UL UM UN VB VK VS WA WB WE WF WI WL WM WN WO WR WS WT WW WZ YB ZE " +
    "ZI ZR ZW"
  ).split(/\s+/).filter(Boolean));

  function isLikelyKfz(value) {
    const v = String(value || "").trim().toUpperCase().replace(/–/g, "-");
    const m = /^([A-ZÄÖÜ]{1,3})[-\s]+([A-ZÄÖÜ]{1,2})\s*(\d{1,4})([EH]?)$/.exec(v);
    if (!m) return false;
    const area = m[1];
    if (kfzKnownAreas.has(area)) return true;
    return /^[A-ZÄÖÜ]{1,3}-/.test(v);
  }

  // ICD-10 chapter starting letters (WHO + DIMDI/BfArM).
  const icd10Chapters = new Set("ABCDEFGHIJKLMNOPQRSTUVWXY".split(""));

  function isLikelyIcd10(value) {
    const v = String(value || "").trim().toUpperCase();
    if (!v || !icd10Chapters.has(v[0])) return false;
    return /^[A-Z]\d{2}(?:\.\d{1,2})?[A-Z]?$/.test(v);
  }

  function isLikelyAktenzeichen(value) {
    const v = String(value || "").trim();
    if (!v.includes("/") || v.length > 60) return false;
    return /\d{1,5}\/\d{2,4}\s*$/.test(v);
  }

  function isLikelyHrb(value) {
    const v = String(value || "").trim().toUpperCase();
    return /^(?:HR[ABG]|VR)\s*\d{1,7}(?:\s*[A-Z]{1,3})?$/.test(v);
  }

  // German Rentenversicherungs-Nummer: 12 chars, BB DDMMYY A NNN.
  function isLikelyRvnr(value) {
    const v = String(value || "").replace(/\s+/g, "").toUpperCase();
    if (v.length !== 12) return false;
    if (!/^\d{8}[A-Z]\d{3}$/.test(v)) return false;
    const day = parseInt(v.slice(2, 4), 10);
    const month = parseInt(v.slice(4, 6), 10);
    return day >= 1 && day <= 31 && month >= 1 && month <= 12;
  }

  function isLikelyPasswordValue(value) {
    const v = String(value || "").trim();
    if (!v || hasTokens(v)) return false;
    if (v.length < 4 || v.length > 256) return false;
    if (/^[*xX.\-]{4,}$/.test(v)) return false;
    if (/^(?:kein|keine|keinen|nicht|nichts|leer|empty|none|null|not|nothing|required|erforderlich|optional|falsch|richtig|gesetzt|vergessen|geändert|geaendert|abgelaufen|expired|changed|missing|unknown|unbekannt|gleich|same|identisch|korrekt|correct|wrong|invalid|ungültig|ungueltig|sicher|unsicher|stark|schwach|strong|weak|zu|too|ein|eine|einen|der|die|das|the|a|an)[.,;:!?]*$/i.test(v)) return false;
    return true;
  }

  function isLikelySecretValue(value) {
    const v = String(value || "").trim();

    if (!v || hasTokens(v)) return false;
    if (v.length < 8 || v.length > 4096) return false;
    if (/^(?:true|false|null|undefined|enabled|disabled|yes|no|test|demo|sample)$/i.test(v)) return false;
    if (/^[*xX.\-]{4,}$/.test(v)) return false;
    if (!/[A-Za-z0-9]/.test(v)) return false;

    const classes =
      (/[a-z]/.test(v) ? 1 : 0) +
      (/[A-Z]/.test(v) ? 1 : 0) +
      (/\d/.test(v) ? 1 : 0) +
      (/[_./~+=:@\-]/.test(v) ? 1 : 0);

    if (classes < 2) return false;
    if (/^[A-Za-z]+$/.test(v) && v.length < 16) return false;

    return true;
  }

  function normalizeName(value) {
    return String(value || "").trim().replace(/[.,;:!?]+$/g, "");
  }

  function isLikelyPersonName(value) {
    const name = normalizeName(value);
    if (!name || hasTokens(name)) return false;
    if (/[\r\n]/.test(name)) return false;

    const parts = name.split(/\s+/).filter(Boolean);
    if (!parts.length || parts.length > 3) return false;

    for (const part of parts) {
      if (part.length < 2 || part.length > 30) return false;
      if (!/^[\p{Lu}][\p{L}\p{M}'\-]+$/u.test(part)) return false;
      if (!/[\p{Ll}\p{M}]/u.test(part)) return false;
      if (personStopwords.has(part)) return false;
      if (nameBlockWords.has(part.toLowerCase()) && !isKnownGivenName(part)) return false;
    }

    return true;
  }

  function isLikelyPersonListLine(value) {
    const line = normalizeName(value);
    if (!line || hasTokens(line)) return false;
    if (/\d/.test(line)) return false;
    if (corporateSuffixRegex.test(line)) return false;
    if (/\b(?:iban|bic|www|http|rechnung|ust|bank)\b/i.test(line)) return false;

    const normalized = line.replace(/\s+/g, " ").trim();
    const words = normalized.split(" ").filter(Boolean);
    if (words.length < 2 || words.length > 6) return false;

    const segments = normalized.split(/\s*(?:&|und|,|\/)\s*/i).filter(Boolean);
    if (!segments.length || segments.length > 3) return false;

    return segments.every((segment) => isLikelyPersonName(segment));
  }

  function lineSuggestsPersonContext(line) {
    return /\b(?:herr|herrn|frau|hr\.?|fr\.?|mr\.?|mrs\.?|ms\.?|kunde|kundin|ansprechpartner(?:in)?|kontakt(?:person)?|bearbeiter(?:in)?|geschäftsführer|geschaeftsfuehrer|attn\.?|attention|contact\s*person|empfaenger|absender)\b/i.test(
      String(line || "")
    );
  }

  function lineSuggestsContactContext(line) {
    // Phone-shape part is anchored to international (+CC) or national-leading-0
    // prefixes so version numbers like "4.18.0.1" don't accidentally activate
    // the line-wise person-context heuristic.
    return /(?:\[\[(?:EMAIL|PHONE|IBAN|ADDRESS|ACCOUNT|ID)_\d{3,}\]\]|@|\b(?:tel(?:efon)?(?:nummer|nr\.?)?|phone(?:\s*number)?|mobil(?:telefon|nummer)?|mobile(?:\s*number)?|cell(?:phone)?|handy|fax|iban|bic|email|e-?mail)\b|(?:\+\d{1,3}|\b0\d{2,})[\s\-./()]?\d[\d\s\-./()]{5,})/i.test(String(line || ""));
  }

  function nearbyLinesSuggestContactContext(lines, index) {
    let checked = 0;

    for (let i = index - 1; i >= 0 && checked < 3; i -= 1) {
      const line = String(lines[i] || "").trim();
      if (!line) continue;
      checked += 1;
      if (lineSuggestsContactContext(line)) return true;
    }

    checked = 0;
    for (let i = index + 1; i < lines.length && checked < 3; i += 1) {
      const line = String(lines[i] || "").trim();
      if (!line) continue;
      checked += 1;
      if (lineSuggestsContactContext(line)) return true;
    }

    return false;
  }

  function isLikelyOrganizationName(value) {
    const org = String(value || "").trim().replace(/[.,;:!?]+$/g, "");
    if (!org || hasTokens(org)) return false;
    if (!legalFormRegex.test(org)) return false;

    const clean = org.replace(legalFormRegex, "").replace(/[&.\-'\s]/g, "");
    return clean.length >= 3;
  }

  function maskWithGroupValidated(text, regex, type, validator, groupIndex = 1) {
    return String(text).replace(regex, (...args) => {
      const fullMatch = args[0];
      const groups = args.slice(1, -2);
      const target = groups[groupIndex - 1];

      if (!target || hasTokens(target)) return fullMatch;
      if (validator && !validator(target)) return fullMatch;

      return fullMatch.replace(target, store(type, target));
    });
  }

  function maskWithValidator(text, regex, type, validator) {
    return String(text).replace(regex, (m, ...rest) => {
      let candidate = m;

      if (rest.length >= 2 && typeof rest[rest.length - 1] === "string") {
        if (rest[0] && typeof rest[0] === "string" && m !== rest[0]) {
          candidate = rest[0];
        }
      }

      if (hasTokens(candidate)) return m;
      if (validator && !validator(candidate)) return m;

      if (candidate === m) return store(type, m);
      return m.replace(candidate, store(type, candidate));
    });
  }

  function maskDirectSecrets(text) {
    let out = String(text ?? "");
    out = maskWithValidator(out, patterns.privateKeyBlock, "SECRET", isLikelySecretValue);
    out = maskWithValidator(out, patterns.privateKeyBlockExtra, "SECRET", isLikelySecretValue);
    out = maskWithValidator(out, patterns.openAiProjectKey, "SECRET", isLikelySecretValue);
    out = maskWithValidator(out, patterns.openAiApiKey, "SECRET", isLikelySecretValue);
    out = maskWithValidator(out, patterns.openAiLegacyLiveKey, "SECRET", isLikelySecretValue);
    out = maskWithValidator(out, patterns.githubToken, "SECRET", isLikelySecretValue);
    out = maskWithValidator(out, patterns.slackToken, "SECRET", isLikelySecretValue);
    out = maskWithValidator(out, patterns.slackTokenExtra, "SECRET", isLikelySecretValue);
    out = maskWithValidator(out, patterns.awsAccessKeyId, "SECRET", isLikelySecretValue);
    out = maskWithValidator(out, patterns.jwt, "SECRET", isLikelySecretValue);
    out = maskWithGroupValidated(out, patterns.envVarSecret, "SECRET", isLikelySecretValue, 1);
    out = maskWithGroupValidated(out, patterns.envVarSecretLower, "SECRET", isLikelySecretValue, 1);
    return out;
  }

  function maskCredentialContexts(text) {
    let out = String(text ?? "");
    out = maskWithGroupValidated(out, patterns.passwordContextQuoted, "PASSWORD", isLikelyPasswordValue, 3);
    out = maskWithGroupValidated(out, patterns.passwordContextBare, "PASSWORD", isLikelyPasswordValue, 2);
    out = maskWithGroupValidated(out, patterns.passwordContextQuotedExtra, "PASSWORD", isLikelyPasswordValue, 3);
    out = maskWithGroupValidated(out, patterns.passwordContextBareExtra, "PASSWORD", isLikelyPasswordValue, 2);
    out = maskWithGroupValidated(out, patterns.passwordPhraseContextExtra, "PASSWORD", isLikelyPasswordValue, 2);
    out = maskWithGroupValidated(out, px.passwordCompound, "PASSWORD", isLikelyPasswordValue, 2);
    out = maskWithGroupValidated(out, patterns.secretContextQuoted, "SECRET", isLikelySecretValue, 3);
    out = maskWithGroupValidated(out, patterns.secretContextBare, "SECRET", isLikelySecretValue, 2);
    out = maskWithGroupValidated(out, patterns.secretContextQuotedExtra, "SECRET", isLikelySecretValue, 3);
    out = maskWithGroupValidated(out, patterns.secretContextBareExtra, "SECRET", isLikelySecretValue, 2);
    out = maskWithGroupValidated(out, patterns.authorizationBearer, "SECRET", isLikelySecretValue, 2);
    out = maskWithGroupValidated(out, patterns.authorizationBearerExtra, "SECRET", isLikelySecretValue, 2);
    return out;
  }

  function maskGazetteerNames(text) {
    let out = String(text ?? "");

    // First pass: conjoined couples ("Michael und Larissa Werkmann",
    // "John & Mary Smith"). Match three capitalized words bracketed by a
    // German/English conjunction, where there's at least one person signal.
    const conjoinedRe =
      /(?<![\p{L}\p{M}'\-])([\p{Lu}][\p{L}\p{M}'\-]+)[ \t]+(?:und|and|&|\/)[ \t]+([\p{Lu}][\p{L}\p{M}'\-]+)[ \t]+([\p{Lu}][\p{L}\p{M}'\-]+)(?![\p{L}\p{M}'\-])/gu;
    out = out.replace(conjoinedRe, (match, w1, w2, w3) => {
      if (hasTokens(match)) return match;
      if (corporateSuffixRegex.test(match)) return match;
      for (const w of [w1, w2, w3]) {
        if (personStopwords.has(w)) return match;
        if (!/[\p{Ll}\p{M}]/u.test(w)) return match;
        if (w.length < 2 || w.length > 30) return match;
      }
      if (!isKnownGivenName(w1) || !isKnownGivenName(w2)) return match;
      return store("PERSON", match);
    });

    // Second pass: names inside runs of capitalized words (see maskWindowedNames).
    return maskWindowedNames(out);
  }

  function maskSignatureNames(text) {
    const lines = String(text ?? "").split(/\r?\n/);
    let signatureScanBudget = 0;

    for (let i = 0; i < lines.length; i += 1) {
      const trimmed = lines[i].trim();
      if (!trimmed) continue;

      if (
        (/^mit[ \t]+freundlichen/i.test(trimmed) && /gr/i.test(trimmed)) ||
        /^(?:best|kind)\s+regards\b/i.test(trimmed) ||
        /^thanks(?:\s+and\s+regards)?\b/i.test(trimmed)
      ) {
        signatureScanBudget = 8;
        continue;
      }

      if (signatureScanBudget <= 0) continue;
      signatureScanBudget -= 1;

      if (corporateSuffixRegex.test(trimmed)) continue;
      if (!/^[\p{Lu}][\p{L}\p{M}'\-]{1,30}(?:\s+[\p{Lu}][\p{L}\p{M}'\-]{1,30}){0,2}$/u.test(trimmed)) continue;
      if (!isLikelyPersonName(trimmed)) continue;
      if (trimmed.split(/\s+/).some((w) => isNameBlockWord(w))) continue;

      lines[i] = lines[i].replace(trimmed, store("PERSON", trimmed));
      signatureScanBudget = 0;
    }

    return lines.join("\n");
  }

  function maskLinewiseBusinessText(text) {
    const lines = String(text ?? "").split(/\r?\n/);

    for (let i = 0; i < lines.length; i += 1) {
      let line = lines[i];

      line = line.replace(
        /((?:^|[^\p{L}])(?:herr|herrn|frau|hr\.?|fr\.?|mr\.?|mrs\.?|ms\.?|dr\.?|prof\.?)\s+(?:(?:Dr|Prof|Dipl\.-[A-Za-z]+|Ing|Mag|med|jur|rer\.\s?nat)\.?\s+)*)([\p{Lu}][\p{L}\p{M}'\-]{1,30}(?:\s+[\p{Lu}][\p{L}\p{M}'\-]{1,30})?)(?=$|[^\p{L}\p{M}'\-])/giu,
        (full, prefix, candidate) => {
          if (!isLikelyPersonName(candidate)) return full;
          return `${prefix}${store("PERSON", candidate)}`;
        }
      );

      if (/\b(?:datum|geburtsdatum|date|vom|am|stand|issued\s*on|gueltig\s*ab|valid\s*from|dob)\b/i.test(line)) {
        line = line.replace(
          /((?:[0-3]?\d[.\-/][01]?\d[.\-/](?:19|20)\d{2})|(?:(?:19|20)\d{2}[.\-/][01]?\d[.\-/][0-3]?\d))/g,
          (candidate) => store("DATE", candidate)
        );
      }

      line = line.replace(
        /(^|[^\d])(\d{5}[ \t]+[\p{Lu}][\p{L}\p{M}\-]+(?:[ \t]+[\p{Lu}][\p{L}\p{M}\-]+){0,3})(?=$|[^\p{L}\p{M}\-])/gu,
        (full, prefix, candidate) => `${prefix}${store("ADDRESS", candidate)}`
      );

      const trimmed = line.trim();
      if (trimmed && !hasTokens(trimmed)) {
        const prev = i > 0 ? lines[i - 1].trim() : "";
        const next = i + 1 < lines.length ? lines[i + 1].trim() : "";
        const likelyNameLine = isLikelyPersonListLine(trimmed);
        const contextSuggestsPerson =
          lineSuggestsPersonContext(prev) ||
          lineSuggestsPersonContext(trimmed) ||
          lineSuggestsContactContext(next) ||
          nearbyLinesSuggestContactContext(lines, i);

        if (likelyNameLine && contextSuggestsPerson) {
          line = line.replace(trimmed, store("PERSON", trimmed));
        }
      }

      lines[i] = line;
    }

    return lines.join("\n");
  }

  function maskOrganizationNames(text) {
    let out = String(text ?? "");

    out = out.replace(patterns.organizationWithLegalForm, (candidate) => {
      const clean = candidate.replace(/[.,;:!?]+$/g, "");
      if (!isLikelyOrganizationName(clean)) return candidate;
      return candidate.replace(clean, store("ORG", clean));
    });
    out = out.replace(patterns.organizationWithLegalFormExtra, (candidate) => {
      const clean = candidate.replace(/[.,;:!?]+$/g, "");
      if (!isLikelyOrganizationName(clean)) return candidate;
      return candidate.replace(clean, store("ORG", clean));
    });

    return out;
  }

  // ═══════════════════════ Erweiterte Erkennung (DE + EN) ═══════════════════════
  //
  // Prüfsummen für Ausweis- und Steuernummern, US/UK-Formate, Namen ohne
  // Anrede (Fenster-Suche statt gieriger Großwort-Folgen), Firmen ohne
  // Rechtsform, Gesundheitsangaben mit Personenbezug.

  // ── Prüfsummen ──────────────────────────────────────────────────────────
  // Deutsche Steuer-ID: 11 Ziffern, erste ≠ 0, in den ersten 10 Ziffern kommt
  // genau eine Ziffer 2- oder 3-mal vor, Prüfziffer nach ISO 7064 MOD 11,10.
  function isValidSteuerId(value) {
    const d = digitsOnly(value);
    if (d.length !== 11 || d[0] === "0") return false;
    const counts = {};
    for (const c of d.slice(0, 10)) counts[c] = (counts[c] || 0) + 1;
    const multi = Object.values(counts).filter((n) => n > 1);
    if (multi.length !== 1 || multi[0] > 3) return false;
    let p = 10;
    for (let i = 0; i < 10; i += 1) {
      let s = (Number(d[i]) + p) % 10;
      if (s === 0) s = 10;
      p = (s * 2) % 11;
    }
    let check = 11 - p;
    if (check === 10) check = 0;
    return check === Number(d[10]);
  }

  // Deutsche Rentenversicherungs-/SV-Nummer mit Prüfziffer.
  function isValidRvnr(value) {
    const v = String(value || "").replace(/\s+/g, "").toUpperCase();
    if (!isLikelyRvnr(v)) return false;
    const letter = String(v.charCodeAt(8) - 64).padStart(2, "0");
    const digits = (v.slice(0, 8) + letter + v.slice(9, 11)).split("").map(Number);
    const w = [2, 1, 2, 5, 7, 1, 2, 1, 2, 1, 2, 1];
    let s = 0;
    digits.forEach((d, i) => { const p = d * w[i]; s += Math.floor(p / 10) + (p % 10); });
    return s % 10 === Number(v[11]);
  }

  // Krankenversichertennummer (eGK): Buchstabe + 8 Ziffern + Prüfziffer.
  function isValidKvnr(value) {
    const v = String(value || "").replace(/\s+/g, "").toUpperCase();
    if (!/^[A-Z]\d{9}$/.test(v)) return false;
    const letter = String(v.charCodeAt(0) - 64).padStart(2, "0");
    const digits = (letter + v.slice(1, 9)).split("").map(Number);
    let s = 0;
    digits.forEach((d, i) => { const p = d * (i % 2 ? 2 : 1); s += Math.floor(p / 10) + (p % 10); });
    return s % 10 === Number(v[9]);
  }

  // Personalausweis / Reisepass (seit 2010): 9 Zeichen + Prüfziffer (7-3-1).
  function isValidDeDocumentNumber(value) {
    const v = String(value || "").replace(/\s+/g, "").toUpperCase();
    if (!/^[CFGHJKLMNPRTVWXYZ][CFGHJKLMNPRTVWXYZ0-9]{8}\d$/.test(v)) return false;
    if (!/\d/.test(v.slice(0, 9))) return false;
    const val = (c) => (/\d/.test(c) ? Number(c) : c.charCodeAt(0) - 55);
    const w = [7, 3, 1];
    let t = 0;
    for (let i = 0; i < 9; i += 1) t += val(v[i]) * w[i % 3];
    return t % 10 === Number(v[9]);
  }

  // NHS-Nummer (UK): 10 Ziffern, Prüfziffer mod 11.
  function isValidNhs(value) {
    const d = digitsOnly(value);
    if (d.length !== 10 || /^(\d)\1+$/.test(d)) return false;
    let s = 0;
    for (let i = 0; i < 9; i += 1) s += Number(d[i]) * (10 - i);
    let check = 11 - (s % 11);
    if (check === 11) check = 0;
    return check !== 10 && check === Number(d[9]);
  }

  // US Social Security Number: Bereich ≠ 000/666/9xx, Gruppe ≠ 00, Serie ≠ 0000.
  function isValidSsn(value) {
    const d = digitsOnly(value);
    if (d.length !== 9) return false;
    const area = d.slice(0, 3), group = d.slice(3, 5), serial = d.slice(5);
    if (area === "000" || area === "666" || area[0] === "9") return false;
    if (group === "00" || serial === "0000") return false;
    if (/^(\d)\1+$/.test(d) || d === "123456789") return false;
    return true;
  }

  // US ITIN: 9xx-[50-65|70-88|90-92|94-99]-xxxx.
  function isValidItin(value) {
    const d = digitsOnly(value);
    if (d.length !== 9 || d[0] !== "9") return false;
    const g = Number(d.slice(3, 5));
    return (g >= 50 && g <= 65) || (g >= 70 && g <= 88) || (g >= 90 && g <= 92) || (g >= 94 && g <= 99);
  }

  // US ABA routing number: Gewichte 3-7-1.
  function isValidAba(value) {
    const d = digitsOnly(value);
    if (d.length !== 9) return false;
    const w = [3, 7, 1];
    let s = 0;
    for (let i = 0; i < 9; i += 1) s += Number(d[i]) * w[i % 3];
    return s % 10 === 0;
  }

  // UK National Insurance number (streng, ohne Kontext).
  function isValidNino(value) {
    const v = String(value || "").replace(/\s+/g, "").toUpperCase();
    if (!/^[A-CEGHJ-PR-TW-Z][A-CEGHJ-NPR-TW-Z]\d{6}[A-D]$/.test(v)) return false;
    return !/^(?:BG|GB|KN|NK|NT|TN|ZZ)/.test(v);
  }

  // Kreditkarte: 13–19 Ziffern, Luhn, bekannter Kartenanfang, sinnvolle Gruppen.
  function isLikelyCardNumber(value) {
    const raw = String(value || "").trim();
    const d = digitsOnly(raw);
    if (d.length < 13 || d.length > 19) return false;
    if (!/^(?:4|5[1-5]|2[2-7]|3[47]|3[068]|6(?:011|5|4[4-9]|2)|35)/.test(d)) return false;
    if (/^(\d)\1+$/.test(d)) return false;
    const groups = raw.split(/[ -]+/).filter(Boolean);
    if (groups.length > 1 && !groups.every((g, i) => g.length >= 4 && g.length <= 6 || i === groups.length - 1)) return false;
    return luhnValid(d);
  }

  // Wert nach einem Label: an der ersten Stelle abschneiden, an der Fließtext
  // beginnt ("L01X00T471 legitimiert" → "L01X00T471").
  function trimIdValue(value) {
    let v = String(value || "").trim();
    const cut = v.search(/\s+(?=[a-zäöüß]{2,}|[A-ZÄÖÜ][a-zäöüß]{2,})/);
    if (cut > 0) v = v.slice(0, cut);
    return v.replace(/[\s\-\/.]+$/, "");
  }
  function trimmedIdValidator(value) {
    const v = trimIdValue(value);
    return isLikelyId(v) ? v : false;
  }

  for (const w of ["Dr", "Prof", "Mr", "Mrs", "Ms", "Miss", "Sir", "Madam", "Herr", "Herrn", "Frau", "Sohn",
    "Tochter", "Ihr", "Ihre", "Error", "Senior", "Junior", "Team", "Leiter", "Leiterin", "Einkauf", "Vertrieb",
    "Counsel", "Manager", "Director", "Officer"]) personStopwords.add(w);

  // ── Mask-Hilfen ─────────────────────────────────────────────────────────
  // Wie maskWithGroupValidated, aber der Validator darf einen gekürzten Wert
  // (String) zurückgeben, der dann maskiert wird.
  function maskGroupTrim(text, regex, type, validator, groupIndex = 1) {
    return String(text).replace(regex, (...args) => {
      const full = args[0];
      const target = args[groupIndex];
      if (!target || hasTokens(target)) return full;
      const res = validator ? validator(target) : target;
      if (!res) return full;
      const value = typeof res === "string" ? res : target;
      if (hasTokens(value)) return full;
      const at = full.lastIndexOf(target);
      const pos = at >= 0 ? at + target.indexOf(value) : full.indexOf(value);
      if (pos < 0) return full;
      return full.slice(0, pos) + store(type, value) + full.slice(pos + value.length);
    });
  }

  // Treffer, deren Umgebung (Text davor / danach) zusätzlich passen muss.
  function maskWithContext(text, regex, type, validator, ctx) {
    return String(text).replace(regex, (...args) => {
      const m = args[0];
      const offset = args[args.length - 2];
      const whole = args[args.length - 1];
      if (typeof offset !== "number" || hasTokens(m)) return m;
      if (validator && !validator(m)) return m;
      const before = whole.slice(Math.max(0, offset - (ctx.before || 0)), offset);
      const after = whole.slice(offset + m.length, offset + m.length + (ctx.after || 0));
      if (ctx.test && !ctx.test(before, after, whole, offset, m.length)) return m;
      return store(type, m);
    });
  }

  // ── Neue Muster ─────────────────────────────────────────────────────────
  const US_STATES = "AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY";
  const MONTHS_DE = "Januar|Jänner|Februar|März|Maerz|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|Jan|Feb|Mär|Apr|Jun|Jul|Aug|Sep|Sept|Okt|Nov|Dez";
  const MONTHS_EN = "January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec";
  const EN_STREET_TYPES = "Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Drive|Dr|Boulevard|Blvd|Terrace|Ter|Way|Court|Ct|Place|Pl|Square|Sq|Close|Crescent|Cres|Gardens|Gdns|Parkway|Pkwy|Highway|Hwy|Row|Mews|Grove|Hill|Walk|Circle|Cir|Trail|Plaza|Alley|Esplanade|Embankment";

  const px = {
    // IDs mit Label (lenient, weil das Label den Typ schon sagt)
    ssnLabeled: /\b(?:SSN|SSA\s*(?:no\.?|number)|social\s+security(?:\s+(?:number|no\.?|#))?)(?![\p{L}])\.?(?:\s+(?:is|ist|lautet))?\s*[:#=]?\s*(\d{3}[- ]?\d{2}[- ]?\d{4})(?!\d)/giu,
    itinEinLabeled: /\b(?:ITIN|EIN|FEIN|employer\s+identification\s+number|taxpayer\s+identification\s+number|TIN)(?![\p{L}])\.?(?:\s+(?:is|ist|lautet))?\s*[:#=]?\s*(\d{2}-\d{7}|\d{3}-\d{2}-\d{4}|\d{9})(?!\d)/giu,
    ninoLabeled: /\b(?:national\s+insurance(?:\s+(?:number|no\.?))?|NI(?:NO|\s+no\.?|\s+number))(?![\p{L}])\.?(?:\s+(?:is|ist|lautet))?\s*[:#=]?\s*([A-Z]{2}\s?\d{2}\s?\d{2}\s?\d{2}\s?[A-D])\b/giu,
    nhsLabeled: /\b(?:NHS(?:\s+(?:number|no\.?|#))?|CHI\s+(?:number|no\.?))(?![\p{L}])\.?(?:\s+(?:is|ist|lautet))?\s*[:#=]?\s*(\d{3}\s?\d{3}\s?\d{4})(?!\d)/giu,
    mrnLabeled: /\b(?:MRN|medical\s+record\s+(?:number|no\.?|#)|patient\s+(?:id|number|no\.?)|hospital\s+(?:number|no\.?))(?![\p{L}])\.?\s*[:#=]?\s*([A-Z0-9][A-Z0-9\-\/]{3,20})/giu,
    driverLicense: /\b(?:f(?:ü|ue)hrerschein(?:nummer|[-\s]?nr\.?)?|driver'?s?\s+licen[cs]e(?:\s+(?:number|no\.?|#))?|driving\s+licen[cs]e(?:\s+(?:number|no\.?))?)(?![\p{L}])\.?(?:\s+(?:is|ist|lautet))?\s*[:#=]?\s*([A-Z0-9][A-Z0-9\-]{4,24})/giu,
    kvnrLabeled: /\b(?:(?:kranken)?versicherten(?:nummer|[-\s]?nr\.?)|KVNR|KV[-\s]?Nr\.?|eGK[-\s]?Nummer)\b(?:\s+(?:des|der|von)\s+\p{L}+){0,2}(?:\s+(?:ist|lautet))?\s*[:#=]?\s*([A-Z]\s?\d{3}\s?\d{3}\s?\d{3}|[A-Z0-9][A-Z0-9\-]{5,20})/giu,
    steuerIdLabeled2: /\b(?:(?:steuerliche\s+)?identifikations(?:nummer|[-\s]?nr\.?)|IdNr\.?|Steuer[-\s]?IdNr\.?)\b(?:\s+(?:der|die|des|den|von|meiner|meines|seiner|ihrer)\s+\p{L}+){0,3}(?:\s+(?:ist|lautet))?\s*[:=]?\s*(\d{2}\s?\d{3}\s?\d{3}\s?\d{3})(?!\d)/giu,
    sortCode: /\bsort\s*code\b\s*[:#=]?\s*(\d{2}[- ]\d{2}[- ]\d{2})\b/giu,
    accountNumberEn: /\b(?:account|acct\.?)(?:\s+(?:number|no\.?|#|nr\.?))?(?![\p{L}])\.?(?:\s+(?:is|ist))?\s*[:#=]?\s*(\d{6,12})\b/giu,
    routingNumber: /\b(?:routing(?:\s+(?:number|no\.?|#))?|ABA(?:\s+(?:number|no\.?))?|RTN)(?![\p{L}])\.?\s*[:#=]?\s*(\d{9})\b/giu,
    staffNumbers: /\b(?:personal(?:nummer|[-\s]?nr\.?)|mitarbeiter(?:nummer|[-\s]?nr\.?|[-\s]?id)|employee\s+(?:id|number|no\.?)|staff\s+(?:id|number|no\.?)|matrikel(?:nummer|[-\s]?nr\.?)|student\s+(?:id|number)|rechnungs(?:nummer|[-\s]?nr\.?)|invoice\s+(?:no\.?|number|#)|versicherungs(?:nummer|[-\s]?nr\.?)|versicherungsschein(?:nummer|[-\s]?nr\.?)|policen(?:nummer|[-\s]?nr\.?)|vertrags(?:nummer|[-\s]?nr\.?)|kunden(?:nummer|[-\s]?nr\.?))(?![\p{L}])\.?\s*[:#=]?\s*([A-Z0-9][A-Z0-9\-\/]{2,30})/giu,

    // IDs ohne Label (nur mit Prüfsumme / strengem Format)
    steuerIdBare: /(?<![\p{L}\d\-\/.,+])(\d{2}[ ]?\d{3}[ ]?\d{3}[ ]?\d{3})(?![\p{L}\d\-\/]|[.,]\d)/gu,
    ssnBare: /(?<![\d\-\/.])(\d{3})([- ])(\d{2})\2(\d{4})(?![\d\-\/])/g,
    ninoBare: /(?<![A-Z0-9])([A-Z]{2}[ ]?\d{2}[ ]?\d{2}[ ]?\d{2}[ ]?[A-D])(?![A-Za-z0-9])/g,
    nhsSpaced: /(?<![\d\-+]|\+\d{1,3}[ ])(\d{3}[ -]\d{3}[ -]\d{4})(?![\d\-])/g,
    tenDigitBare: /(?<![\d\-\/.,])(\d{10})(?![\d\-\/]|[.,]\d)/g,
    nineDigitBare: /(?<![\d\-\/.,])(\d{9})(?![\d\-\/]|[.,]\d)/g,
    kvnrBare: /(?<![\p{L}\d])([A-Z]\d{9})(?![\p{L}\d])/gu,
    deDocBare: /(?<![A-Z0-9])([CFGHJKLMNPRTVWXYZ][CFGHJKLMNPRTVWXYZ0-9]{8}\d)(?![A-Za-z0-9])/g,
    ukPlate: /(?<![A-Z0-9])([A-Z]{2}\d{2}[ ]?[A-Z]{3})(?![A-Za-z0-9])/g,
    mac: /(?<![0-9A-Fa-f:\-])((?:[0-9A-Fa-f]{2}[:\-]){5}[0-9A-Fa-f]{2})(?![0-9A-Fa-f:\-])/g,
    ipv6: /(?<![\w:])((?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}|(?:[0-9a-f]{1,4}:){1,7}:(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,5})?)(?![\w:])/gi,
    ipv4: /(?<![\d.])((?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d))(?![\d.]|\.\d)/g,
    cardBare: /(?<![\d\-])(\d(?:[ -]?\d){12,18})(?![\d\-])/g,

    // Telefon
    phoneZeroInBrackets: /(?<![\d\w])(\+\d{1,3}[ ]?\(0\)[ ]?\d[\d \-\/]{4,16}\d)(?!\d)/g,
    phoneBracketArea: /(?<![\w(])(\(0\d{2,5}\)[ ]?\d[\d \-\/]{3,14}\d)(?![\d\-])/g,
    phoneNanp: /(?<![\w\-+(])((?:\+?1[ .\-]?)?(?:\([2-9]\d{2}\)[ ]?|[2-9]\d{2}[.\-])[2-9]\d{2}[.\-]\d{4})(?![\d\-])/g,

    // Adressen
    streetPrefixed: /(?<![\p{L}])((?:Am|An der|An den|An dem|Auf dem|Auf der|Auf den|Im|In der|In den|Zum|Zur|Unter den|Hinter dem|Hinter der|Vor dem|Alte|Alter|Altes|Neue|Neuer|Große|Großer|Kleine|Kleiner|Obere|Untere|Oberer|Unterer)[ \t]+[\p{Lu}][\p{L}\-]{2,}(?:[ \t]+[\p{Lu}][\p{L}\-]{2,})?[ \t]+\d{1,4}[ ]?[a-z]?)(?=[ \t]*(?:[,;)\n]|$|\.(?:\s|$)|[ \t]+\d{5}\b|[ \t]+in\b))/gu,
    streetEn: new RegExp(`(?<![\\p{L}\\d])(\\d{1,5}[A-Za-z]?(?:[-\\/]\\d{1,4}[A-Za-z]?)?[ \\t]+(?:[\\p{Lu}][\\p{L}'\\-]+[ \\t]+){1,4}(?:${EN_STREET_TYPES})\\.?(?:[ \\t]+(?:NW|NE|SW|SE|N|S|E|W))?)(?![\\p{L}])`, "gu"),
    ukPostcode: /(?<![A-Za-z0-9])((?:[A-PR-UWYZ][A-HK-Y]?\d[A-Z\d]?)[ ]?\d[ABD-HJLNP-UW-Z]{2})(?![A-Za-z0-9])/g,
    usStateZip: new RegExp(`(?<=,[ \\t]?|[\\p{L}][ \\t])((?:${US_STATES})[ \\t]+\\d{5}(?:-\\d{4})?)(?![\\d\\-])`, "gu"),
    zipLabeled: /\b(?:ZIP(?:\s*code)?|postcode|post\s*code|PLZ|Postleitzahl)(?![\p{L}])\.?\s*[:#=]?\s*(\d{5}(?:-\d{4})?|[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2})\b/giu,

    // Geburtsdaten in Textform
    dateTextDe: new RegExp(`(?<![\\d])([0-3]?\\d\\.[ \\t]?(?:${MONTHS_DE})\\.?[ \\t]+(?:19|20)\\d{2})(?!\\d)`, "gu"),
    dateTextEn: new RegExp(`(?<![\\p{L}])((?:${MONTHS_EN})\\.?[ \\t]+[0-3]?\\d(?:st|nd|rd|th)?,?[ \\t]+(?:19|20)\\d{2}|[0-3]?\\d(?:st|nd|rd|th)?[ \\t]+(?:of[ \\t]+)?(?:${MONTHS_EN})\\.?,?[ \\t]+(?:19|20)\\d{2})(?!\\d)`, "gu"),
    dateNumeric: /(?<![\d.\/\-])((?:[0-3]?\d[.\-\/][01]?\d[.\-\/](?:19|20)\d{2})|(?:(?:19|20)\d{2}-[01]\d-[0-3]\d)|(?:[01]?\d\/[0-3]?\d\/(?:19|20)\d{2}))(?![\d.\/\-]\d)/g,

    // Passwort in zusammengesetzten Wörtern ("WLAN-Passwort lautet …")
    passwordCompound: /((?:^|[{\s,;(])[\p{L}]+-?(?:passwort|password|kennwort|pin)\s*(?:ist|lautet|is|:|=)\s*)([^\s,;}{]{4,256}?)(?=[.,;]?(?:\s|$))/giu,
  };

  // ── Namen ───────────────────────────────────────────────────────────────
  // Zusätzliche Vornamen (DE, EN, und die in Deutschland häufigsten
  // Herkunftssprachen). Wörter, die auch normale Wörter sind (Will, May, Hope,
  // Max, Can, Wolf …), stehen bewusst nicht drin.
  for (const n of (
    "sabine jana ole carsten karsten torsten thorsten dirk jörg joerg kai kay marco mario oliver rené rene sascha timo " +
    "volker gerd gerda hartmut harald herbert hubert ingo jan jannik jannis konstantin lothar marcel mike nick nicolas " +
    "norman pascal rainer reiner roland sandro silvio thilo tilo udo ulf volkmar armin axel benedikt benno björn bjoern " +
    "burkhard christof christopher claus daniel david detlef detlev eckhard edgar egon elmar emanuel erwin eugen ferdinand " +
    "friedhelm fritz georg gerold gottfried gregor guido gustav hagen hanno heiko helge hendrik henning henrik hugo ingolf " +
    "jochen johann johannes jost julius karl-heinz karlheinz klaus-dieter knut konrad lennart lennard leopold lorenz ludwig " +
    "magnus manuel marc marek marian marius mathis michel mirko nikolai nikolaus otmar ottmar raik ralph rico robin roman " +
    "rüdiger ruediger sönke soenke theodor torben utz viktor waldemar wendelin wenzel willi winfried wolfram jannes " +
    "anke antje astrid bianca britta carina caroline catharina chantal corinna dagmar diana dorothea elfriede elisabeth " +
    "ellen franziska frauke friederike gabi gesine hannelore heidrun helene henrike ines irene irmgard isabel josephine " +
    "juliane karla kathrin kristin kirsten lydia magdalena maike meike mareike margarete margit marianne marina marlene " +
    "merle michaela mona natalie nathalie olga paula ramona regina roswitha sabrina saskia sophia susann susanna tamara " +
    "ulla uta vera viktoria wiebke anja anne annemarie beatrix christel christiane emely gudrun hedwig ilse irma käthe " +
    "lieselotte marta rosemarie sieglinde tatjana jessika denise jacqueline " +
    // türkisch
    "ahmet mehmet mustafa ali hasan hüseyin huseyin ibrahim ismail osman yusuf murat emre burak cem deniz emine fatma " +
    "ayşe ayse hatice zeynep elif merve büşra busra özlem ozlem serkan kemal yasemin sevgi tülay ömer omer recep selin " +
    "ece kaan berk onur tolga volkan erkan hakan orhan cengiz metin aylin derya esra sibel songül ebru filiz gökhan " +
    // arabisch
    "mohammed muhammad mohamed mahmoud ahmad ahmed omar khalid karim samir tarek tariq youssef yousef hassan hussein amir " +
    "rami nabil walid fatima aisha layla leila mariam maryam nour noor rania salma yasmin zainab amina hana samira " +
    // polnisch, osteuropäisch, Balkan
    "małgorzata malgorzata agnieszka katarzyna joanna beata dorota ewa krystyna piotr krzysztof tomasz paweł pawel " +
    "marcin michał michal grzegorz jakub łukasz lukasz mateusz wojciech dariusz sławomir kamil bartosz dragan goran " +
    "zoran milan nikola dejan marko ivan igor sergej sergei dmitri dmitrij andrej andrei aleksandr alexej vladimir " +
    "wladimir oleg juri yuri natascha natasha svetlana swetlana irina jelena ludmila galina tatiana ksenia milica " +
    "jovana dragana snežana mirela adriana bogdan radu mihai ionut andreea ioana " +
    // italienisch, spanisch, portugiesisch, griechisch
    "giuseppe giovanni antonio francesco luca alessandro matteo lorenzo davide stefano paolo roberto salvatore vincenzo " +
    "giulia francesca chiara alessandra federica valentina martina carlos javier miguel jose josé pablo alejandro diego " +
    "sergio jorge fernando raul raúl pedro joão joao rafael lucia lucía pilar beatriz rocio georgios giorgos dimitrios " +
    "konstantinos nikolaos ioannis christos panagiotis eleni katerina despina " +
    // indisch, ostasiatisch
    "raj rahul amit anil arjun ravi sanjay vijay suresh ramesh rajesh sunil vikram deepak ashok priya ananya pooja neha " +
    "sneha divya kavita sunita anjali lakshmi aditya rohit nikhil arun kiran hiroshi takashi kenji yuki akira keiko yumi " +
    // englisch
    "oliver harry charlie thomas oscar leo freddie alfie archie isla poppy freya florence amelia ava mia ruby evie chloe " +
    "lucy ellie lily millie phoebe zoe abigail natalie alexis hailey brianna savannah chelsea kristen erin tara shannon " +
    "molly caitlin kate katie claire fiona gemma hayley joanne julie leanne louise nicola sally stacey susan tracey tracy " +
    "vicky wendy alan andrew barry carl colin craig darren derek duncan gavin gordon graham ian jamie jeff jim jon josh " +
    "lee liam luke neil nigel owen phil rob ross simon stuart stewart trevor alex chris dan dave matt mike pete sam steve " +
    "tim tony emily hannah sophia harper hazel violet stella maya leah audrey lucas mason elijah aiden carter wyatt caleb " +
    "connor landon adrian asher ezra dominic miles tristan xavier emma"
  ).split(/\s+/)) {
    if (!n) continue;
    givenNamesGazetteer.add(n);
    givenNamesNormalized.add(normalizeNameKey(n));
  }

  // Häufige Nachnamen, die keine gewöhnlichen Wörter sind. Ein großgeschriebenes
  // Wort davor (kein Funktionswort) ergibt zusammen einen Namen.
  const knownSurnames = new Set((
    "müller mueller schmidt meyer meier schulz hoffmann schröder schroeder neumann zimmermann krüger krueger hofmann " +
    "hartmann schmitt werner schmid krause lehmann schmitz schulze maier köhler koehler herrmann walter mayer huber " +
    "peters scholz möller moeller weiß weiss schubert friedrich günther guenther berger winkler lorenz baumann franke " +
    "albrecht ludwig böhm boehm kraus martin schumacher krämer kraemer vogt seidel heinrich brandt haas schreiber " +
    "schulte dietrich ziegler kuhn kühn kuehn pohl bergmann voigt arnold wolff pfeiffer petersen jansen hansen " +
    "wagner becker weber fischer schneider schäfer schaefer richter " +
    "yılmaz yilmaz kaya demir şahin sahin çelik celik yıldız yildiz yıldırım yildirim öztürk ozturk aydın aydin özdemir " +
    "ozdemir arslan doğan dogan kılıç kilic aslan çetin cetin koç kurt özkan ozkan şimşek simsek " +
    "nowak kowalski kowalska wiśniewski wisniewski wójcik wojcik kowalczyk kamiński kaminski lewandowski zieliński " +
    "zielinski szymański szymanski woźniak wozniak dąbrowski dabrowski kozłowski kozlowski jankowski mazur kwiatkowski " +
    "krawczyk piotrowski grabowski petrović petrovic jovanović jovanovic nikolić nikolic marković markovic popović " +
    "popovic ivanov ivanova petrov petrova smirnov popescu ionescu " +
    "smith johnson williams jones garcia miller davis rodriguez martinez hernandez lopez gonzalez wilson anderson " +
    "taylor thompson harris sanchez robinson ramirez nguyen flores rivera campbell mitchell roberts patel singh kumar " +
    "sharma gupta khan chen wang zhang liu nakamura tanaka suzuki watanabe yamamoto o'brien o'connor o'neill murphy " +
    "walsh mcdonald macdonald fitzgerald henderson hughes edwards morris rogers reed cook morgan bell murray " +
    "whitfield bradshaw hartley lindqvist okonkwo " +
    "jensen nielsen andersen christensen rasmussen sörensen sorensen iversen larsen olsen thomsen paulsen carstensen " +
    "jacobsen clausen ketelsen matthiesen lorenzen hinrichsen martensen johannsen mommsen nissen feddersen " +
    "johnson wilson anderson thompson jackson robinson harrison richardson peterson ferguson gibson dickson hudson " +
    "nelson carlson olson larson hanson watson simpson morrison emerson stevenson patterson davidson jefferson " +
    "wilkinson atkinson hutchinson robertson williamson jameson ellison mendelssohn"
  ).split(/\s+/).filter(Boolean));
  function isKnownSurname(word) {
    const w = String(word || "").toLowerCase();
    return knownSurnames.has(w) || knownSurnames.has(normalizeNameKey(w)) ||
      w.split("-").some((p) => p.length > 2 && knownSurnames.has(p));
  }

  // Endungen typischer Nachnamen (zusätzlich zu surnameSuffixRegex). Das Wort
  // muss deutlich länger sein als die Endung.
  const surnameSuffixRegex2 =
    /(?:ović|ovic|ević|evic|vić|ić|ski|ska|czyk|czak|wicz|oğlu|oglu|escu|enko|kowski|mann|müller|mueller|maier|mayer|meyer|meier|bauer|hofer|huber|sson)$/i;
  const surnameNounBlock = new Set((
    "kaufmann fachmann ehemann hauptmann seemann feuerwehrmann obmann landsmann vordermann hintermann nebenmann " +
    "jedermann biedermann schneemann weihnachtsmann steuermann strohmann vertrauensmann geschäftsmann geschaeftsmann " +
    "edelmann lebemann ehrenmann staatsmann kameramann tormann fährmann hampelmann blaumann hausmann maschinenbauer " +
    "orgelbauer jetski"
  ).split(/\s+/));
  function hasSurnameShape(word) {
    const w = String(word || "");
    if (w.length < 5 || surnameNounBlock.has(w.toLowerCase())) return false;
    const m = surnameSuffixRegex2.exec(w);
    return !!m && w.length - m[0].length >= 2;
  }

  // Großgeschriebene Wörter, die nie Teil eines Namens sind: Funktionswörter,
  // Satzanfänge, Anreden, Titel, Rollen, Wochentage, Monate, Berufe.
  const nameBlockWords = new Set((
    "der die das den dem des ein eine einen einem einer eines und oder aber mit bei für fuer von vom zum zur im in am " +
    "an auf aus nach vor über ueber unter laut gemäß gemaess durch gegen ohne um wie wenn dass als ob wir ich sie er es " +
    "ihr ihre ihrem ihren ihrer ihres sein seine seinem seinen seiner mein meine meinem meinen meiner unser unsere " +
    "dein deine euer eure herr herrn frau fräulein liebe lieber hallo sehr dieser diese dieses jeder jede jedes alle " +
    "kein keine bitte danke heute gestern morgen hier dort da dann auch noch nur schon neue neuer neues alte alter " +
    "großer große groß kleine kleiner erste zweite dritte letzte nächste naechste viele herzliche beste freundliche " +
    "grüße gruesse gruß gruss firma fa familie family montag dienstag mittwoch donnerstag freitag samstag sonntag januar februar märz maerz " +
    "april mai juni juli september oktober november dezember " +
    "the you we he she it they my our your his her their this that these those a an and or but with for from to of " +
    "on at by as if when dear hi hello thanks thank best kind regards mr mrs ms miss dr prof sir madam please new old " +
    "first last next monday tuesday wednesday thursday friday saturday sunday january february march may june july " +
    "october december yes no not all any some every each per via re fw fwd cc bcc subject betreff an von " +
    "mitarbeiter mitarbeiterin kollege kollegin kollegen chef chefin kunde kundin patient patientin team abteilung " +
    "leiter leiterin manager director senior junior head counsel officer assistant assistent assistentin vertrieb " +
    "einkauf verkauf marketing service support personal geschäftsführer geschaeftsfuehrer geschäftsführerin " +
    "sachbearbeiter sachbearbeiterin referent referentin berater beraterin vertriebsleiter vertriebsleiterin " +
    "projektleiter projektleiterin teamleiter teamleiterin inhaber inhaberin vorstand prokurist " +
    "straße strasse weg platz allee gasse ring stadt land bank gmbh ag kg ug ohg se inc ltd llc plc llp " +
    "error warning info debug todo note hinweis achtung wichtig version update kaufmann fachmann ehemann"
  ).split(/\s+/).filter(Boolean));
  function isNameBlockWord(word) {
    return nameBlockWords.has(String(word || "").toLowerCase()) || personStopwords.has(word);
  }
  function isNameShaped(word) {
    const w = String(word || "");
    if (w.length < 2 || w.length > 30) return false;
    if (!/^[\p{Lu}][\p{L}\p{M}'\-]*[\p{L}\p{M}]$/u.test(w)) return false;
    return /[\p{Ll}]/u.test(w);
  }

  // Fenster-Suche über Folgen großgeschriebener Wörter. Ein Name beginnt an
  // einem bekannten Vornamen oder endet an einem bekannten / typischen
  // Nachnamen – unabhängig davon, welche Großwörter davor stehen ("Der
  // Mitarbeiter Florian Brecht" → "Florian Brecht").
  // "Neue Mitarbeiter Erhalten Zugang Zum Portal": Überschriften in Titelschreibung.
  function isTitleCaseLine(line) {
    return /(?<=[\p{L}\d,)][ \t]+)(?:Zum|Zur|Im|Am|Für|Und|Der|Die|Das|Den|Dem|Mit|Von|Vom|Auf|Bei|Aus|Sie|Ist|Sind|Of|The|And|For|To|On|With|At|Is|Are)(?=[ \t])/u.test(line);
  }
  function maskWindowedNames(text) {
    const runRe = /(?<![\p{L}\p{M}'\-])[\p{Lu}][\p{L}\p{M}'\-]*(?:[ \t]+(?:(?:von|vom|van|der|den|de|du|la|le|zu|zur|ten|ter|da|do|dos|del|di|bin|al|el)[ \t]+)*[\p{Lu}][\p{L}\p{M}'\-]*)+(?![\p{L}\p{M}'\-])/gu;
    const isPart = (w) => surnameParticles.has(String(w).toLowerCase()) || /^(?:dos|del|di|bin|al|el)$/i.test(w);
    const good = (w) => !!w && isNameShaped(w) && !isNameBlockWord(w) && !corporateSuffixRegex.test(w) && !isPart(w);
    return String(text ?? "").replace(runRe, (run, offset, whole) => {
      if (hasTokens(run)) return run;
      const ls = whole.lastIndexOf("\n", offset) + 1;
      const le = whole.indexOf("\n", offset);
      const titleCase = isTitleCaseLine(whole.slice(ls, le < 0 ? whole.length : le));
      const pieces = run.split(/([ \t]+)/);
      const words = pieces.filter((_, k) => k % 2 === 0);
      const seps = pieces.filter((_, k) => k % 2 === 1);
      const joinRange = (a, b) => { let r = words[a]; for (let k = a + 1; k < b; k += 1) r += seps[k - 1] + words[k]; return r; };
      let res = "";
      let i = 0;
      while (i < words.length) {
        let take = 0;
        const w = words[i];
        if (good(w)) {
          let j = i + 1;
          while (j < words.length && isPart(words[j])) j += 1;
          const n1 = words[j], n2 = words[j + 1];
          if (good(n1)) {
            const given = isKnownGivenName(w);
            const sur1 = isKnownSurname(n1) || hasSurnameShape(n1);
            if (given && good(n2) && (isKnownGivenName(n1) || isKnownSurname(n2) || hasSurnameShape(n2))) take = j + 2 - i;
            else if (given || (sur1 && !titleCase)) take = j + 1 - i;
          }
        }
        if (i > 0) res += seps[i - 1];
        if (take) { res += store("PERSON", joinRange(i, i + take)); i += take; }
        else { res += w; i += 1; }
      }
      return res;
    });
  }

  // Namen nach Rollen- oder Beziehungswörtern ("der Mitarbeiter Jan Kroll",
  // "my colleague Dana Whitlock", "Patientin Frau Ece Kaplan").
  const roleNameRe =
    /\b(?:[Mm]itarbeiter(?:in)?|[Kk]olleg(?:e|in|en)|[Pp]atient(?:in)?|[Mm]andant(?:in)?|[Kk]lient(?:in)?|[Ss]chüler(?:in)?|[Bb]ewerber(?:in)?|[Mm]ieter(?:in)?|[Vv]ermieter(?:in)?|[Ee]hemann|[Ee]hefrau|[Ss]ohn|[Tt]ochter|[Vv]ater|[Mm]utter|[Bb]ruder|[Ss]chwester|[Cc]hef(?:in)?|[Vv]orgesetzte[rn]?|[Aa]zubi|[Pp]raktikant(?:in)?|[Tt]eilnehmer(?:in)?|[Aa]ntragsteller(?:in)?|[Vv]ersicherungsnehmer(?:in)?|[Gg]eschädigte[rn]?|[Bb]eschuldigte[rn]?|[Zz]euge|[Zz]eugin|colleague|manager|employee|patient|client|tenant|applicant|candidate|wife|husband|son|daughter|father|mother|brother|sister|boss|supervisor|intern|student|attendee|claimant|policyholder|witness)\s+(?:(?:Herr|Herrn|Frau|Dr\.?|Prof\.?|Mr\.?|Mrs\.?|Ms\.?)\s+)*([\p{Lu}][\p{L}\p{M}'\-]{1,30}(?:[ \t]+[\p{Lu}][\p{L}\p{M}'\-]{1,30}){0,2})(?![\p{L}\p{M}'\-])/gu;
  function isLikelyRoleName(value) {
    const parts = normalizeName(value).split(/\s+/);
    // Wörter wie "Ist", "Hat" am Ende abschneiden passiert durch die Regex nicht;
    // jedes Wort muss namensförmig und kein Funktionswort sein.
    for (const p of parts) if (!isNameShaped(p) || isNameBlockWord(p)) return false;
    return isLikelyPersonName(value);
  }

  // Kleingeschriebene Chat-Eingaben: "frau meier", "herrn schulze".
  const lowercaseSalutationRe = /(?<![\p{L}])(?:herrn?|frau)[ \t]+([a-zäöüß][a-zäöüß\-]{2,30})(?![\p{L}])/gu;
  const lowercaseNameStop = new Set((
    "und oder mit von vom der die das den dem des ein eine einer einem im in am an auf aus bei für fuer doktor dr prof " +
    "professor pfarrer pfarrerin ober kollegin kollege nachbarin nachbar ministerin minister präsident präsidentin " +
    "bürgermeister bürgermeisterin lehrer lehrerin chef chefin ist hat war sagt sagte kommt kam schreibt wird wurde " +
    "soll sollte kann könnte muss möchte will hatte habe haben sind waren noch schon auch nicht nur bitte danke mal " +
    "gerne herr frau herrn sein ihr mama papa mutter vater holle doktorin anwalt anwältin richter richterin"
  ).split(/\s+/));
  function isLikelyLowercaseSurname(v) {
    return !lowercaseNameStop.has(String(v).toLowerCase());
  }

  // ── Firmen ──────────────────────────────────────────────────────────────
  const orgLegalFormMore =
    /(?<![\p{L}])((?:[\p{Lu}][\p{L}\p{M}0-9'&\-]*\.?)(?:[ \t]+(?:[\p{Lu}][\p{L}\p{M}0-9'&\-]*\.?|&|und|and)){0,8}[ \t]+(?:PartG(?:[ \t]*mbB)?|mbB|gGmbH|KGaA|LLP|PLC|plc|Limited|S\.?p\.?A\.?|S\.?A\.?S\.?|GmbH[ \t]*&[ \t]*Co\.?[ \t]*KGaA))(?![\p{L}])/gu;
  const orgPartner =
    /(?<![\p{L}])([\p{Lu}][\p{L}\p{M}'\-]+(?:[ \t]*,[ \t]*[\p{Lu}][\p{L}\p{M}'\-]+)*[ \t]+(?:&|und)[ \t]+(?:[\p{Lu}][\p{L}\p{M}'\-]+[ \t]+)?Partner(?:n|s)?)(?![\p{L}])/gu;
  // Name + Branchenwort (DE-Komposita dürfen allein stehen, EN braucht 2 Wörter davor).
  const orgIndustryDe =
    /(?<![\p{L}])([\p{Lu}][\p{L}\p{M}'\-]+(?:[ \t]+[\p{Lu}][\p{L}\p{M}'\-]+)?[ \t]+(?:Haustechnik|Elektrotechnik|Gebäudetechnik|Heizungsbau|Sanitär|Bedachungen|Dachdeckerei|Malerbetrieb|Bauunternehmung|Bauunternehmen|Bau|Logistik|Spedition|Transporte|Immobilien|Hausverwaltung|Steuerberatung|Rechtsanwälte|Rechtsanwaltskanzlei|Anwaltskanzlei|Wirtschaftsprüfung|Unternehmensberatung|Versicherungen|Gruppe|Holding|Werke|Maschinenbau|Metallbau|Stahlbau|Gartenbau|Landschaftsbau|Automobile|Autohaus|Reisen|Touristik|Medizintechnik|Pharma|Kliniken|Pflegedienst|Personalservice|Zeitarbeit|Gebäudereinigung|Druckerei|Verlag|Brauerei|Bäckerei|Metzgerei|Apotheke))(?![\p{L}])/gu;
  const orgTradeCompound =
    /(?<![\p{L}])([\p{Lu}][\p{L}\p{M}'\-]+[ \t]+[\p{Lu}][\p{L}]*(?:technik|bau|handel|service|vertrieb|logistik|systeme|werkstatt|reinigung|beratung|planung|montage|transporte|immobilien|versicherung|druckerei|tischlerei|schreinerei|zimmerei|gärtnerei|malerei|elektrik))(?![\p{L}])/gu;
  const orgIndustryEn =
    /(?<![\p{L}])([\p{Lu}][\p{L}\p{M}'\-]+[ \t]+[\p{Lu}][\p{L}\p{M}'\-]+(?:[ \t]+[\p{Lu}][\p{L}\p{M}'\-]+)?[ \t]+(?:Partners|Group|Holdings?|Solutions|Systems|Technologies|Software|Services|Analytics|Capital|Ventures|Consulting|Associates|Industries|Enterprises|Logistics|Pharmaceuticals|Labs|Laboratories|Insurance|Bank))(?![\p{L}])/gu;
  const orgPrefixed =
    /(?<![\p{L}])((?:Firma|Fa\.|Stadtwerke|Autohaus|Bäckerei|Metzgerei|Kanzlei|Steuerkanzlei|Anwaltskanzlei|Praxis|Arztpraxis|Zahnarztpraxis|Klinikum|Krankenhaus|Hotel|Restaurant|Sparkasse|Volksbank|Raiffeisenbank|Apotheke|Ingenieurbüro|Architekturbüro|Steuerbüro|Planungsbüro|Pflegeheim|Kindergarten|Kita|Grundschule|Gymnasium|Realschule)[ \t]+(?:Dr\.?[ \t]+)?[\p{Lu}][\p{L}\p{M}'\-]+(?:[ \t]+[\p{Lu}][\p{L}\p{M}'\-]+)?)(?![\p{L}])/gu;
  const orgWordStop = new Set((
    "der die das den dem des ein eine unsere unser ihre ihr seine sein meine mein neue neuer neues alte große kleine " +
    "deutsche deutscher europäische the our your their new old key main core business data global general first " +
    "national international digital and und mit für bei von in im am zum zur"
  ).split(/\s+/));
  function isLikelyOrgCandidate(value) {
    const v = String(value || "").trim();
    if (!v || hasTokens(v)) return false;
    const first = v.split(/[ \t]+/)[0];
    if (orgWordStop.has(first.toLowerCase())) return false;
    if (isNameBlockWord(first) && !/^(?:Stadtwerke|Autohaus|Praxis|Kanzlei)$/i.test(first)) return false;
    return true;
  }

  // ── Gesundheit ──────────────────────────────────────────────────────────
  const healthTermsRe = new RegExp(
    "(?<![\\p{L}])(" + [
      // Deutsch
      "diabetes(?:[ \\t]+mellitus)?(?:[ \\t]+(?:typ|type)[ \\t]*(?:[12]|I{1,2}))?", "depressive[nr]?[ \\t]+episode", "depression(?:en)?",
      "burn-?out", "angststörung(?:en)?", "panikstörung", "schizophrenie", "bipolare[ \\t]+störung", "borderline(?:-störung)?",
      "psychose", "adhs", "autismus", "demenz", "alzheimer(?:-krankheit)?", "parkinson(?:-krankheit)?", "multiple[ \\t]+sklerose",
      "epilepsie", "krebserkrankung", "(?:brust|lungen|darm|prostata|haut|magen)krebs", "krebs", "karzinom", "tumor(?:erkrankung)?",
      "leukämie", "lymphom", "metastasen", "chemotherapie", "strahlentherapie", "hiv(?:[ \\t-]+(?:positiv(?:e)?|negativ(?:e)?|infektion|infection))?", "aids",
      "hepatitis(?:[ \\t]+[a-e])?", "tuberkulose", "herzinfarkt", "schlaganfall", "herzinsuffizienz", "bluthochdruck", "hypertonie",
      "asthma", "copd", "bandscheibenvorfall", "rheuma", "arthrose", "migräne", "essstörung", "magersucht", "anorexie", "bulimie",
      "alkoholabhängigkeit", "alkoholsucht", "drogenabhängigkeit", "spielsucht", "suizidversuch", "suizidgefährdet", "suizidal",
      "schwangerschaft", "schwanger", "fehlgeburt", "schwangerschaftsabbruch", "schwerbehinderung", "schwerbehindert",
      "pflegegrad[ \\t]*\\d", "gdb[ \\t]*\\d{2,3}", "psychotherapie", "(?:psychotherapeutische|psychiatrische)[nr]?[ \\t]+behandlung",
      "long[ \\t-]covid", "post-covid", "covid-19-erkrankung", "posttraumatische[ \\t]+belastungsstörung", "ptbs",
      "metformin", "insulin(?:[ \\t]+glargin)?", "ritalin", "methylphenidat", "sertralin", "citalopram", "fluoxetin", "lithium",
      "methadon", "antidepressiva", "opioide",
      "(?:(?:leicht|mittelgradig|schwer)\\p{L}*[ \\t]+)?depressive\\p{L}*[ \\t]+episode",
      "\\p{L}+entzündung(?:en)?", "\\p{L}+erkrankung(?:en)?", "\\p{L}*insuffizienz", "\\p{L}{3,}itis",
      "(?:schlaf|angst|ess|panik|persönlichkeits|belastungs|anpassungs|zwangs|sprach|lern|herzrhythmus|durchblutungs|stoffwechsel|gedächtnis|konzentrations|wahrnehmungs|verhaltens|entwicklungs|seh|hör|gleichgewichts|schluck|potenz|erektions|blutgerinnungs|schilddrüsen)störung(?:en)?",
      "(?:\\p{L}+[ \\t]+){0,2}(?:disorder|syndrome)", "(?:\\p{L}+'s[ \\t]+|(?:heart|kidney|liver|lung|celiac|coeliac|lyme|autoimmune)[ \\t]+)disease",
      "(?:atrial[ \\t]+)?fibrillation", "\\p{L}+osis", "(?:\\p{L}+[ \\t]+)?infection",
      // Englisch
      "type[ \\t]+[12][ \\t]+diabetes", "major[ \\t]+depressive[ \\t]+disorder", "depressive[ \\t]+disorder", "anxiety[ \\t]+disorder",
      "ptsd", "bipolar(?:[ \\t]+disorder)?", "schizophrenia", "adhd", "autism", "dementia", "alzheimer'?s(?:[ \\t]+disease)?",
      "parkinson'?s(?:[ \\t]+disease)?", "multiple[ \\t]+sclerosis", "epilepsy", "(?:breast|lung|colon|prostate|skin)[ \\t]+cancer",
      "cancer", "carcinoma", "tumou?r", "leukemia", "leukaemia", "lymphoma", "chemotherapy", "radiotherapy",
      "hepatitis(?:[ \\t]+[a-e])?", "tuberculosis", "heart[ \\t]+attack", "stroke", "heart[ \\t]+failure", "hypertension",
      "herniated[ \\t]+disc", "arthritis", "migraines?", "eating[ \\t]+disorder", "anorexia", "bulimia", "alcoholism",
      "alcohol[ \\t]+dependence", "substance[ \\t]+abuse", "opioid[ \\t]+addiction", "addiction", "suicidal(?:[ \\t]+ideation)?",
      "suicide[ \\t]+attempt", "pregnant", "pregnancy", "miscarriage", "abortion", "insulin[ \\t]+glargine", "antidepressants?",
      "sertraline", "fluoxetine", "methadone", "chemo"
    ].join("|") + ")(?![\\p{L}])", "giu");
  // Ein Gesundheitsbegriff wird nur maskiert, wenn der Satz eine Person betrifft
  // (sonst bliebe "Was ist Diabetes?" nicht mehr verständlich).
  const healthPersonalCue =
    /\[\[PERSON_\d{3,}\]\]|\b(?:patient(?:in|en)?|leidet|litt|erkrankt|diagnos\w*|befund\w*|behandelt|behandlung|therapie|nimmt|einnahme|verschrieben|verordnet|krankgeschrieben|arbeitsunfähig|arzt|ärztin|klinik|mein|meine|meinem|meinen|meiner|sein|seine|seinem|seinen|seiner|ihr|ihre|ihrem|ihren|ihrer|(?:er|sie|ich)\s+(?:hat|hatte|habe|leide|wurde)|mitarbeiter(?:in)?|kolleg(?:e|in)|frau|herr|herrn|sohn|tochter|mutter|vater|mann|ehefrau|ehemann|kind|he|she|his|her|my|him|patient|diagnosed|suffers|suffering|treated|treatment|therapy|taking|takes|prescribed|history\s+of|tested|admitted|employee|colleague|wife|husband|son|daughter|mother|father)\b/i;
  function maskHealthTerms(text) {
    const parts = String(text ?? "").split(/((?<=[.!?])\s+|\n+)/);
    let prevCue = false;
    for (let i = 0; i < parts.length; i += 2) {
      const sentence = parts[i];
      const cue = !!sentence && healthPersonalCue.test(sentence);
      const sep = parts[i + 1] || "";
      const usePrev = prevCue;
      prevCue = cue && !/\n\s*\n/.test(sep);   // a blank line ends the context
      if (!sentence || !healthTermsRe.test(sentence)) { healthTermsRe.lastIndex = 0; continue; }
      healthTermsRe.lastIndex = 0;
      if (!cue && !usePrev) continue;
      parts[i] = sentence.replace(healthTermsRe, (m) => (hasTokens(m) ? m : store("HEALTH", m)));
    }
    return parts.join("");
  }

  // ── Hilfen für Sonderfälle ───────────────────────────────────────────────
  function isLikelyIpv6(v) {
    const s = String(v || "");
    const groups = s.split(":").filter(Boolean);
    if (groups.length < 3) return false;
    if (!s.includes("::") && groups.length !== 8) return false;
    if (/^\d{1,2}(?::\d{2}){1,2}$/.test(s)) return false;     // Uhrzeit
    return s.replace(/[^0-9a-f]/gi, "").length >= 6;
  }

  function ipv4Context(before) {
    return !/(?:version|ver\.?|v|build|release|node|python|chrome|firefox|edge|safari|update|patch|§|kapitel|abschnitt|section|chapter|nr\.?|no\.?)\s*$/i.test(before);
  }

  const birthCueBefore = /(?:geboren|geb\.|geburtsdatum|geburtstag|geburt|geb\.?\s*am|born|birth|birthday|dob|d\.o\.b\.)[^\n]{0,25}$/i;
  const birthCueAfter = /^[^\n]{0,15}\b(?:geboren|born|zur\s+welt|auf\s+die\s+welt)\b/i;

  function isIbanShapedAround(whole, offset, len) {
    const s = Math.max(0, offset - 12);
    const win = whole.slice(s, offset + len + 12);
    return /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){3,7}(?:[ ]?[A-Z0-9]{1,3})?\b/.test(win);
  }

  // IBAN-Längen je Land; unbekannte Länder: jede Länge 15–34, die die Prüfsumme erfüllt.
  const IBAN_LENGTHS = {
    AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22, BH: 22, BR: 29, CH: 21, CR: 22, CY: 28, CZ: 24,
    DE: 22, DK: 18, DO: 28, EE: 20, EG: 29, ES: 24, FI: 18, FO: 18, FR: 27, GB: 22, GE: 22, GI: 23, GL: 18, GR: 27,
    GT: 28, HR: 21, HU: 28, IE: 22, IL: 23, IQ: 23, IS: 26, IT: 27, JO: 30, KW: 30, KZ: 20, LB: 28, LC: 32, LI: 21,
    LT: 20, LU: 20, LV: 21, MC: 27, MD: 24, ME: 22, MK: 19, MR: 27, MT: 31, MU: 30, NL: 18, NO: 15, PK: 24, PL: 28,
    PS: 29, PT: 25, QA: 29, RO: 24, RS: 22, SA: 24, SC: 31, SE: 24, SI: 19, SK: 24, SM: 27, TN: 24, TR: 26, UA: 29,
    VA: 22, VG: 24, XK: 20,
  };
  function maskIbansByLength(text) {
    const src = String(text ?? "");
    const startRe = /(?<![A-Za-z0-9])([A-Z]{2})(\d{2})/g;
    let out = "";
    let last = 0;
    let m;
    while ((m = startRe.exec(src)) !== null) {
      if (m.index < last) continue;
      const want = IBAN_LENGTHS[m[1]];
      // Zeichen einsammeln: Buchstaben/Ziffern, dazwischen höchstens ein Leerzeichen.
      let i = m.index, compact = "", found = -1;
      while (i < src.length && compact.length < 34) {
        const ch = src[i];
        if (/[A-Za-z0-9]/.test(ch)) {
          compact += ch.toUpperCase();
          i += 1;
          const okLen = want ? compact.length === want : compact.length >= 15;
          if (okLen && !/[A-Za-z0-9]/.test(src[i] || "") && isLikelyIban(compact)) { found = i; if (want) break; }
          if (want && compact.length >= want) break;
        } else if (ch === " " && /[A-Za-z0-9]/.test(src[i + 1] || "") && compact.length >= 4) {
          i += 1;
        } else break;
      }
      if (found > 0) {
        out += src.slice(last, m.index) + store("IBAN", src.slice(m.index, found));
        last = found;
        startRe.lastIndex = found;
      }
    }
    return out + src.slice(last);
  }

  function maskBareIds(text) {
    let out = String(text ?? "");
    const lower = out.toLowerCase();
    const ssnContext = /\b(?:ssn|social\s+security)\b/.test(lower);
    const nhsContext = /\bnhs\b/.test(lower);

    out = maskWithValidator(out, px.cardBare, "CREDIT_CARD", isLikelyCardNumber);
    out = maskWithValidator(out, px.steuerIdBare, "ID", isValidSteuerId);
    out = out.replace(px.ssnBare, (m) => {
      if (hasTokens(m)) return m;
      if (isValidSsn(m) || isValidItin(m)) return store("ID", m);
      return m;
    });
    out = maskWithValidator(out, px.ninoBare, "ID", isValidNino);
    out = maskWithValidator(out, px.nhsSpaced, "ID", (v) => !/^0/.test(v) && isValidNhs(v));
    if (nhsContext) out = maskWithValidator(out, px.tenDigitBare, "ID", isValidNhs);
    if (ssnContext) out = maskWithValidator(out, px.nineDigitBare, "ID", isValidSsn);
    out = maskWithValidator(out, px.kvnrBare, "ID", isValidKvnr);
    out = maskWithValidator(out, px.deDocBare, "ID", isValidDeDocumentNumber);
    out = maskWithValidator(out, patterns.rvnrDE, "ID", isValidRvnr);
    out = maskWithValidator(out, px.ukPlate, "ID", null);
    out = maskWithValidator(out, px.mac, "ID", null);
    out = maskWithValidator(out, px.ipv6, "IP", isLikelyIpv6);
    out = maskWithContext(out, px.ipv4, "IP", (v) => !/^(?:127\.|0\.0\.0\.0$|255\.255\.255\.255$)/.test(v), { before: 16, test: (b) => ipv4Context(b) });
    return out;
  }

  function maskLabeledIdsMore(text) {
    let out = String(text ?? "");
    out = maskGroupTrim(out, px.ssnLabeled, "ID", (v) => (isValidSsn(v) || isValidItin(v) ? v : false));
    out = maskGroupTrim(out, px.itinEinLabeled, "ID", null);
    out = maskGroupTrim(out, px.ninoLabeled, "ID", null);
    out = maskGroupTrim(out, px.nhsLabeled, "ID", null);
    out = maskGroupTrim(out, px.steuerIdLabeled2, "ID", null);
    out = maskGroupTrim(out, px.kvnrLabeled, "ID", trimmedIdValidator);
    out = maskGroupTrim(out, px.driverLicense, "ID", (v) => { const t = trimIdValue(v); return /\d/.test(t) && t.length >= 5 ? t : false; });
    out = maskGroupTrim(out, px.mrnLabeled, "ID", (v) => { const t = trimIdValue(v); return /\d/.test(t) ? t : false; });
    out = maskGroupTrim(out, px.sortCode, "ACCOUNT", null);
    out = maskGroupTrim(out, px.routingNumber, "ACCOUNT", (v) => (isValidAba(v) ? v : false));
    out = maskGroupTrim(out, px.accountNumberEn, "ACCOUNT", null);
    out = maskGroupTrim(out, px.staffNumbers, "ACCOUNT", (v) => { const t = trimIdValue(v); return /\d/.test(t) ? t : false; });
    return out;
  }

  function maskMorePhones(text) {
    let out = String(text ?? "");
    out = maskWithValidator(out, px.phoneZeroInBrackets, "PHONE", (v) => digitsOnly(v).length >= 8);
    out = maskWithValidator(out, px.phoneBracketArea, "PHONE", (v) => { const d = digitsOnly(v); return d.length >= 7 && d.length <= 15; });
    out = maskWithValidator(out, px.phoneNanp, "PHONE", (v) => {
      const d = digitsOnly(v);
      return d.length === 10 || (d.length === 11 && d[0] === "1");
    });
    return out;
  }

  function maskMoreAddresses(text) {
    let out = String(text ?? "");
    const streetStop = /^(?:Am|Im|In der|Zum|Zur)[ \t]+(?:Jahr|Jahre|Monat|Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag|Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|Kapitel|Abschnitt|Artikel|Absatz|Punkt|Seite|Folge|Teil|Schritt|Rahmen|Vergleich|Moment|Ende|Anfang|Wochenende|Tag|Termin|Durchschnitt|Prinzip|Grunde|Rang|Platz|Level|Stufe)\b/;
    out = maskWithValidator(out, px.streetPrefixed, "ADDRESS", (v) => !streetStop.test(v) && !/\b(?:19|20)\d{2}$/.test(v));
    out = maskWithValidator(out, px.streetEn, "ADDRESS", (v) => {
      const words = v.split(/[ \t]+/).slice(1, -1).filter((w) => !/^(?:NW|NE|SW|SE|N|S|E|W)$/.test(w));
      return words.length > 0 && words.every((w) => !isNameBlockWord(w));
    });
    out = maskWithValidator(out, px.ukPostcode, "ADDRESS", null);
    out = maskWithValidator(out, px.usStateZip, "ADDRESS", null);
    out = maskGroupTrim(out, px.zipLabeled, "ADDRESS", null);
    return out;
  }

  const familyNameRe = /\b(?:Familie|Fam\.|Eheleute|Geschwister|[Tt]he\s+family|[Ff]amily)\s+([\p{Lu}][\p{L}\p{M}'\-]{1,30})(?![\p{L}\p{M}'\-])/gu;
  // Vornamen, die auch gewöhnliche Wörter, Orte oder Produkte sind: allein
  // stehend nicht maskieren.
  const ambiguousGivenNames = new Set((
    "rose iris erika kai tara marina ernst roman milan jan robin mason miles dean lee rob oscar jack ben christian " +
    "florence victoria sofia grace stella hazel violet amber jade lily lilly poppy holly daisy olive frank jean per " +
    "till leo harper carter julia pascal ruby elisa mark august maria paris lena mio"
  ).split(/\s+/));
  const singleNameRe = /(?<![\p{L}\p{M}'\-.@_\/])([\p{Lu}][\p{Ll}\p{M}'\-]{2,20})(?![\p{L}\p{M}'\-@_\/]|[ \t]+[\p{Lu}][\p{L}])/gu;
  function maskSingleGivenNames(text) {
    return String(text ?? "").replace(singleNameRe, (m, w, offset, whole) => {
      if (!isKnownGivenName(w) || ambiguousGivenNames.has(w.toLowerCase()) || isNameBlockWord(w)) return m;
      if (/[\p{Lu}][\p{L}]*[ \t]+$/u.test(whole.slice(Math.max(0, offset - 30), offset)) && !/[.!?:;,\n][ \t]*[\p{Lu}][\p{L}]*[ \t]+$/u.test(whole.slice(Math.max(0, offset - 30), offset))) return m;
      return store("PERSON", w);
    });
  }

  function maskMorePersons(text) {
    let out = String(text ?? "");
    out = maskGroupTrim(out, familyNameRe, "PERSON", (v) => (isNameShaped(v) && !isNameBlockWord(v) ? v : false));
    out = out.split("\n").map((line) => (isTitleCaseLine(line) ? line : maskGroupTrim(line, roleNameRe, "PERSON", (v) => {
      // Höchstens bis zum ersten Wort, das kein Name ist.
      const words = normalizeName(v).split(/[ \t]+/);
      const keep = [];
      for (const w of words) { if (!isNameShaped(w) || isNameBlockWord(w)) break; keep.push(w); }
      if (!keep.length) return false;
      const name = keep.join(" ");
      return isLikelyRoleName(name) ? name : false;
    }))).join("\n");
    out = maskGroupTrim(out, lowercaseSalutationRe, "PERSON", (v) => (isLikelyLowercaseSurname(v) ? v : false));
    return out;
  }

  function maskMoreOrganizations(text) {
    let out = String(text ?? "");
    out = maskWithValidator(out, orgLegalFormMore, "ORG", isLikelyOrgCandidate);
    out = maskWithValidator(out, orgPartner, "ORG", isLikelyOrgCandidate);
    out = maskWithValidator(out, orgPrefixed, "ORG", (v) => !hasTokens(v));
    out = maskWithValidator(out, orgIndustryDe, "ORG", isLikelyOrgCandidate);
    out = maskWithValidator(out, orgIndustryEn, "ORG", isLikelyOrgCandidate);
    out = maskWithValidator(out, orgTradeCompound, "ORG", (v) => isLikelyOrgCandidate(v) && !isKnownGivenName(v.split(/[ \t]+/)[0]));
    return out;
  }

  function maskBirthDates(text) {
    let out = String(text ?? "");
    const test = (b, a) => birthCueBefore.test(b) || birthCueAfter.test(a);
    out = maskWithContext(out, px.dateTextDe, "DATE", null, { before: 40, after: 20, test });
    out = maskWithContext(out, px.dateTextEn, "DATE", null, { before: 40, after: 20, test });
    out = maskWithContext(out, px.dateNumeric, "DATE", null, { before: 40, after: 20, test });
    return out;
  }

  function maskLocal(text) {
    let out = String(text ?? "");

    out = maskDirectSecrets(out);
    out = maskCredentialContexts(out);

    out = maskWithValidator(out, patterns.email, "EMAIL");
    out = maskWithGroupValidated(out, patterns.multilineEmailLabel, "EMAIL", null, 1);

    // Multi-line label/value blocks (label on one line, value on next). Run
    // before single-line context patterns and before phone/IBAN, so a value
    // that follows a clear label is captured even if its format is ambiguous.
    // Order matters: STRICT formats (IBAN/BIC/VAT/date) must run before
    // permissive ones (customer ID), otherwise "Kundennummer\nDatum\n…" lets
    // "Datum" itself look like a customer-number value.
    out = maskWithGroupValidated(out, patterns.multilineIbanLabel, "IBAN", isLikelyIban, 1);
    out = maskWithGroupValidated(out, patterns.multilineBicLabel, "ID", isLikelyBic, 1);
    out = maskWithGroupValidated(out, patterns.multilineVatLabel, "ID", null, 1);
    out = maskWithGroupValidated(out, patterns.multilineTaxNumberLabel, "ID", null, 1);
    out = maskWithGroupValidated(out, patterns.multilineDateLabel, "DATE", null, 1);
    out = maskWithGroupValidated(out, patterns.multilinePhoneLabel, "PHONE", isLikelyPhone, 1);
    out = maskWithGroupValidated(out, patterns.multilineCustomerLabel, "ACCOUNT", isLikelyAccountValue, 1);

    out = maskLabeledIdsMore(out);

    out = maskWithGroupValidated(out, patterns.taxIdContext, "ID", null, 1);
    out = maskWithGroupValidated(out, patterns.accountContext, "ACCOUNT", isLikelyAccountValue, 1);
    out = maskWithGroupValidated(out, patterns.taxIdContextExtra, "ID", null, 1);
    out = maskWithGroupValidated(out, patterns.accountContextExtra, "ACCOUNT", isLikelyAccountValue, 1);
    out = maskWithGroupValidated(out, patterns.steuerNummerContext, "ID", null, 1);

    // IBAN BEFORE phone — otherwise the phone regex steals digit groups inside
    // an IBAN (e.g., "DE66 6145 0050 0110 0074 67" → phone match on the tail).
    out = maskIbansByLength(out);
    out = maskWithGroupValidated(out, patterns.ibanContext, "IBAN", isLikelyIban, 1);
    out = maskWithValidator(out, patterns.ibanDE, "IBAN", isLikelyIban);
    out = maskWithValidator(out, patterns.iban, "IBAN", isLikelyIban);
    out = maskWithValidator(out, patterns.ibanLoose, "IBAN", isLikelyIban);
    out = maskWithGroupValidated(out, patterns.ibanContextExtra, "IBAN", isLikelyIban, 1);

    // Prüfsummen-IDs, Kreditkarten, MAC/IP vor den Telefonmustern, damit
    // diese keine Ziffernfolgen daraus stehlen.
    out = maskBareIds(out);

    out = maskWithValidator(out, patterns.vatIdUnconditional, "ID");
    out = maskWithGroupValidated(out, patterns.bicContext, "ID", isLikelyBic, 1);
    out = maskWithValidator(out, patterns.bicUnconditional, "ID", isLikelyUnlabeledBic);

    out = maskMorePhones(out);
    out = maskWithGroupValidated(out, patterns.phoneContext, "PHONE", isLikelyPhone, 1);
    out = maskWithGroupValidated(out, patterns.phoneContextSuffix, "PHONE", isLikelyPhone, 1);
    out = maskWithValidator(out, patterns.phoneIntl, "PHONE", isLikelyPhone);
    // Nicht in IBAN-förmigen Ziffernblöcken (z. B. eine IBAN mit Tippfehler).
    const notInIban = { test: (b, a, whole, off, len) => !isIbanShapedAround(whole, off, len) };
    out = maskWithContext(out, patterns.phoneLoose, "PHONE", isLikelyPhone, notInIban);
    out = maskWithGroupValidated(out, patterns.phoneContextExtra, "PHONE", isLikelyPhone, 1);
    out = maskWithGroupValidated(out, patterns.phoneContextSuffixExtra, "PHONE", isLikelyPhone, 1);
    out = maskWithContext(out, patterns.phoneIntlExtra, "PHONE", (v) => isLikelyPhone(v.trim()), notInIban);

    out = maskWithGroupValidated(out, patterns.ipContext, "IP", null, 1);
    out = maskWithGroupValidated(out, patterns.ipContextExtra, "IP", null, 1);
    out = maskWithValidator(out, patterns.gps, "GPS");

    out = maskMoreAddresses(out);
    out = maskWithValidator(out, patterns.addressStreet, "ADDRESS");
    out = maskWithValidator(out, patterns.addressStreetCompound, "ADDRESS");
    out = maskWithValidator(out, patterns.addressPostalCity, "ADDRESS");
    out = maskWithValidator(out, patterns.addressStreetExtra, "ADDRESS");
    out = maskWithValidator(out, patterns.addressStreetNumberFirstExtra, "ADDRESS");
    out = maskWithGroupValidated(out, patterns.addressLineLabelExtra, "ADDRESS", null, 1);
    out = maskWithValidator(out, patterns.addressPostalCityExtra, "ADDRESS");

    out = maskWithGroupValidated(out, patterns.personLineLabelExtra, "PERSON", isLikelyPersonName, 1);
    out = maskWithGroupValidated(out, patterns.personContextStrong, "PERSON", isLikelyPersonName, 1);
    out = maskWithGroupValidated(out, patterns.personLabelOnly, "PERSON", isLikelyPersonName, 1);
    out = maskWithGroupValidated(out, patterns.personSalutation, "PERSON", isLikelyPersonName, 1);
    out = maskWithGroupValidated(out, patterns.mailGreetingName, "PERSON", isLikelyPersonName, 1);
    out = maskWithGroupValidated(out, patterns.personContextStrongExtra, "PERSON", isLikelyPersonName, 1);
    out = maskWithGroupValidated(out, patterns.personLabelOnlyExtra, "PERSON", isLikelyPersonName, 1);
    out = maskWithGroupValidated(out, patterns.personSalutationExtra, "PERSON", isLikelyPersonName, 1);
    out = maskWithGroupValidated(out, patterns.mailGreetingNameExtra, "PERSON", isLikelyPersonName, 1);

    // Organizations first so corporate names ("Werkmann GmbH") are removed
    // from the candidate pool before the gazetteer scans for person names.
    out = maskOrganizationNames(out);
    out = maskMoreOrganizations(out);
    out = maskMorePersons(out);

    // Gazetteer-anchored detection: a known given name followed by a
    // capitalized surname, or any capitalized word followed by a German-style
    // surname suffix (-mann, -müller, -bauer, …, -son, -sen).
    out = maskGazetteerNames(out);

    out = maskStoredPersonAliases(out);
    out = maskSingleGivenNames(out);
    out = maskLinewiseBusinessText(out);
    out = maskSignatureNames(out);

    out = maskBirthDates(out);
    out = maskWithGroupValidated(out, patterns.birthdateContext, "DATE", null, 1);
    out = maskWithGroupValidated(out, patterns.dateContext, "DATE", null, 1);
    out = maskWithGroupValidated(out, patterns.birthdateContextExtra, "DATE", null, 1);
    out = maskWithGroupValidated(out, patterns.dateContextExtra, "DATE", null, 1);
    out = maskWithGroupValidated(out, patterns.compoundDateLabelInline, "DATE", null, 1);

    out = maskGroupTrim(out, patterns.idContext, "ID", trimmedIdValidator);
    out = maskGroupTrim(out, patterns.passportContext, "ID", trimmedIdValidator);
    out = maskGroupTrim(out, patterns.insuranceContext, "ID", trimmedIdValidator);
    out = maskGroupTrim(out, patterns.idContextExtra, "ID", trimmedIdValidator);
    out = maskGroupTrim(out, patterns.passportContextExtra, "ID", trimmedIdValidator);
    out = maskGroupTrim(out, patterns.insuranceContextExtra, "ID", trimmedIdValidator);

    // ─── Branchen-IDs: Kanzleien, Versicherungen, Klinik, Polizei ─────────
    // Order matters: labeled variants first (need their context), then
    // standalone (validators guard against false positives). All sit *after*
    // IBAN / phone / national-ID blocks so we don't steal their captures.
    out = maskWithGroupValidated(out, patterns.schadennummer, "ID", isLikelyId, 1);
    out = maskWithGroupValidated(out, patterns.aufnahmeNr, "ID", isLikelyId, 1);
    out = maskWithGroupValidated(out, patterns.tagebuchNr, "ID", isLikelyId, 1);
    out = maskWithGroupValidated(out, patterns.rvnrLabeled, "ID", isLikelyRvnr, 1);
    out = maskWithGroupValidated(out, patterns.aktenzeichenLabeled, "ID", (v) => /\d/.test(v), 1);
    out = maskWithGroupValidated(out, patterns.icd10Labeled, "HEALTH", isLikelyIcd10, 1);
    out = maskWithGroupValidated(out, patterns.handelsregister, "ID", isLikelyHrb, 1);
    out = maskWithValidator(out, patterns.aktenzeichenDE, "ID", isLikelyAktenzeichen);
    out = maskWithGroupValidated(out, patterns.kfzDE, "ID", isLikelyKfz, 1);
    out = maskWithGroupValidated(out, patterns.vin, "ID", isLikelyVin, 1);
    out = maskWithGroupValidated(out, patterns.icd10Standalone, "HEALTH", isLikelyIcd10, 1);
    out = maskWithGroupValidated(out, patterns.rvnrDE, "ID", isLikelyRvnr, 1);

    out = maskWithGroupValidated(out, patterns.creditCardContext, "CREDIT_CARD", luhnValid, 1);
    out = maskWithValidator(out, patterns.creditCardLoose, "CREDIT_CARD", luhnValid);
    out = maskWithGroupValidated(out, patterns.creditCardContextExtra, "CREDIT_CARD", luhnValid, 1);

    out = maskWithGroupValidated(out, patterns.healthContext, "HEALTH", null, 1);
    out = maskWithGroupValidated(out, patterns.healthDiagnosisLine, "HEALTH", null, 1);
    out = maskWithGroupValidated(out, patterns.healthDoctorFound, "HEALTH", null, 1);
    out = maskWithGroupValidated(out, patterns.healthSuffersFrom, "HEALTH", null, 1);
    out = maskWithGroupValidated(out, patterns.healthContextExtra, "HEALTH", null, 1);
    out = maskWithGroupValidated(out, patterns.healthDiagnosisLineExtra, "HEALTH", null, 1);
    out = maskWithGroupValidated(out, patterns.healthDoctorFoundExtra, "HEALTH", null, 1);
    out = maskWithGroupValidated(out, patterns.healthSuffersFromExtra, "HEALTH", null, 1);
    out = maskHealthTerms(out);

    out = maskCredentialContexts(out);

    return out;
  }

  async function maskAsync(text) {
    return maskLocal(text);
  }

  function mask(text) {
    return maskLocal(text);
  }

  function unmask(text) {
    if (state.config.historyLimit <= 0) return String(text ?? "");

    let out = String(text ?? "");
    for (const [t, val] of Object.entries(state.history)) {
      out = out.split(t).join(val);
    }
    return out;
  }

  function countMasked() {
    return Object.keys(state.map).length;
  }

  function canUnmask() {
    return state.config.historyLimit > 0;
  }

  window.PII_AUTO = {
    state,
    mask,
    maskAsync,
    unmask,
    resetMap,
    countMasked,
    hasTokens,
    canUnmask,
    configure
  };
})();
