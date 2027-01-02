/** Copying the command, and the visitor's own system first. */
const SAID_MS = 1800;

async function copy(button: HTMLButtonElement): Promise<void> {
  const code = button.parentElement?.querySelector("code");
  if (!code) return;
  const isCopied = await navigator.clipboard.writeText(code.textContent).then(() => true, () => false);
  // Without the clipboard's permission the text is at least ready for ⌘C.
  if (!isCopied) window.getSelection()?.selectAllChildren(code);
  button.textContent = isCopied ? "Copied" : "Selected";
  setTimeout(() => {
    button.textContent = "Copy";
  }, SAID_MS);
}

export function wireInstall(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) button.addEventListener("click", () => void copy(button));
  if (navigator.userAgent.includes("Windows")) {
    const windows = document.querySelector('.way[data-system="Windows"]');
    windows?.parentElement?.prepend(windows);
  }
}
