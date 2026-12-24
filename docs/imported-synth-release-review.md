# Imported synth: preliminary publication review

**Status: preview publication preparation.** This is a technical inventory, not a legal opinion or a comprehensive audit. The owner has since asked for publication, reported that Vanta was made by or for them without knowingly copied code, and authorized GPLv3 for affected code they have rights to license. This is not independent verification of every contribution.

## Findings

- **Vanta project license:** No repository-level license file was found, and GitHub reports no detected license. Public source is not automatically GPL-licensed. The owner has now authorized GPLv3 for affected code they have rights to license; the preview includes a GPLv3 notice without changing the separate stable site’s license.
- **Project rights:** GitHub's default-branch history reports one GitHub author account across 103 listed commits. This is useful provenance but does **not** prove who owns every contribution, that all files were created from scratch, or that incorporated third-party material can be relicensed. The local Git checkout is shallow, so its history alone is incomplete. Verify source and asset origins with the project owner.
- **Imported engine:** The prototype incorporates Vital source at `636ca0ef517a4db087a6a08a6a8a5e704e21f836` and the GPLv3 web-wavetable-synth port at `b368d106b5298201a9144e9105929e0243285efc`. Original notices, the GPL text, selected dependencies, build script, and modification notes are included in `next-update/third-party/imported-synth/`. Some upstream file headers permit GPLv3 or later; check each included component rather than applying that phrase to everything.
- **Combined distribution:** The integration bundles a GPL engine, worklet, and DAW interface. A distributed combined work will generally need GPL-compatible licensing and corresponding source; the precise scope needs review. Public browser delivery can convey copies even if the owner intends personal use. GPL distribution gives recipients rights to use, modify, and share covered code; it does not necessarily transfer the owner's copyright or prohibit charging money.
- **Source delivery:** The preview notice links to a source archive containing preview code, engine sources and build scripts, and to license and attribution notices. The selected Emscripten runtime notices are included, with its upstream source referenced; the runtime inventory has not been independently audited.
- **Assets/services:** The test does not intentionally bundle the upstream free-version preset pack or connect to upstream services; local browser tests found no external service requests. This is not a complete provenance or network-security audit. Review every included asset and dependency before distribution.
- **Branding:** The proposed Help label is neutral, while factual notices identify the source. The existing FX Rack title still says `VITAL-STYLE` in both stable and preview; the user asked not to rename the rack. The upstream README restricts certain naming and marketing uses. Whether an existing descriptive UI label is permissible in the final distributed product needs review; do not remove legally required attribution notices.
- **Toolchain:** The bundled `engine.mjs` was rebuilt locally from the included engine sources using Emscripten 6.0.9. The prototype records its changes and includes selected runtime license texts, but the exact runtime dependency and notice inventory should be checked before release.

## Remaining review

1. The owner’s account and authorization are recorded above; independently confirm any third-party contributions or asset rights that emerge.
2. Do not assume all third-party contributors agreed or that the owner controls rights they do not own.
3. Have a qualified open-source licensing lawyer review the integration, exact scope, upstream README restrictions, notices, asset provenance, and chosen distribution method.
4. Provide complete, accessible corresponding source for the exact distributed build; verify all links from the deployed site and retain copyright, license, and warranty notices and change markings.
5. The owner requested publication of the preview. These notes do not certify licensing compliance or resolve upstream branding restrictions.

## References

- Upstream README and restrictions: https://github.com/mtytel/vital
- Upstream GPLv3: https://github.com/mtytel/vital/blob/main/LICENSE
- Browser port: https://github.com/danielrdehaan/web-wavetable-synth/tree/b368d106b5298201a9144e9105929e0243285efc
- Prototype notices: `next-update/third-party/imported-synth/NOTICE.txt`
- Prototype source and build notes: `next-update/third-party/imported-synth/source/README.txt`
