# Third-Party Asset and Software Licensing Notes

This is an inventory guide, not legal advice or a transfer-of-rights warranty.

## Software

The authoritative dependency versions are in `package-lock.json`; direct dependencies are listed in `package.json`. Generate the current software bill of materials with `npm run security:sbom` and inspect each package’s license metadata and notices before redistribution. Preserve notices shipped in dependency packages. No license has been added to Zequee’s proprietary application source.

## Fonts and interface assets

Self-hosted Inter and Playfair Display assets include font license notices in `src/app/fonts/OFL.txt`; preserve that notice and verify each bundled font file against its source. Lucide icons are from the installed `lucide-react` package; retain upstream license/notice requirements when distributing.

## Photography, videos and external media

The demonstration catalogue references Unsplash image URLs. A platform license does not establish that every model, property, trademark, privacy or redistribution right transfers with this software. Treat these as demonstration assets until each source and relevant release is reviewed; replace or obtain buyer-owned assets before commercial use. Check all local campaign images, screenshots, video references and logos individually; repository presence is not proof of ownership or commercial rights.

## Services

Supabase, Redis-compatible services, email, payment, shipping, hosting and monitoring have separate terms and buyer-owned account requirements. No service subscription or commercial contract transfers with this repository.
