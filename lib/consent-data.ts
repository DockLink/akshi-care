import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";

export type ConsentForm = {
  code: string;
  label: string;
  isSample: boolean;
};

export type ConsentFormTexts = {
  en: string;
  si: string;
  ta: string;
};

export type ConsentFormDetails = {
  form: ConsentForm;
  texts: ConsentFormTexts;
};

export type CreateConsentFormInput = {
  label: string;
  texts: ConsentFormTexts;
};

export type ConsentFormFieldErrors = {
  label?: string;
  en?: string;
  si?: string;
  ta?: string;
};

export type CreateConsentFormResult =
  | { status: "created"; form: ConsentForm }
  | { status: "invalid"; errors: ConsentFormFieldErrors };

export type UpdateConsentFormResult =
  | { status: "updated"; form: ConsentForm }
  | { status: "invalid"; errors: ConsentFormFieldErrors }
  | { status: "notFound" }
  | { status: "readOnly" };

type ConsentCatalog = {
  forms: ConsentForm[];
  labelOverrides: Record<string, string>;
};

const builtInForms: readonly ConsentForm[] = [
  { code: "cataract", label: "Cataract surgery consent", isSample: false },
  {
    code: "sample-a",
    label: "Sample form, not for patient use",
    isSample: true,
  },
  {
    code: "sample-b",
    label: "Sample form, not for patient use",
    isSample: true,
  },
];

const supportedLanguages = ["en", "si", "ta"] as const;
const reservedCodes = new Set(builtInForms.map((form) => form.code));
const formCodePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const maxLabelLength = 120;
const maxTextLength = 100_000;

type ConsentTextResult =
  | { status: "formNotFound" }
  | { status: "unsupportedLanguage" }
  | { status: "unavailable" }
  | { status: "available"; text: string; canSubmit: boolean };

let writeChain: Promise<unknown> = Promise.resolve();

function isSampleFormEnabled() {
  return process.env.NODE_ENV !== "production";
}

function isMissingFileError(error: unknown): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    error.code === "ENOENT"
  );
}

function consentRoot() {
  return resolve(process.cwd(), "content", "consent");
}

function addedCatalogPath() {
  return join(consentRoot(), "added-forms.json");
}

function isSafeFormCode(code: string) {
  return formCodePattern.test(code);
}

function formDirectory(code: string) {
  if (!isSafeFormCode(code)) {
    throw new Error("Unsafe consent form code.");
  }
  const directory = resolve(consentRoot(), code);
  const root = consentRoot();
  if (directory !== root && !directory.startsWith(`${root}${sep}`)) {
    throw new Error("Consent form path escaped the content directory.");
  }
  return directory;
}

function isConsentForm(value: unknown): value is ConsentForm {
  return (
    typeof value === "object" &&
    value !== null &&
    "code" in value &&
    typeof value.code === "string" &&
    isSafeFormCode(value.code) &&
    "label" in value &&
    typeof value.label === "string" &&
    value.label.trim().length > 0 &&
    "isSample" in value &&
    value.isSample === false
  );
}

function parseLabelOverrides(value: unknown): Record<string, string> {
  if (typeof value !== "object" || value === null) return {};
  if (!("labelOverrides" in value) || value.labelOverrides == null) return {};
  if (typeof value.labelOverrides !== "object" || Array.isArray(value.labelOverrides)) {
    throw new Error("Added consent form catalog was invalid.");
  }

  const overrides: Record<string, string> = {};
  for (const [code, label] of Object.entries(value.labelOverrides)) {
    if (!reservedCodes.has(code) || typeof label !== "string") continue;
    const trimmed = label.trim();
    if (!trimmed || trimmed.length > maxLabelLength) continue;
    overrides[code] = trimmed;
  }
  return overrides;
}

function parseAddedCatalog(value: unknown): ConsentCatalog {
  if (
    typeof value !== "object" ||
    value === null ||
    !("forms" in value) ||
    !Array.isArray(value.forms)
  ) {
    throw new Error("Added consent form catalog was invalid.");
  }

  const forms: ConsentForm[] = [];
  const seen = new Set<string>();
  for (const entry of value.forms) {
    if (!isConsentForm(entry) || reservedCodes.has(entry.code) || seen.has(entry.code)) {
      continue;
    }
    seen.add(entry.code);
    forms.push({
      code: entry.code,
      label: entry.label.trim(),
      isSample: false,
    });
  }

  return {
    forms,
    labelOverrides: parseLabelOverrides(value),
  };
}

async function readCatalog(): Promise<ConsentCatalog> {
  try {
    const raw = await readFile(addedCatalogPath(), "utf8");
    return parseAddedCatalog(JSON.parse(raw) as unknown);
  } catch (error) {
    if (isMissingFileError(error)) return { forms: [], labelOverrides: {} };
    throw error;
  }
}

function withWriteLock<T>(operation: () => Promise<T>): Promise<T> {
  const run = writeChain.then(operation, operation);
  writeChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function catalogPayload(catalog: ConsentCatalog) {
  if (Object.keys(catalog.labelOverrides).length === 0) {
    return { forms: catalog.forms };
  }
  return {
    forms: catalog.forms,
    labelOverrides: catalog.labelOverrides,
  };
}

async function writeCatalog(catalog: ConsentCatalog) {
  await writeFile(
    addedCatalogPath(),
    `${JSON.stringify(catalogPayload(catalog), null, 2)}\n`,
    "utf8",
  );
}

function applyLabelOverride(form: ConsentForm, overrides: Record<string, string>): ConsentForm {
  const override = overrides[form.code];
  return override ? { ...form, label: override } : form;
}

function slugifyLabel(label: string) {
  const slug = label
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return slug || "consent-form";
}

function uniqueFormCode(base: string, taken: Set<string>) {
  if (!taken.has(base)) return base;
  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

function validateFormInput(input: CreateConsentFormInput): ConsentFormFieldErrors {
  const errors: ConsentFormFieldErrors = {};
  const label = input.label.trim();
  if (!label) errors.label = "Enter a form name.";
  else if (label.length > maxLabelLength) {
    errors.label = `Form name must be ${maxLabelLength} characters or fewer.`;
  }

  for (const language of supportedLanguages) {
    const text = input.texts[language];
    if (typeof text !== "string" || text.trim().length === 0) {
      errors[language] = `Enter the ${language === "en" ? "English" : language === "si" ? "Sinhala" : "Tamil"} consent text.`;
    } else if (text.length > maxTextLength) {
      errors[language] = "Consent text is too long.";
    }
  }

  return errors;
}

async function readConsentTexts(code: string): Promise<ConsentFormTexts> {
  const directory = formDirectory(code);
  const texts = { en: "", si: "", ta: "" } satisfies ConsentFormTexts;

  for (const language of supportedLanguages) {
    try {
      texts[language] = await readFile(join(directory, `${language}.md`), "utf8");
    } catch (error) {
      if (!isMissingFileError(error)) throw error;
    }
  }

  return texts;
}

async function writeConsentTexts(code: string, texts: ConsentFormTexts) {
  const directory = formDirectory(code);
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, "en.md"), texts.en, "utf8");
  await writeFile(join(directory, "si.md"), texts.si, "utf8");
  await writeFile(join(directory, "ta.md"), texts.ta, "utf8");
}

export async function listConsentForms() {
  const catalog = await readCatalog();
  return [
    ...builtInForms
      .filter((form) => !form.isSample || isSampleFormEnabled())
      .map((form) => applyLabelOverride(form, catalog.labelOverrides)),
    ...catalog.forms,
  ];
}

export async function getConsentForm(code: string): Promise<ConsentForm | null> {
  if (!isSafeFormCode(code)) return null;
  const catalog = await readCatalog();
  const builtIn = builtInForms.find((entry) => entry.code === code);
  if (builtIn) {
    if (builtIn.isSample && !isSampleFormEnabled()) return null;
    return applyLabelOverride(builtIn, catalog.labelOverrides);
  }

  return catalog.forms.find((entry) => entry.code === code) ?? null;
}

export async function getConsentFormDetails(
  code: string,
): Promise<ConsentFormDetails | null> {
  const form = await getConsentForm(code);
  if (!form) return null;
  return { form, texts: await readConsentTexts(form.code) };
}

export async function getConsentText(
  formCode: string,
  language: string,
): Promise<ConsentTextResult> {
  const form = await getConsentForm(formCode);
  if (!form) return { status: "formNotFound" };
  if (!supportedLanguages.some((entry) => entry === language)) {
    return { status: "unsupportedLanguage" };
  }

  const filePath = join(formDirectory(form.code), `${language}.md`);

  try {
    const text = await readFile(filePath, "utf8");
    if (text.trim().length === 0) return { status: "unavailable" };
    return { status: "available", text, canSubmit: !form.isSample };
  } catch (error) {
    if (isMissingFileError(error)) return { status: "unavailable" };
    throw error;
  }
}

export async function createConsentForm(
  input: CreateConsentFormInput,
): Promise<CreateConsentFormResult> {
  const errors = validateFormInput(input);
  if (Object.keys(errors).length > 0) {
    return { status: "invalid", errors };
  }

  const label = input.label.trim();
  const texts: ConsentFormTexts = {
    en: input.texts.en,
    si: input.texts.si,
    ta: input.texts.ta,
  };

  return withWriteLock(async () => {
    const catalog = await readCatalog();
    const taken = new Set<string>([
      ...reservedCodes,
      ...catalog.forms.map((form) => form.code),
    ]);
    const code = uniqueFormCode(slugifyLabel(label), taken);

    await writeConsentTexts(code, texts);

    const form: ConsentForm = { code, label, isSample: false };
    await writeCatalog({
      forms: [...catalog.forms, form],
      labelOverrides: catalog.labelOverrides,
    });
    return { status: "created", form };
  });
}

export async function updateConsentForm(
  code: string,
  input: CreateConsentFormInput,
): Promise<UpdateConsentFormResult> {
  const errors = validateFormInput(input);
  if (Object.keys(errors).length > 0) {
    return { status: "invalid", errors };
  }

  const label = input.label.trim();
  const texts: ConsentFormTexts = {
    en: input.texts.en,
    si: input.texts.si,
    ta: input.texts.ta,
  };

  return withWriteLock(async () => {
    const form = await getConsentForm(code);
    if (!form) return { status: "notFound" };
    if (form.isSample) return { status: "readOnly" };

    await writeConsentTexts(form.code, texts);

    const catalog = await readCatalog();
    if (reservedCodes.has(form.code)) {
      const builtIn = builtInForms.find((entry) => entry.code === form.code);
      const nextOverrides = { ...catalog.labelOverrides };
      if (!builtIn || label === builtIn.label) {
        delete nextOverrides[form.code];
      } else {
        nextOverrides[form.code] = label;
      }
      await writeCatalog({
        forms: catalog.forms,
        labelOverrides: nextOverrides,
      });
      return {
        status: "updated",
        form: { ...form, label },
      };
    }

    const nextForms = catalog.forms.map((entry) =>
      entry.code === form.code ? { ...entry, label } : entry,
    );
    await writeCatalog({
      forms: nextForms,
      labelOverrides: catalog.labelOverrides,
    });
    return {
      status: "updated",
      form: { code: form.code, label, isSample: false },
    };
  });
}
