// Switches for the Dev Tools page.

/**
 * Shows the Compile Rust tab. Off: production deploys without the compile backend
 * (`enableCompile=false`), and the IDE tab covers writing and building contracts.
 * The tab's code, `compileRust` and the backend `/compile` endpoint are all kept;
 * set this to true to bring the tab back. While it is off, `?mode=compile` opens the IDE.
 */
export const SHOW_COMPILE_TAB = false;
