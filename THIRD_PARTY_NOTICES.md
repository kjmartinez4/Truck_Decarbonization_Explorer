# Third-party material in this repository

The licenses of the authors (CC BY 4.0 for data, MIT for code) do not cover the files listed here. These files keep the terms of their owners.

| File(s) | Content | Copyright | Terms |
|---|---|---|---|
| `data/elec_mix.json`, `data/lca.json`, `data/ghg_species.json` | Values read or converted from the R&D GREET 2025 Rev1 and R&D GREET 2026 workbooks | Copyright 2017 UChicago Argonne, LLC | GREET terms, section 1: noncommercial use only |
| `js/plotly-2.35.2.min.js` | plotly.js 2.35.2 (unmodified) | Copyright 2012-2024, Plotly, Inc. | MIT License, section 2; the licenses of its bundled dependencies are listed in `plotly.min.js.LICENSE.txt` of the plotly.js 2.35.2 distribution (https://github.com/plotly/plotly.js) |
| `fonts/*.woff2` | IBM Plex Sans, IBM Plex Serif, IBM Plex Mono (unmodified subsets) | Copyright 2017 IBM Corp., Reserved Font Name "Plex" | SIL Open Font License 1.1, full text in `fonts/OFL.txt` |

Results that the authors calculated with these models, such as the vehicle designs, and all costs and emissions per ton-mile, are the authors' work and are licensed under CC BY 4.0.

## 1. R&D GREET

This product includes software produced by UChicago Argonne, LLC under Contract No. DE-AC02-06CH11357 with the Department of Energy.

The GREET package was developed by Argonne National Laboratory. The files above hold values from R&D GREET 2025 Rev1 and R&D GREET 2026, not the software. Some values come from runs with changed input data (model year, electricity mix, and battery chemistry); the archive of the article documents the changes. The current terms are at https://greet.anl.gov/copyright. They read, in the parts that apply here:

GREET(R) Software Copyright (c) 2017 UChicago Argonne, LLC, ALL RIGHTS RESERVED. Email contact: greet@anl.gov

NOTICE: This data was produced by UChicago Argonne, LLC under Contract No. DE-AC02-06CH11357 with the Department of Energy. During the period of commercialization or such other time period specified by DOE, the Government is granted for itself and others acting on its behalf a paid-up, nonexclusive, irrevocable worldwide license in such copyrighted data to reproduce, prepare derivative works and perform publicly and display publicly, by or on behalf of the Government. Subsequent to that period the Government is granted for itself and others acting on its behalf a paid-up, nonexclusive, irrevocable worldwide license in such copyrighted data to reproduce, distribute copies to the public, prepare derivative works, perform publicly and display publicly, and to permit others to do so. The specific term of the license can be identified by inquiry made to UChicago Argonne, LLC or DOE.

End-user licensing terms and conditions. The GREET package includes the following: (1) GREET software, in executable form, including software developed in computer languages such as Excel, .net, and Python; (2) the source code of the software identified in (1) above; (3) curated data/values contained in the software identified in (1) above; and (4) any additional modules, tools, and derivatives developed from the identified software in (1) above for specific applications.

Commercial use. For commercial use, please contact www.anl.gov/partners.

Non-commercial use. This license is based on the Creative Commons Attribution-NonCommercial 4.0 International Public License (https://creativecommons.org/licenses/by-nc/4.0/legalcode), with the following modified definition. Non-Commercial means internal use (including use for internal business or operational purposes by for-profit entities), use by non-profit entities, or use for United States federal, state, or local government purposes. Government purposes include work performed pursuant to a United States federal, state, or local government funding agreement, and work performed by or on behalf of the United States federal, state, or local government. For purposes of this Public License, the exchange of the Licensed Material for other material subject to Copyright and Similar Rights by digital file-sharing or similar means is Non-Commercial provided there is no payment of monetary compensation in connection with the exchange.

Redistribution and use of the GREET package is permitted for non-commercial uses and provided that the following conditions are met:

1. Redistributions of the GREET package must retain the above copyright notice, this list of conditions, and the following disclaimer. Modification or reverse compilation of the source code is not permitted.
2. Neither the names of UChicago Argonne, LLC or the Department of Energy nor the names of its contributors may be used to endorse or promote products derived from this software without prior written permission.
3. The redistribution of the GREET package, if any, must include the following acknowledgment: "This product includes software produced by UChicago Argonne, LLC under Contract No. DE-AC02-06CH11357 with the Department of Energy."
4. Any published results should indicate that the GREET package was developed by Argonne National Laboratory. If you publish results generated using GREET you should identify the GREET software version number. If you publish results generated using input data other than the input data supplied within the GREET package you must indicate that these results relied upon changed input data.

DISCLAIMER: THE GREET PACKAGE IS SUPPLIED "AS IS" WITHOUT WARRANTY OF ANY KIND. Neither the United States Government, nor the United States Department of Energy, nor UChicago Argonne, LLC, nor any of their employees, makes any warranty, express or implied, or assumes any legal liability or responsibility for the accuracy, completeness, or usefulness of any information, data, apparatus, product, or process disclosed, or represents that its use would not infringe privately owned rights.

## 2. plotly.js (MIT License)

Copyright 2012-2024, Plotly, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Used but not included

- T3CO (BSD 3-Clause License) and FASTSim 2.1.1 (Apache License 2.0), used for the vehicle simulations. No source of either is copied.
- HDSAM V5.0 and HCSAM (Copyright University of Chicago, as Operator of Argonne National Laboratory). The delivery tables in `js/app.js` hold results of the authors' runs of these models.
- H2A, the Annual Energy Outlook, the Annual Technology Baseline, and the 2021 Vehicle Inventory and Use Survey. Prices and other values derived from them are included, and the article cites the sources.

Single values quoted from publications in the code or the data have their source in the article or its Supplementary Information.
