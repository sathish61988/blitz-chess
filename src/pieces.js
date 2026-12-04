// Multi-Layered 3D-Shaded Sculpted Staunton SVG Pieces
(function (global) {
  "use strict";

  let uidCounter = 0;

  function buildPieceSvg(piece) {
    if (!piece) return "";
    const isWhite = piece === piece.toUpperCase();
    const type = piece.toLowerCase();
    const id = ++uidCounter;

    const gradId = `pzBody_${id}`;
    const rimId = `pzRim_${id}`;
    const specId = `pzSpec_${id}`;

    const defs = isWhite
      ? `
        <defs>
          <radialGradient id="${gradId}" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="48%" stop-color="#f1f5f9"/>
            <stop offset="82%" stop-color="#cbd5e1"/>
            <stop offset="100%" stop-color="#94a3b8"/>
          </radialGradient>
          <linearGradient id="${rimId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fef9c3"/>
            <stop offset="50%" stop-color="#475569"/>
            <stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
          <radialGradient id="${specId}" cx="32%" cy="24%" r="45%">
            <stop offset="0%" stop-color="rgba(255,255,255,0.95)"/>
            <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
          </radialGradient>
        </defs>
      `
      : `
        <defs>
          <radialGradient id="${gradId}" cx="35%" cy="28%" r="74%">
            <stop offset="0%" stop-color="#475569"/>
            <stop offset="42%" stop-color="#1e293b"/>
            <stop offset="80%" stop-color="#0f172a"/>
            <stop offset="100%" stop-color="#020617"/>
          </radialGradient>
          <linearGradient id="${rimId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fcd34d" stop-opacity="0.85"/>
            <stop offset="45%" stop-color="#94a3b8" stop-opacity="0.65"/>
            <stop offset="100%" stop-color="#020617"/>
          </linearGradient>
          <radialGradient id="${specId}" cx="32%" cy="24%" r="45%">
            <stop offset="0%" stop-color="rgba(255,255,255,0.42)"/>
            <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
          </radialGradient>
        </defs>
      `;

    const fill = `url(#${gradId})`;
    const stroke = `url(#${rimId})`;
    const spec = `url(#${specId})`;
    const accent = isWhite ? "#94a3b8" : "#d4a64a";
    const sw = isWhite ? "1.6" : "1.4";

    const contactShadow = `<ellipse cx="22.5" cy="39.5" rx="12.5" ry="2.8" fill="rgba(0,0,0,0.48)"/>`;

    let body = "";
    if (type === "p") {
      body = `
        <circle cx="22.5" cy="13.2" r="4.9" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <circle cx="21" cy="11.5" r="2.2" fill="${spec}"/>
        <path d="M16.2 22.5c0-3.3 2.8-5.6 6.3-5.6s6.3 2.3 6.3 5.6c0 2.1-1.3 3.7-2.6 4.7l2.9 7.8H15.9l2.9-7.8c-1.3-1-2.6-2.6-2.6-4.7z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <ellipse cx="22.5" cy="19.5" rx="4.2" ry="1.2" fill="none" stroke="${accent}" stroke-width="1"/>
        <rect x="12.2" y="34.8" width="20.6" height="4.4" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
    } else if (type === "r") {
      body = `
        <path d="M12.8 9.8h4.2v3.6h3.4V9.8h4.2v3.6H28V9.8h4.2v6.7l-2.6 2.3v13.2l2.6 3H12.8l2.6-3V18.8l-2.6-2.3V9.8z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <path d="M15.6 18.8h13.8M15.6 32h13.8" stroke="${accent}" stroke-width="1.3"/>
        <rect x="15.5" y="19.2" width="4.5" height="12" fill="${spec}"/>
        <rect x="11.2" y="34.8" width="22.6" height="4.4" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
    } else if (type === "n") {
      body = `
        <path d="M14.2 35l1.9-9.2c-2.6-.6-4.8-2.2-5.3-4.3-.4-1.6.5-3.2 2-4.1l3.6-2.2-.8-4.4 3.8 2.2c2.5-1.1 5.7-.8 8.3 1.1 3.2 2.3 4.8 6.5 4.2 11.4-.4 3.4-1.5 6.8-2.2 9.5H14.2z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <circle cx="18.2" cy="17.2" r="1.4" fill="${isWhite ? "#0f172a" : "#fcd34d"}"/>
        <path d="M24 17.4c2.3 1.9 3.3 4.9 2.7 8.6" fill="none" stroke="${accent}" stroke-width="1.4" stroke-linecap="round"/>
        <ellipse cx="21" cy="18" rx="5.5" ry="4" fill="${spec}"/>
        <rect x="11.2" y="34.8" width="22.6" height="4.4" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
    } else if (type === "b") {
      body = `
        <circle cx="22.5" cy="8.4" r="2.4" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <path d="M22.5 11.2c-4.7 2.8-7.2 7.2-6.2 12.1.6 2.8 2.2 4.8 3.5 6.2l-2.3 5.5h10l-2.3-5.5c1.3-1.4 2.9-3.4 3.5-6.2 1-4.9-1.5-9.3-6.2-12.1z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <path d="M20.2 17.8l4.6 4.6M24.8 17.8l-4.6 4.6" stroke="${accent}" stroke-width="1.6" stroke-linecap="round"/>
        <ellipse cx="20.5" cy="18" rx="3.2" ry="4.5" fill="${spec}"/>
        <path d="M17.5 29.6h10" stroke="${accent}" stroke-width="1.4"/>
        <rect x="11.8" y="34.8" width="21.4" height="4.4" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
    } else if (type === "q") {
      body = `
        <circle cx="9.5" cy="13.5" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="15.8" cy="10.2" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="22.5" cy="8.6" r="2.3" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="29.2" cy="10.2" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="35.5" cy="13.5" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
        <path d="M10.5 15.6l4.6 13.6h14.8l4.6-13.6-5.2 6.8-2.6-9.8-4.2 8.2-4.2-8.2-2.6 9.8-5.2-6.8z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <path d="M14.5 29.2h16l1.3 5.8H13.2l1.3-5.8z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <path d="M15.2 32.1h14.6" stroke="${accent}" stroke-width="1.3"/>
        <ellipse cx="20.5" cy="22" rx="5" ry="4" fill="${spec}"/>
        <rect x="11.2" y="34.8" width="22.6" height="4.4" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
    } else if (type === "k") {
      body = `
        <path d="M22.5 6v6.6M19.2 9.1h6.6" stroke="${isWhite ? "#0f172a" : "#fcd34d"}" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M22.5 12.8c-3.5 0-5.4 2.1-5.4 4.8-3.4-1.6-7.6.2-8.3 4.1-.7 3.8 2 7.5 6 8.8l-.6 4.5h16.6l-.6-4.5c4-1.3 6.7-5 6-8.8-.7-3.9-4.9-5.7-8.3-4.1 0-2.7-1.9-4.8-5.4-4.8z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <path d="M15.2 29.8c4.6-1.2 10-1.2 14.6 0M15 32.5h15" stroke="${accent}" stroke-width="1.4" stroke-linecap="round"/>
        <ellipse cx="20" cy="20" rx="5" ry="3.8" fill="${spec}"/>
        <rect x="11.2" y="34.8" width="22.6" height="4.4" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
    }

    return `<svg class="chess-piece-svg" viewBox="0 0 45 45" aria-hidden="true">${defs}${contactShadow}${body}</svg>`;
  }

  global.ChessPieces = {
    buildPieceSvg,
  };
})(window);
