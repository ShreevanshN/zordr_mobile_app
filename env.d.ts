/// <reference types="nativewind/types" />

// Allow side-effect imports of CSS files (e.g. `import '../global.css'`).
// These are handled by Metro/NativeWind at build time; this just satisfies TS.
declare module '*.css';
