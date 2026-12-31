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

function parseAddedCatalog(value: unknown): ConsentForm[] {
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
  return forms;
}

async function readAddedForms(): Promise<ConsentForm[]> {
  try {
    const raw = await readFile(addedCatalogPath(), "utf8");
    return parseAddedCatalog(JSON.parse(raw) as unknown);
  } catch (error) {
    if (isMissingFileError(error)) return [];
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

function validateCreateInput(input: CreateConsentFormInput): ConsentFormFieldErrors {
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

export async function listConsentForms() {
  const addedForms = await readAddedForms();
  return [
    ...builtInForms.filter((form) => !form.isSample || isSampleFormEnabled()),
    ...addedForms,
  ];
}

export async function getConsentForm(code: string): Promise<ConsentForm | null> {
  if (!isSafeFormCode(code)) return null;
  const builtIn = builtInForms.find((entry) => entry.code === code);
  if (builtIn) {
    if (builtIn.isSample && !isSampleFormEnabled()) return null;
    return builtIn;
  }

  const addedForms = await readAddedForms();
  return addedForms.find((entry) => entry.code === code) ?? null;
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
  const errors = validateCreateInput(input);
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
    const addedForms = await readAddedForms();
    const taken = new Set<string>([
      ...reservedCodes,
      ...addedForms.map((form) => form.code),
    ]);
    const code = uniqueFormCode(slugifyLabel(label), taken);
    const directory = formDirectory(code);

    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, "en.md"), texts.en, "utf8");
    await writeFile(join(directory, "si.md"), texts.si, "utf8");
    await writeFile(join(directory, "ta.md"), texts.ta, "utf8");

    const form: ConsentForm = { code, label, isSample: false };
    const nextCatalog = { forms: [...addedForms, form] };
    await writeFile(
      addedCatalogPath(),
      `${JSON.stringify(nextCatalog, null, 2)}\n`,
      "utf8",
    );
    return { status: "created", form };
  });
}
