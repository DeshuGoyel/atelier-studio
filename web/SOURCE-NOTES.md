# ATELIER source collection

Each upstream checkout is independent. The catalog links to the exact commit captured. Running the editor does not execute any of these projects.

To reproduce the collection, extract the source pack in a new directory. Install Git and Python 3. From this directory run `python restore.py`. It clones missing repositories under repos/owner/name, checks out pinned commits and verifies connectivity. Existing directories are never overwritten. Use a case-sensitive filesystem where available. On Windows choose a short root directory to avoid path length issues.

Git LFS objects and nested submodules are separate from ordinary Git data. No npm, Python or model dependencies are installed. Review licenses, file contents and external services before using any component. A license filename in the CSV is an inventory field and does not constitute permission to redistribute. The catalog counts tracked SKILL.md paths, including any examples or duplicates.

Open sources.html through the studio web server. The CSV and JSON inventory work offline. The source pack uses a commit manifest to avoid distributing third-party source via the site.
Windows users with Python 3 and Git can double-click quickstart.cmd to run the same restore process.
