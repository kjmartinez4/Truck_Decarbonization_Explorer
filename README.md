# Heavy-Duty Truck Decarbonization Explorer

Interactive web tool of the article "Comparing Heavy-Duty Truck Powertrains on Delivered Freight: The Roles of Payload,
Freight Density, and Driverless Operation" by Kenneth J. Martinez, Raj L. Wagh, and Styliani Avraamidou (University of
Wisconsin-Madison).

The tool compares 19 truck powertrains, from diesel to battery-electric and hydrogen fuel cell, on the cost and the
life-cycle emissions of each ton-mile of freight. You can change the freight, route, truck, prices, wages, and
electricity mix, and the results are calculated again in your browser.

- **Video guide:** https://youtu.be/EJukwRNPvM4
- **Data and code of the article:** https://doi.org/10.5281/zenodo.25773054

## Open it on your own computer

Browsers do not load the data files from a folder, so start a small web server in this folder and open the address:

```bash
python3 -m http.server 8000
```

Then go to http://localhost:8000. No installation is needed besides Python 3, and nothing you enter leaves your computer.

## Contents

| Folder or file | Contents |
|---|---|
| `index.html`, `css/`, `js/` | The web tool. `js/model.js` has the cost and emission equations, `js/ops.js` the freight operation, and `js/app.js` the pages and charts |
| `data/` | Results, truck designs, and emission factors that the tool reads |
| `verify/` | Comparison of the web tool with the results of the article |

## License

Code: MIT (`LICENSE`). Data: CC BY 4.0 (`LICENSE-DATA`). Some files keep the terms of their owners, such as values from
R&D GREET, which are for noncommercial use only (`THIRD_PARTY_NOTICES.md`).

## Citation

Please cite the article and the archive of its data and code (https://doi.org/10.5281/zenodo.25773054).
