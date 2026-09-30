/* Lets a side-effect `import "./x.css"` typecheck under
   `noUncheckedSideEffectImports`; the host bundler handles the file. */
declare module '*.css';
