export async function copyText(
  text,
  {
    navigatorImpl = navigator,
    documentImpl = document,
  } = {},
) {
  if (navigatorImpl.clipboard?.writeText) {
    await navigatorImpl.clipboard.writeText(text);
    return;
  }

  const input = documentImpl.createElement("textarea");
  input.value = text;
  input.setAttribute("readonly", "");
  input.style.position = "fixed";
  input.style.opacity = "0";
  documentImpl.body.append(input);
  input.select();
  const copied = documentImpl.execCommand("copy");
  input.remove();

  if (!copied) {
    throw new Error("Copy failed.");
  }
}
