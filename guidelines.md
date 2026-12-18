# RMO Warehouse & Inventory Operations (Department #8) — UI Kit & Design System

## 1. Typography & Icons
- **Headings (`font-heading`)**: 'Lexend', sans-serif (SemiBold 600).
  - H1: 28px / 36px, margin-bottom 16px
  - H2: 20px / 28px, margin 24px 0 12px
  - KPI Number: 32px / 40px, SemiBold 600
- **Body & UI (`font-body`)**: 'Source Sans 3', sans-serif.
  - H3 / App Title: 16px / 24px, SemiBold 600
  - Body Regular: 14px / 20px, Regular 400
  - Body Strong / Table Headers / Field Labels: 13px–14px, SemiBold 600
  - Caption / Breadcrumb (`.crumb`): 12px / 16px, color `#6B7166`
  - Sidebar Group Overline (`.mg`): 11px / 16px, SemiBold 600, uppercase, letter-spacing 0.06em, color `#E1E3DE`
- **Icons**: Use `lucide-react` icons (`strokeWidth={1.75}`, 16px–18px).

## 2. Color Tokens (Strict Hex Mapping)
- **Primary Brand Greens**:
  - `green-900` (Pressed / Chip Final): `#183E2C`
  - `green-800` (Primary Action / Sidebar BG / Link / Focus Border): `#2A5D34`
  - `green-700` (Primary Hover / Secondary Border): `#346147`
  - `green-600` (Sidebar Active Item BG): `#4E715C`
  - `green-500` (Chip OK Fill): `#577760`
  - `green-50` (Selected Row / Hover BG): `#E5ECE7`
- **Neutrals & Surfaces**:
  - Page BG: `#F4F5F4` (`gray-50`)
  - Card / Table BG: `#FFFFFF`
  - Input / Subtle BG: `#F3F4F1` (`gray-100`)
  - Secondary Button BG: `#EFF1ED` (`gray-150`)
  - Table Header / Section Strip BG: `#E1E3DE` (`gray-200`)
  - Default Border / Disabled BG: `#C6C7C2` (`gray-300`)
  - Input Border (`olive-500`): `#828C6F`
  - Text Primary (`ink-900`): `#252925`
  - Text Muted (`ink-600`): `#6B7166`
- **Accents & Semantic Status**:
  - Accent (`sand-300` / Nav Active Marker): `#D9C3A6` (Hover `sand-200`: `#E9CAA2`, Chip Attention `sand-100`: `#E3CDBD`)
  - Success: Text/Badge `#2E7D32`, BG `#E8EFE7`
  - Warning: Border `#B0772D`, Text/Badge `#7A5A43`, BG `#F3E9DD`
  - Error / Danger: Text/Border/Badge `#A70C0C`, BG `#EFE7E9`
  - Info: Border `#4185E5`, Text/Badge `#2F5FA8`, BG `#E0ECFA`

## 3. Core Layout & App Shell Architecture
- **Screen Container**: Max-width `1440px`, min-height `900px`, bg `#F4F5F4`.
- **Top Header Bar**: Height `64px`, bg `#FFFFFF`, border-bottom `1px solid #E1E3DE`, padding `12px 24px`. Left: RMO Logo + "Warehouse & Inventory Operations". Right: Alerts button (`#EFF1ED` bg, `1.5px solid #346147`, radius `8px`), Role indicator (`Role: <Role Name>`), and "Log out" ghost button.
- **Left Sidebar Navigation**: Fixed width `248px`, bg `#2A5D34`, padding `12px`.
  - Nav Item: Height `36px`, padding `8px 12px`, radius `8px`, gap `12px`, text `#F3F4F1`.
  - Active Nav Item: BG `#4E715C`, left border `3px solid #D9C3A6`, font-weight 600.
- **Main Content Area**: Padding `24px 32px 48px`, inner container max-width `1120px`.

## 4. Component Specifications
- **Buttons**: Height `36px` (Small: `28px`), padding `8px 16px`, radius `8px`, SemiBold 14px.
  - Primary: BG `#2A5D34`, text `#FFFFFF`, hover `#346147`.
  - Secondary (`.alt`): BG `#EFF1ED`, border `1.5px solid #346147`, text `#2A5D34`.
  - Accent: BG `#D9C3A6`, text `#252925`.
  - Danger: BG `#A70C0C`, text `#FFFFFF`.
- **Inputs & Selects**: Height `36px`, padding `8px 12px`, radius `8px`, bg `#F3F4F1`, border `1px solid #828C6F`. Focus: bg `#FFFFFF`, border `2px solid #2A5D34`. Error state: bg `#FFFFFF`, border `1.5px solid #A70C0C`, with `12px` `#A70C0C` error text below. Table cell inputs: width `65px–110px`, height `28px`.
- **Tables**: Wrapped in card (`#FFFFFF`, border `1px solid #E1E3DE`, radius `12px`, subtle shadow). `th`: height `40px`, bg `#E1E3DE`, border-bottom `1px solid #C6C7C2`, 13px SemiBold. `td`: height `44px`, border-bottom `1px solid #E1E3DE`, 14px. Flagged row (`tr.flag`): bg `#F3E9DD`.
- **Status Chips**: Height `20px`, padding `2px 8px`, radius `8px`, 12px SemiBold.
  - `Raw Material`: BG `#F3F4F1`, border `1px solid #183E2C`, text `#252925`.
  - `Final Product` / `Active BOM`: BG `#183E2C`, text `#FFFFFF`.
  - `OK` / `Active` / `Pass (QC Verified)` / `Fully Received`: BG `#577760`, text `#FFFFFF`.
  - `At or below reorder level` / `Low stock` / `Near expiry` / `Partially Received`: BG `#E3CDBD`, text `#252925`.
  - `Delivery difference` / `Undefined BOM` / `Damaged`: BG `#EFE7E9`, border `1px solid #A70C0C`, text `#A70C0C`.
  - `Three-Way Match Sent` / `Stocktaking` / `Warranty Claim`: BG `#E0ECFA`, text `#2F5FA8`.
- **Alert Banners (`.msg`)**: Padding `12px 16px`, radius `12px`, flex row with uppercase pill badge (`.lbl`, radius `4px`, 11px SemiBold, white text) on the left and message text on the right.