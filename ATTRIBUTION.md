# Third-Party Asset Attribution & Licenses

Source code in this repository is licensed under the project's **MIT License** ([`LICENSE`](./LICENSE)). Third-party 3D models, animations, and anatomical assets may carry **separate licenses** and must be documented here before being committed.

## Bundled 3D Assets (`public/models/`)

| File | Asset / Description | Author / Source | License | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `public/models/character.vrm` | *(Placeholder — not yet committed)* | TBD | TBD | Must allow public redistribution |
| `public/models/squat.vrma` | *(Placeholder — not yet committed)* | TBD | TBD | Recorded & exported in-house or permissively licensed |

## Third-Party Licensing Boundaries

- **Do NOT commit raw Adobe Mixamo characters or animations** — Mixamo's license prohibits redistributing raw character/animation asset files in public repositories.
- **CC-BY-SA assets (e.g., Z-Anatomy)** — If any CC-BY-SA anatomical mesh is added in a future phase, place it in a dedicated directory with its own `LICENSE-CC-BY-SA.txt` file and full author/source attribution so ShareAlike obligations stay clearly separated from the MIT-licensed application code.
- **VRM Models (VRoid Hub / Booth / Custom)** — Always check the model's VRM metadata (`allowedUserName`, `commercialUsage`, `redistribution`) and only commit models that explicitly permit redistribution in open-source repositories.
