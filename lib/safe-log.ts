export function logApiEvent(
  route: string,
  status: number,
  extra?: { formCode?: string },
) {
  const parts = [`route=${route}`, `status=${status}`];
  if (extra?.formCode) parts.push(`form=${extra.formCode}`);
  console.info(parts.join(" "));
}
