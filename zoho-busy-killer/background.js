// background.js is intentionally minimal.
// content.js is already injected via manifest content_scripts on all pages.
// No redundant scripting.executeScript needed here — that was causing
// double injection and slowing down every page load.
//
// If you ever need to trigger content.js manually (e.g., on a button click
// from a popup), you can add that logic here. For now, the manifest handles it.
