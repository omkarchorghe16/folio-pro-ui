---
applyTo: "src/**/*.{html,ts}"
---

<!-- Managed by dev-standards (stacks/angular/instructions/angular-html-templates.instructions.md). Edit it in https://github.com/omkarchorghe16/dev-standards and run sync.sh; local edits are overwritten. -->

# HTML and templates

- Semantic elements first: `header`, `nav`, `main`, `section`, `h1`-`h6` in order (one `h1` per page), `button` for
  actions, `a` for navigation. No clickable `div` or `span`.
- Forms: a real `<form>` with `(ngSubmit)`; every input has a `<label>` and a suitable `type` and `autocomplete`;
  the submit button is `type="submit"`, every other button `type="button"`. Show the field's error beside it and
  disable submit while saving.
- Tables are for tabular data only: a caption (may be visually hidden), `th` with `scope`, the first column as row
  header.
- Dialogs use the native `<dialog>` (`showModal`) through one shared component: labelled by its heading, Escape
  closes it, a backdrop click only when it lands on the backdrop, nothing closes while saving. Focus moves with a
  directive, not `autofocus`.
- Errors are announced with `role="alert"`, status and empty states with `role="status"`.
- Icon-only buttons have `aria-label` and `title`; decorative icons are `aria-hidden="true"`.
- A mouse-only shortcut (drag, backdrop) also works from the keyboard another way.
- Templates hold no logic beyond conditions and loops: compute in the component or a pure function, format with a
  pipe. Do not bind untrusted text as HTML.
- Every page route has a `title`.
