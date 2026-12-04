# 3-Minute Blitz Chess — TapZone Arcade

Mobile-first HTML5 **3-Minute Blitz Chess** built for TapZone Arcade and Vercel static deployment.

## Features

- **100% Official Chess Rules**: Castling (kingside & queenside), en passant, pawn promotion selector (Queen, Rook, Bishop, Knight), check, checkmate, stalemate, insufficient material, 50-move draw, and timeout loss.
- **Crisp Mobile Tournament Board**: Responsive 8x8 portrait layout with high-contrast SVG Staunton pieces, tap-to-select & tap-to-move controls, legal move dot/capture indicators, last-move highlight, check warning glow, and captured pieces + material advantage bar.
- **3-Minute Blitz Clock & First-Move Rule**: `03:00` countdown clock per side; both clocks remain frozen until the player makes their first valid opening move.
- **Fast Minimax + Alpha-Beta AI**: Piece-square positional tables, MVV-LVA move ordering, and quiescence search with 3 difficulty levels (`Casual`, `Club`, `Blitz Master`) responding in 0.4–1.0 seconds.
- **Procedural Web Audio API SFX**: Move, capture, check, castle, promotion, low-time tick, and game-over audio respecting mute and pause states.
- **TapZone Arcade Integrations**:
  - Monetag SDK (`//libtl.com/sdk.js`, Zone `12401858`) for between-match interstitials and rewarded **Best Move Hint**.
  - Firebase Realtime Database live player tracking (`src/presence.js`).
  - TapZone navigation & freeze-free pause overlay (`src/tz-nav-pause.js`).
