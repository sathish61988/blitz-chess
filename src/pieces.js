// Crisp High-Contrast Tournament Staunton SVG Pieces
(function (global) {
  "use strict";

  function buildPieceSvg(piece) {
    if (!piece) return "";
    const isWhite = piece === piece.toUpperCase();
    const type = piece.toLowerCase();

    const fill = isWhite ? "#f8fafc" : "#111827";
    const stroke = isWhite ? "#0f172a" : "#e2e8f0";
    const accent = isWhite ? "#cbd5e1" : "#334155";
    const sw = isWhite ? "1.9" : "1.6";

    let body = "";
    if (type === "p") {
      body = `
        <circle cx="22.5" cy="13.5" r="4.8" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <path d="M16.5 22.5c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5c0 2.1-1.3 3.7-2.6 4.7l2.9 7.8H16.2l2.9-7.8c-1.3-1-2.6-2.6-2.6-4.7z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <rect x="12.5" y="35" width="20" height="4.2" rx="1.6" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
    } else if (type === "r") {
      body = `
        <path d="M13 10h4.2v3.5h3.2V10h4.2v3.5h3.2V10H32v6.5l-2.6 2.3v13.2l2.6 3H13l2.6-3V18.8L13 16.5V10z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <path d="M15.8 18.8h13.4M15.8 32h13.4" stroke="${accent}" stroke-width="1.3"/>
        <rect x="11.5" y="35" width="22" height="4.2" rx="1.6" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
    } else if (type === "n") {
      body = `
        <path d="M14.5 35l1.8-9.2c-2.6-.6-4.8-2.2-5.3-4.3-.4-1.6.5-3.2 2-4.1l3.6-2.2-.8-4.2 3.8 2.1c2.4-1 5.6-.7 8.1 1.1 3.2 2.3 4.8 6.5 4.2 11.4-.4 3.4-1.5 6.8-2.2 9.4H14.5z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <circle cx="18.2" cy="17.2" r="1.35" fill="${stroke}"/>
        <path d="M24.2 17.5c2.2 1.8 3.2 4.8 2.6 8.5" fill="none" stroke="${accent}" stroke-width="1.4" stroke-linecap="round"/>
        <rect x="11.5" y="35" width="22" height="4.2" rx="1.6" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
    } else if (type === "b") {
      body = `
        <circle cx="22.5" cy="8.5" r="2.3" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <path d="M22.5 11.2c-4.7 2.8-7.2 7.2-6.2 12.1.6 2.8 2.2 4.8 3.5 6.2l-2.3 5.5h10l-2.3-5.5c1.3-1.4 2.9-3.4 3.5-6.2 1-4.9-1.5-9.3-6.2-12.1z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <path d="M20.2 17.8l4.6 4.6M24.8 17.8l-4.6 4.6" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M17.5 29.6h10" stroke="${accent}" stroke-width="1.4"/>
        <rect x="12" y="35" width="21" height="4.2" rx="1.6" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
    } else if (type === "q") {
      body = `
        <circle cx="9.5" cy="13.5" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
        <circle cx="15.8" cy="10.2" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
        <circle cx="22.5" cy="8.8" r="2.2" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
        <circle cx="29.2" cy="10.2" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
        <circle cx="35.5" cy="13.5" r="2" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
        <path d="M10.5 15.6l4.6 13.6h14.8l4.6-13.6-5.2 6.8-2.6-9.8-4.2 8.2-4.2-8.2-2.6 9.8-5.2-6.8z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <path d="M14.5 29.2h16l1.3 5.8H13.2l1.3-5.8z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <path d="M15.2 32.1h14.6" stroke="${accent}" stroke-width="1.3"/>
        <rect x="11.5" y="35" width="22" height="4.2" rx="1.6" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
    } else if (type === "k") {
      body = `
        <path d="M22.5 6.2v6.6M19.4 9.2h6.2" stroke="${stroke}" stroke-width="2.3" stroke-linecap="round"/>
        <path d="M22.5 13c-3.5 0-5.4 2.1-5.4 4.8-3.4-1.6-7.6.2-8.3 4.1-.7 3.8 2 7.5 6 8.8l-.6 4.3h16.6l-.6-4.3c4-1.3 6.7-5 6-8.8-.7-3.9-4.9-5.7-8.3-4.1 0-2.7-1.9-4.8-5.4-4.8z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <path d="M15.2 29.8c4.6-1.2 10-1.2 14.6 0M15 32.5h15" stroke="${accent}" stroke-width="1.4" stroke-linecap="round"/>
        <rect x="11.5" y="35" width="22" height="4.2" rx="1.6" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
      `;
    }

    return `<svg class="chess-piece-svg" viewBox="0 0 45 45" aria-hidden="true">${body}</svg>`;
  }

  global.ChessPieces = {
    buildPieceSvg,
  };
})(window);
