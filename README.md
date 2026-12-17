# portfolio-staging

Test copy of [quinteirosm/portfolio](https://github.com/quinteirosm/portfolio), used to check
changes on a computer and a phone before they go live.

- Site: https://quinteirosm.github.io/portfolio-staging/
- Every push to `master` builds and deploys the site (`.github/workflows/hugo.yaml`).
- The build sets `HUGO_PARAMS_NOINDEX=true`, so every page carries
  `<meta name="robots" content="noindex, nofollow">` and stays out of search engines.

The source is a copy of a branch of the portfolio repository: everything except this README
and the workflow is replaced at each update. Make changes in the portfolio repository, not here.
