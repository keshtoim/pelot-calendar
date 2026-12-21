export function requestDecision(
  message: string,
  action: string,
  withInput = false,
): Promise<string | null> {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.setAttribute("aria-label", message);
    const form = document.createElement("form");
    form.method = "dialog";
    const heading = document.createElement("h2");
    heading.textContent = message;
    form.append(heading);
    const field = document.createElement("input");
    field.setAttribute("aria-label", message);
    field.required = true;
    field.autofocus = true;
    if (withInput) form.append(field);
    const footer = document.createElement("footer"),
      cancel = document.createElement("button"),
      submit = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Отмена";
    cancel.onclick = () => dialog.close();
    submit.className = "primary";
    submit.value = "ok";
    submit.textContent = action;
    footer.append(cancel, submit);
    form.append(footer);
    dialog.append(form);
    document.body.append(dialog);
    dialog.onclose = () => {
      resolve(
        dialog.returnValue === "ok"
          ? withInput
            ? field.value.trim()
            : "ok"
          : null,
      );
      dialog.remove();
    };
    dialog.showModal();
  });
}
