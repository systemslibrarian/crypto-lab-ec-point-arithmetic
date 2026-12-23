# crypto-lab-ec-point-arithmetic

## What It Is

This is an interactive visualizer for **elliptic-curve point addition** and **scalar multiplication**. It shows short-Weierstrass addition (y² = x³ + ax + b) over the real numbers, where you can drag points along a smooth curve, and over a finite field 𝔽ₚ, where the same form of formulas runs in exact `BigInt` arithmetic (modular inverse via the extended Euclidean algorithm, modular square roots via Tonelli–Shanks). These are **different groups**: the lab's real and finite-field presets even use different curve coefficients. It is a teaching tool, not a cryptographic library. Point addition can be undone when a summand is known: from Q = P + R and P, compute R = Q − P. In a suitable large finite-field subgroup, computing Q = k·P is practical while recovering k from P and Q is the **elliptic-curve discrete logarithm problem (ECDLP)**. The secp256k1 finite-field results are cross-checked against `@noble/curves` in the test suite.

## When to Use It

- **Learning ECC before ECDSA or ECDH.** The group law is the prerequisite for both; see point addition and doubling geometrically first, and signatures/key-exchange become far easier to follow.
- **Understanding the scalar-recovery problem.** Step through double-and-add and watch the operation count stay near log₂k. The small teaching groups can be searched; security relies on the hardness of recovering k in an appropriately chosen large subgroup.
- **Connecting the picture to the algebra.** The λ, x₃, y₃ formulas update in lockstep with the geometry, so the equations stop being arbitrary.
- **Comparing real and finite-field groups.** The ℝ ↔ 𝔽ₚ toggle reuses the interaction and the form of the addition formulas; it does not turn the smooth real curve into the same group of finite points.
- **When NOT to use it:** this is not a key-agreement, signing, or discrete-log-attack tool. For ECDH and a real ECDLP brute-forcer use [Curve Lens](https://systemslibrarian.github.io/crypto-lab-curve-lens/); for signatures use ECDSA Forge. And never treat any of this as production code — it is a browser teaching demo, deliberately variable-time and un-hardened.

## Live Demo

**[systemslibrarian.github.io/crypto-lab-ec-point-arithmetic](https://systemslibrarian.github.io/crypto-lab-ec-point-arithmetic/)**

Four panels. Panel 1 introduces the curve. Panel 2 is the core: drag P and Q along a real curve (or pick them from menus / use arrow keys) and watch the chord or tangent, the third intersection, the reflection, and the algebra all update live — then flip the **Over ℝ ↔ Over 𝔽ₚ** switch to run the same addition on a finite point lattice. Panel 3 computes k·P by both naive repeated addition and double-and-add, stepping through the trace and showing the operation-count gap. Panel 4 builds ECDLP intuition by walking a small subgroup until it lands on the target point, then contrasts a square-root reference for the toy group with generic work in secp256k1's prime-order subgroup. Controls include the curve presets (toy 𝔽₁₇, 𝔽₉₇, and secp256k1), the decimal scalar k (up to 78 digits), the addition method, and the doubling / show-−P toggles.

## How to Run Locally

```bash
git clone https://github.com/systemslibrarian/crypto-lab-ec-point-arithmetic
cd crypto-lab-ec-point-arithmetic
npm install
npm run dev
```

There are no environment variables. `npm test` runs the Vitest suite (field arithmetic, the real and finite-field group laws, double-and-add vs. naive equivalence, and the secp256k1 cross-check against `@noble/curves`); `npm run build` typechecks and produces the static `dist/`. An optional `npm run smoke` drives a real browser over the built site (canvas rendering, the core interactions, mobile layout); it needs a local Chromium/Edge and `npm i -D playwright`, and is kept out of CI to stay light.

## Sources and Scope

- [SEC 1, version 2.0 (21 May 2009)](https://www.secg.org/sec1-v2.pdf), §§2.2.1 and 3.2.1, specifies finite-field elliptic-curve groups and public keys of the form Q = dG.
- Paar, Pelzl, and Güneysu, [_Understanding Cryptography_, second edition (2024)](https://link.springer.com/book/10.1007/978-3-662-69007-9), chapter 9, distinguishes the geometric intuition from the finite-field group and scalar-recovery problem.

The toy groups and the real-plane construction are for learning. The difficulty claim applies to suitable large subgroups and assumptions, not to point addition or every elliptic curve.

## Part of the Crypto-Lab Suite

> One of the live browser demos at
> [systemslibrarian.github.io/crypto-lab](https://systemslibrarian.github.io/crypto-lab/)
> — spanning Atbash (600 BCE) through NIST FIPS 203/204/205 (2024).

---

_"Whether you eat or drink, or whatever you do, do all to the glory of God." — 1 Corinthians 10:31_

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Finite-field curve specification.** Certicom Research. Standards for Efficient Cryptography 1 (SEC 1): Elliptic Curve Cryptography. Version 2.0, 21 May 2009. [Official specification (no DOI supplied)](https://www.secg.org/sec1-v2.pdf). Existing source for the finite-field group definitions and public-key representation; see sections 2.2.1 and 3.2.1.
- **Textbook already cited by the lab.** Christof Paar, Jan Pelzl, Tim Güneysu. Understanding Cryptography: From Established Symmetric and Asymmetric Ciphers to Post-Quantum Algorithms. Second edition, Springer Berlin Heidelberg, 2024. [doi:10.1007/978-3-662-69007-9](https://doi.org/10.1007/978-3-662-69007-9). This DOI identifies the 2024 second-edition eBook. Chapter 9 is the lab’s existing reference for elliptic-curve notation and geometric intuition.
- **P-256 domain parameters.** Lily Chen, Dustin Moody, Andrew Regenscheid, Angela Robinson, Karen Randall. Recommendations for Discrete Logarithm-based Cryptography: Elliptic Curve Domain Parameters. NIST SP 800-186, 2023. [doi:10.6028/NIST.SP.800-186](https://doi.org/10.6028/NIST.SP.800-186). Authoritative domain-parameter and subgroup terminology for the finite-field curve setting. This is a standards comparison; it does not approve the toy curve presets or certify the teaching implementation.
- **Original elliptic-curve key-agreement proposal.** Victor S. Miller. Use of Elliptic Curves in Cryptography. CRYPTO ’85, LNCS 218, pp. 417–426, 1986. [doi:10.1007/3-540-39799-X_31](https://doi.org/10.1007/3-540-39799-X_31). Miller’s original construction paper explains why elliptic-curve group operations support public-key protocols. It supplies historical context for the displayed point operations, rather than a specification of the teaching app.
- **Pollard rho: square-root discrete-log search.** John M. Pollard. Monte Carlo Methods for Index Computation (mod p). Mathematics of Computation 32(143), pp. 918–924, 1978. [doi:10.1090/S0025-5718-1978-0491431-9](https://doi.org/10.1090/S0025-5718-1978-0491431-9). Introduces a method for discrete logarithms modulo a prime p that needs no stored tables and apparently about √p operations, and a kangaroo method for a logarithm known to lie in an interval. Panel 4’s walk tries the multiples of G one at a time; the √n column of its table is the scale of this kind of search.
- **Pohlig–Hellman attack on smooth group orders.** Stephen C. Pohlig, Martin E. Hellman. An Improved Algorithm for Computing Logarithms over GF(p) and Its Cryptographic Significance. IEEE Transactions on Information Theory 24(1), pp. 106–110, 1978. [doi:10.1109/TIT.1978.1055817](https://doi.org/10.1109/TIT.1978.1055817). Computes logarithms in GF(p) in about log² p operations when p − 1 has only small prime factors, and concludes that such groups must be avoided: the reason Panel 4 says that, for a composite order like the toy curve’s 99, the largest prime factor matters.
- **Square-root lower bound for generic attacks.** Victor Shoup. Lower Bounds for Discrete Logarithms and Related Problems. EUROCRYPT ’97, LNCS 1233, pp. 256–266, 1997. [doi:10.1007/3-540-69053-0_18](https://doi.org/10.1007/3-540-69053-0_18). Proves lower bounds for generic discrete-log algorithms, which use only the group operations. Panel 4 cites its section 2 for the √n scale of generic work in a prime-order subgroup, behind the table’s estimate of about 2¹²⁸ group operations for secp256k1.
- **Power analysis of scalar multiplication.** Jean-Sébastien Coron. Resistance against Differential Power Analysis for Elliptic Curve Cryptosystems. CHES ’99, LNCS 1717, pp. 292–302, 1999. [doi:10.1007/3-540-48059-5_25](https://doi.org/10.1007/3-540-48059-5_25). Studies how power measurements of an elliptic-curve scalar multiplication can reveal the secret scalar, and gives countermeasures. Panel 3’s double-and-add adds only on the 1 bits of k, so its sequence of doublings and additions follows the bits of the scalar; this teaching code is deliberately variable-time.
- **Complete addition for secure implementations.** Joost Renes, Craig Costello, Lejla Batina. Complete Addition Formulas for Prime Order Elliptic Curves. EUROCRYPT 2016, LNCS 9665, pp. 403–428, 2016. [doi:10.1007/978-3-662-49890-3_16](https://doi.org/10.1007/978-3-662-49890-3_16). Primary secure-implementation reading on complete addition for prime-order short-Weierstrass curves in characteristic other than 2 or 3. Compare its restrictions with the lab’s exceptional affine cases; the visualizer does not implement these complete projective formulas.
- **Curve forms and implementation coordinates.** Daniel J. Bernstein, Tanja Lange. Faster Addition and Doubling on Elliptic Curves. ASIACRYPT 2007, LNCS 4833, pp. 29–50, 2007. [doi:10.1007/978-3-540-76900-2_3](https://doi.org/10.1007/978-3-540-76900-2_3). Primary implementation comparison of curve forms and coordinate choices, centered on Edwards arithmetic. The lab visualizes short-Weierstrass affine formulas; the Edwards formulas in this reading are a separate implementation design.

<!-- END GENERATED FURTHER READING -->

The page and this list are generated from `src/reading.json`. Run `npm run reading:write` after editing it; the build runs `npm run reading:check`. [The verification record](docs/doi-verification.json) covers bibliographic metadata and editions. The existing mathematical explanations and calculations are unchanged.

## Related demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Curve Lens](https://systemslibrarian.github.io/crypto-lab-curve-lens/)
- [ECDSA Forge](https://systemslibrarian.github.io/crypto-lab-ecdsa-forge/)
- [Ed25519 Forge](https://systemslibrarian.github.io/crypto-lab-ed25519-forge/)
- [Log Forge](https://systemslibrarian.github.io/crypto-lab-log-forge/)
- [Weak Curves](https://systemslibrarian.github.io/crypto-lab-weak-curves/)

<!-- END GENERATED RELATED DEMOS -->
